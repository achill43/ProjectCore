from typing import cast

import pytest
from factories import UserProfileFactory
from infrastructure.db.models.users import UserType
from application.dto.users import UserProfileEmptyResponse, UserProfileResponse
from application.use_cases.users.get_current_user_profile import (
    GetCurrentUserProfileRequest,
    GetCurrentUserProfileResponse,
)


async def _get(pydiator) -> GetCurrentUserProfileResponse:
    return cast(
        GetCurrentUserProfileResponse,
        await pydiator.send(req=GetCurrentUserProfileRequest()),
    )


@pytest.mark.asyncio
async def test_returns_the_callers_profile(
    test_app, user_fixture, user_profile_fixture
):
    _, _, pydiator = test_app
    profile = (await _get(pydiator)).user_profile

    assert isinstance(profile, UserProfileResponse)
    assert profile.id == user_profile_fixture.id
    assert profile.user_id == user_fixture.id
    assert profile.first_name == user_profile_fixture.first_name
    assert profile.last_name == user_profile_fixture.last_name
    assert profile.email == user_profile_fixture.email
    assert profile.photo_url is None


@pytest.mark.asyncio
async def test_returns_the_photo_url(test_app, signed_in_user):
    _, _, pydiator = test_app
    UserProfileFactory.create(user=signed_in_user, photo_url="/files/avatar.png")

    profile = (await _get(pydiator)).user_profile

    assert isinstance(profile, UserProfileResponse)
    assert profile.photo_url == "/files/avatar.png"


@pytest.mark.asyncio
async def test_user_without_profile_gets_an_empty_one(
    test_app, user_fixture, set_context_user
):
    """Not an error: the client shows an empty form for the user to fill in."""
    _, _, pydiator = test_app
    set_context_user(user_fixture.id, user_fixture.phone_number)

    profile = (await _get(pydiator)).user_profile

    assert isinstance(profile, UserProfileEmptyResponse)
    assert profile.id is None
    assert profile.user_id == user_fixture.id
    assert profile.first_name == profile.last_name == profile.email == ""
    assert profile.user_type == UserType.USER
    assert profile.photo_url is None


@pytest.mark.asyncio
async def test_does_not_return_another_users_profile(
    test_app, user_profile_fixture, other_user_fixture, set_context_user
):
    _, _, pydiator = test_app
    set_context_user(other_user_fixture.id, other_user_fixture.phone_number)

    profile = (await _get(pydiator)).user_profile

    assert isinstance(profile, UserProfileEmptyResponse)
    assert profile.user_id == other_user_fixture.id


@pytest.mark.asyncio
async def test_anonymous_caller_is_rejected(test_app):
    _, _, pydiator = test_app
    with pytest.raises(Exception, match="User is not set in request context"):
        await _get(pydiator)
