from datetime import datetime, timedelta
from typing import cast
from uuid import uuid4

import pytest
from factories import USER_PASSWORD
from fastapi import HTTPException
from application.use_cases.users.refresh_token import (
    RefreshTokenRequest,
    RefreshTokenResponse,
)
from application.use_cases.users.user_login import UserLoginRequest, UserLoginResponse
from utils.jwt_token import generate_token


@pytest.mark.asyncio
async def test_user_succes_login(test_app, user_fixture):
    _, _, pydiator = test_app
    user = user_fixture
    responce = cast(
        UserLoginResponse,
        await pydiator.send(
            req=UserLoginRequest(
                phone_number=str(user.phone_number),
                password=USER_PASSWORD,
            )
        ),
    )
    assert responce.user.phone_number == user_fixture.phone_number


@pytest.mark.asyncio
async def test_user_wrong_phone_number(test_app, user_fixture):
    _, _, pydiator = test_app
    is_error = False
    try:
        await pydiator.send(
            req=UserLoginRequest(
                phone_number="+380000000000",
                password=USER_PASSWORD,
            )
        )
    except HTTPException:
        is_error = True
    assert is_error is True


@pytest.mark.asyncio
async def test_user_wrong_password(test_app, user_fixture):
    _, _, pydiator = test_app
    user = user_fixture
    is_error = False
    try:
        await pydiator.send(
            req=UserLoginRequest(
                phone_number=str(user.phone_number),
                password="String",
            )
        )
    except HTTPException:
        is_error = True
    assert is_error is True


@pytest.mark.asyncio
async def test_user_refresh_token_succes(test_app, user_fixture):
    _, _, pydiator = test_app
    user = user_fixture
    responce = cast(
        UserLoginResponse,
        await pydiator.send(
            req=UserLoginRequest(
                phone_number=str(user.phone_number),
                password=USER_PASSWORD,
            )
        ),
    )
    responce_token = cast(
        RefreshTokenResponse,
        await pydiator.send(
            req=RefreshTokenRequest(refresh_token=responce.session.refresh_token)
        ),
    )
    assert responce.user.phone_number == user.phone_number
    assert responce_token.session.access_token is not None
    assert responce_token.session.refresh_token == responce.session.refresh_token


@pytest.mark.asyncio
async def test_user_refresh_token_wrong(test_app):
    _, _, pydiator = test_app
    is_validate_error = False
    try:
        await pydiator.send(req=RefreshTokenRequest(refresh_token="wrong_token"))
    except HTTPException:
        is_validate_error = True
    assert is_validate_error is True


@pytest.mark.asyncio
async def test_unconfirmed_user_cannot_log_in(test_app, unconfirmed_user_fixture):
    """Right password, but the SMS code was never entered."""
    _, _, pydiator = test_app
    with pytest.raises(HTTPException) as exc_info:
        await pydiator.send(
            req=UserLoginRequest(
                phone_number=unconfirmed_user_fixture.phone_number,
                password=USER_PASSWORD,
            )
        )
    assert exc_info.value.status_code == 403


def _refresh_token(phone_number: str, seconds_left: int, **overrides) -> str:
    """A hand-built refresh token, so each claim can be broken on its own."""
    token_data = {
        "user_id": 1,
        "phone_number": phone_number,
        "date_exp": (datetime.now() + timedelta(seconds=seconds_left)).timestamp(),
        "jti": uuid4().hex,
        "token_type": "refresh",
    }
    token_data.update(overrides)
    return generate_token(token_data=token_data)


async def _refresh_fails_with(pydiator, token: str) -> HTTPException:
    with pytest.raises(HTTPException) as exc_info:
        await pydiator.send(req=RefreshTokenRequest(refresh_token=token))
    return exc_info.value


@pytest.mark.asyncio
async def test_refresh_with_expired_token_is_rejected(test_app, user_fixture):
    _, _, pydiator = test_app
    token = _refresh_token(user_fixture.phone_number, seconds_left=-60)

    error = await _refresh_fails_with(pydiator, token)
    assert error.status_code == 400
    assert "застарів" in error.detail


@pytest.mark.asyncio
async def test_refresh_for_unknown_user_is_rejected(test_app):
    """A well-formed, unexpired token whose user is gone."""
    _, _, pydiator = test_app
    token = _refresh_token("+380000000000", seconds_left=3600)

    error = await _refresh_fails_with(pydiator, token)
    assert error.status_code == 400
    assert "не знайдено" in error.detail


@pytest.mark.asyncio
async def test_refresh_without_jti_is_rejected(test_app, user_fixture):
    _, _, pydiator = test_app
    token = _refresh_token(user_fixture.phone_number, seconds_left=3600, jti=None)

    error = await _refresh_fails_with(pydiator, token)
    assert error.status_code == 400
    assert "Пошкоджений" in error.detail
