from datetime import UTC, datetime, timedelta
from typing import cast

import pytest
from core.exceptions import EntityAlreadyExistsException, ValidationError
from factories import USER_PASSWORD, UserFactory
from infrastructure.db.models.users import UserSQL
from sqlalchemy import select
from application.use_cases.users.confirm_phone_number import (
    ALREADY_CONFIRMED,
    CODE_LIFETIME,
    CODE_NOT_VALID,
    MAX_CODE_ATTEMPTS,
    WRONG_CODE_OR_PASSWORD,
    ConfirmPhoneNumberRequest,
    ConfirmPhoneNumberResponse,
)
from utils.jwt_token import decode_token


def _wrong_code(code: str) -> str:
    """Another code of the same length, so only the digits differ."""
    return f"{(int(code) + 1) % 10 ** len(code):0{len(code)}d}"


async def _stored(db_session, user_id: int):
    """Read straight from the table: the session's identity map may hold a copy."""
    result = await db_session.execute(
        select(UserSQL.is_active, UserSQL.one_time_code, UserSQL.code_attempts).where(
            UserSQL.id == user_id
        )
    )
    return result.one()


async def _confirm(pydiator, phone_number: str, code: str, password=USER_PASSWORD):
    return cast(
        ConfirmPhoneNumberResponse,
        await pydiator.send(
            req=ConfirmPhoneNumberRequest(
                phone_number=phone_number, one_time_code=code, password=password
            )
        ),
    )


@pytest.mark.asyncio
async def test_correct_code_activates_the_user(
    test_app, db_session, unconfirmed_user_fixture
):
    _, _, pydiator = test_app
    user = unconfirmed_user_fixture
    assert (await _stored(db_session, user.id)).is_active is False

    response = await _confirm(pydiator, user.phone_number, user.one_time_code)

    assert response.user.id == user.id
    assert response.user.is_active is True
    row = await _stored(db_session, user.id)
    assert row.is_active is True
    # Used up, so it cannot confirm anything again.
    assert row.one_time_code == ""


@pytest.mark.asyncio
async def test_signs_the_user_in_straight_away(test_app, unconfirmed_user_fixture):
    """Confirming returns a session, so the user does not log in separately."""
    _, _, pydiator = test_app
    user = unconfirmed_user_fixture
    response = await _confirm(pydiator, user.phone_number, user.one_time_code)

    access = decode_token(response.session.access_token)
    refresh = decode_token(response.session.refresh_token)
    assert access is not None and refresh is not None
    assert access["user_id"] == refresh["user_id"] == user.id
    assert access["phone_number"] == user.phone_number
    assert access["token_type"] == "access"
    assert refresh["token_type"] == "refresh"
    # One session: both tokens share the jti, and the refresh token outlives
    # the access token.
    assert access["jti"] == refresh["jti"]
    assert refresh["date_exp"] > access["date_exp"]


@pytest.mark.asyncio
async def test_wrong_code_is_rejected_and_user_stays_inactive(
    test_app, db_session, unconfirmed_user_fixture
):
    _, _, pydiator = test_app
    user = unconfirmed_user_fixture
    with pytest.raises(ValidationError) as exc_info:
        await _confirm(pydiator, user.phone_number, _wrong_code(user.one_time_code))

    assert exc_info.value.error_info.message == WRONG_CODE_OR_PASSWORD
    row = await _stored(db_session, user.id)
    assert row.is_active is False
    assert row.code_attempts == 1


@pytest.mark.asyncio
async def test_code_without_the_sign_up_password_is_rejected(test_app, db_session):
    """Someone signed the number up again with their own password.

    The owner gets that sign-up's code in Telegram. Entered with the owner's
    password it must not activate the account, or whoever signed up would know
    the password of an account the owner thinks is theirs.
    """
    _, _, pydiator = test_app
    user = UserFactory.create(unconfirmed=True, raw_password="Someone-else-1")

    with pytest.raises(ValidationError) as exc_info:
        await _confirm(pydiator, user.phone_number, user.one_time_code, USER_PASSWORD)

    assert exc_info.value.error_info.message == WRONG_CODE_OR_PASSWORD
    assert (await _stored(db_session, user.id)).is_active is False


@pytest.mark.asyncio
async def test_expired_code_is_rejected(test_app, db_session):
    _, _, pydiator = test_app
    sent_at = datetime.now(UTC) - CODE_LIFETIME - timedelta(seconds=1)
    user = UserFactory.create(unconfirmed=True, code_sent_at=sent_at)

    with pytest.raises(ValidationError) as exc_info:
        await _confirm(pydiator, user.phone_number, user.one_time_code)

    assert exc_info.value.error_info.message == CODE_NOT_VALID
    assert (await _stored(db_session, user.id)).is_active is False


@pytest.mark.asyncio
async def test_code_that_was_not_sent_is_rejected(test_app, db_session):
    """After a failed send the code stays in the row, but nobody received it."""
    _, _, pydiator = test_app
    user = UserFactory.create(unconfirmed=True, code_sent_at=None)

    with pytest.raises(ValidationError) as exc_info:
        await _confirm(pydiator, user.phone_number, user.one_time_code)

    assert exc_info.value.error_info.message == CODE_NOT_VALID


@pytest.mark.asyncio
async def test_code_is_locked_after_too_many_attempts(
    test_app, db_session, unconfirmed_user_fixture
):
    """Otherwise the code could be found by trying every value."""
    _, _, pydiator = test_app
    user = unconfirmed_user_fixture
    wrong_code = _wrong_code(user.one_time_code)
    for _ in range(MAX_CODE_ATTEMPTS):
        with pytest.raises(ValidationError):
            await _confirm(pydiator, user.phone_number, wrong_code)

    # Even the right code no longer works.
    with pytest.raises(ValidationError) as exc_info:
        await _confirm(pydiator, user.phone_number, user.one_time_code)

    assert exc_info.value.error_info.message == CODE_NOT_VALID
    row = await _stored(db_session, user.id)
    assert row.is_active is False
    assert row.code_attempts == MAX_CODE_ATTEMPTS


@pytest.mark.asyncio
async def test_confirmed_user_gets_no_new_session(test_app, user_fixture):
    """An activated user has no code (it is cleared), and confirming again
    must not work as a way to sign in without the password."""
    _, _, pydiator = test_app
    with pytest.raises(ValidationError) as exc_info:
        await _confirm(pydiator, user_fixture.phone_number, "")

    assert exc_info.value.error_info.message == ALREADY_CONFIRMED


@pytest.mark.asyncio
async def test_unknown_phone_number_is_rejected(test_app):
    """Raised as EntityAlreadyExistsException (400) even though the message
    says the user does not exist. Pinned as-is; if the handler moves to
    EntityNotExistsException, update this test with it."""
    _, _, pydiator = test_app
    with pytest.raises(EntityAlreadyExistsException):
        await _confirm(pydiator, "+380000000000", "123456")
