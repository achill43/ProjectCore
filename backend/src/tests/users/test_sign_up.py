from datetime import UTC, datetime, timedelta
from typing import cast

import pytest
from application.use_cases.users.confirm_phone_number import MAX_CODE_ATTEMPTS
from application.use_cases.users.create_user import (
    CODE_ALREADY_SENT,
    CODE_LENGTH,
    CODE_RESEND_PAUSE,
    CreateUserRequest,
    CreateUserResponse,
)
from core.exceptions import EntityAlreadyExistsException, ValidationError
from factories import UserFactory
from infrastructure.db.models.users import UserSQL
from infrastructure.db.sqlalchemy_repositories.users.user_repository import (
    UserRegisterRepositorySQLAlchemy,
)
from sqlalchemy import select
from utils.password import verify_password

DATABASE_URL = "sqlite+aiosqlite:///./test.db"

NEW_PASSWORD = "NewPassword1"


def sign_up_request(phone_number: str, password: str = "String1234"):
    return CreateUserRequest(
        phone_number=phone_number, password=password, r_password=password
    )


def pause_passed() -> datetime:
    """A code_sent_at after which sign-up may send another code."""
    return datetime.now(UTC) - CODE_RESEND_PAUSE - timedelta(seconds=1)


async def stored_user(db_session, phone_number: str):
    """The row as it is in the database.

    Columns rather than the entity: renew_code does not refresh a user already
    loaded in the session, so the entity could show the values from before it.
    """
    result = await db_session.execute(
        select(
            UserSQL.id,
            UserSQL.password,
            UserSQL.one_time_code,
            UserSQL.code_sent_at,
            UserSQL.code_attempts,
        ).where(UserSQL.phone_number == phone_number)
    )
    return result.one_or_none()


@pytest.mark.asyncio
async def test_sign_up(test_app, db_session, fake_code_sender):
    app, injector, pydiator = test_app
    response = cast(
        CreateUserResponse,
        await pydiator.send(req=sign_up_request("+380501234567")),
    )
    user = await db_session.scalar(
        select(UserSQL).where(UserSQL.phone_number == "+380501234567")
    )
    assert response.user.id == user.id
    assert user.is_active is False
    assert len(user.one_time_code) == CODE_LENGTH
    assert user.one_time_code.isdigit()
    assert user.code_sent_at is not None
    fake_code_sender.send_code.assert_awaited_once_with(
        to_phone="+380501234567", code=user.one_time_code
    )


@pytest.mark.asyncio
async def test_failed_code_delivery_leaves_no_user(
    test_app, db_session, fake_code_sender
):
    _, _, pydiator = test_app
    fake_code_sender.send_code.side_effect = ValidationError(
        "Не вдалося надіслати код підтвердження в Telegram."
    )
    with pytest.raises(ValidationError):
        await pydiator.send(req=sign_up_request("+380501234567"))
    # Номер, якого немає в Telegram, інакше висів би в базі непідтвердженим.
    assert await stored_user(db_session, "+380501234567") is None


@pytest.mark.asyncio
async def test_unconfirmed_user_gets_a_new_code(test_app, db_session, fake_code_sender):
    """Загублений код не блокує номер: повторна реєстрація надсилає новий."""
    _, _, pydiator = test_app
    user = UserFactory.create(unconfirmed=True, code_sent_at=pause_passed())

    response = cast(
        CreateUserResponse,
        await pydiator.send(req=sign_up_request(user.phone_number, NEW_PASSWORD)),
    )

    row = await stored_user(db_session, user.phone_number)
    assert response.user.id == user.id
    assert row.one_time_code != user.one_time_code
    assert row.code_sent_at is not None
    # Пароль — з останньої реєстрації: попередню могла зробити й не ця людина.
    assert verify_password(password=NEW_PASSWORD, hashed_pass=row.password)
    fake_code_sender.send_code.assert_awaited_once_with(
        to_phone=user.phone_number, code=row.one_time_code
    )


@pytest.mark.asyncio
async def test_new_code_waits_for_the_pause(test_app, db_session, fake_code_sender):
    _, _, pydiator = test_app
    user = UserFactory.create(unconfirmed=True, code_sent_at=datetime.now(UTC))

    with pytest.raises(ValidationError) as exc_info:
        await pydiator.send(req=sign_up_request(user.phone_number, NEW_PASSWORD))

    assert exc_info.value.error_info.message == CODE_ALREADY_SENT
    fake_code_sender.send_code.assert_not_awaited()
    row = await stored_user(db_session, user.phone_number)
    assert row.one_time_code == user.one_time_code


@pytest.mark.asyncio
async def test_new_code_after_the_pause(test_app, db_session, fake_code_sender):
    _, _, pydiator = test_app
    user = UserFactory.create(unconfirmed=True, code_sent_at=pause_passed())

    await pydiator.send(req=sign_up_request(user.phone_number))

    fake_code_sender.send_code.assert_awaited_once()


@pytest.mark.asyncio
async def test_new_code_gets_all_attempts(test_app, db_session, fake_code_sender):
    """Спроби, вичерпані на старому коді, не забирають їх у нового."""
    _, _, pydiator = test_app
    user = UserFactory.create(
        unconfirmed=True,
        code_sent_at=pause_passed(),
        code_attempts=MAX_CODE_ATTEMPTS,
    )

    await pydiator.send(req=sign_up_request(user.phone_number))

    row = await stored_user(db_session, user.phone_number)
    assert row.code_attempts == 0


@pytest.mark.asyncio
async def test_failed_resend_lifts_the_pause(test_app, db_session, fake_code_sender):
    """Код не дійшов — чекати паузу перед наступною спробою не треба."""
    _, _, pydiator = test_app
    user = UserFactory.create(unconfirmed=True, code_sent_at=pause_passed())
    fake_code_sender.send_code.side_effect = ValidationError(
        "Не вдалося зв'язатися з Telegram. Спробуйте пізніше."
    )

    with pytest.raises(ValidationError):
        await pydiator.send(req=sign_up_request(user.phone_number))

    row = await stored_user(db_session, user.phone_number)
    assert row is not None
    assert row.code_sent_at is None


@pytest.mark.asyncio
async def test_concurrent_sign_up_sends_one_code(
    test_app, db_session, fake_code_sender, monkeypatch
):
    """Другий із двох одночасних запитів упирається в унікальний номер."""
    _, _, pydiator = test_app
    user = UserFactory.create(unconfirmed=True, code_sent_at=datetime.now(UTC))

    # Як у паралельному запиті: перевірка ще не бачить рядка першого.
    async def not_found_yet(self, phone_number):
        return None

    monkeypatch.setattr(
        UserRegisterRepositorySQLAlchemy, "get_user_by_phone_number", not_found_yet
    )

    with pytest.raises(ValidationError) as exc_info:
        await pydiator.send(req=sign_up_request(user.phone_number))

    assert exc_info.value.error_info.message == CODE_ALREADY_SENT
    fake_code_sender.send_code.assert_not_awaited()


@pytest.mark.asyncio
async def test_user_is_exist(test_app, user_fixture):
    _, _, pydiator = test_app
    user = user_fixture
    is_exist = False
    try:
        await pydiator.send(req=sign_up_request(str(user.phone_number)))
    except EntityAlreadyExistsException:
        is_exist = True
    assert is_exist is True


@pytest.mark.asyncio
async def test_user_passwords_do_not_match(test_app):
    _, _, pydiator = test_app
    is_validation_error = False
    try:
        await pydiator.send(
            req=CreateUserRequest(
                phone_number="+380501234568",
                password="String1234",
                r_password="String4321",
            )
        )
    except ValidationError:
        is_validation_error = True
    assert is_validation_error is True
