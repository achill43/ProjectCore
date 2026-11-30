from pathlib import Path
from typing import Any, cast

import pytest
import pytest_asyncio
from application.dto import UploadedFile
from application.interfaces.file_storage_services import FileStorageService
from application.use_cases.users.create_user_profile import ProfileUserType
from application.use_cases.users.update_user_profile import (
    UpdateUserProfileRequest,
    UpdateUserProfileResponse,
)
from core.exceptions import EntityAlreadyExistsException, ValidationError
from factories import PNG_BYTES, WEBP_BYTES, UserProfileFactory
from infrastructure.db.models.users import UserProfileSQL, UserType
from infrastructure.db.sqlalchemy_repositories.users.user_profile_repository import (
    UserProfileRepositorySQLAlchemy,
)
from pydantic import ValidationError as RequestValidationError
from sqlalchemy import select


def _photo(file_name: str = "avatar.png") -> UploadedFile:
    # The content has to match the extension, or validation rejects it.
    content = WEBP_BYTES if file_name.endswith(".webp") else PNG_BYTES
    return UploadedFile(file_name=file_name, content=content)


def _stored_files(storage_dir: Path) -> set[str]:
    return {path.name for path in storage_dir.iterdir()}


def _file_name(url: str | None) -> str:
    assert url is not None
    return url.rsplit("/", 1)[1]


def _request(**overrides) -> UpdateUserProfileRequest:
    fields: dict[str, Any] = {
        "first_name": "Петро",
        "last_name": "Іваненко",
        "email": "petro@example.com",
    }
    fields.update(overrides)
    return UpdateUserProfileRequest(**fields)


async def _update(pydiator, request: UpdateUserProfileRequest):
    return cast(UpdateUserProfileResponse, await pydiator.send(req=request))


async def _stored(db_session, user_id: int):
    """Read straight from the table: the session's identity map may hold a copy."""
    return (
        await db_session.execute(
            select(
                UserProfileSQL.id,
                UserProfileSQL.first_name,
                UserProfileSQL.email,
            ).where(UserProfileSQL.user_id == user_id)
        )
    ).one_or_none()


async def _stored_user_type(db_session, user_id: int) -> UserType | None:
    return await db_session.scalar(
        select(UserProfileSQL.user_type).where(UserProfileSQL.user_id == user_id)
    )


async def _stored_photo_url(db_session, user_id: int) -> str | None:
    return await db_session.scalar(
        select(UserProfileSQL.photo_url).where(UserProfileSQL.user_id == user_id)
    )


@pytest_asyncio.fixture
async def profile_with_photo(test_app, signed_in_user, storage_dir) -> UserProfileSQL:
    """The signed-in user's profile, whose photo is already in storage."""
    _, injector, _ = test_app
    url = await injector.get(FileStorageService).upload_file(PNG_BYTES, "avatar.png")
    return UserProfileFactory.create(user=signed_in_user, photo_url=url)


@pytest.mark.asyncio
async def test_updates_the_callers_profile(
    test_app,
    db_session,
    user_fixture,
    user_profile_fixture,
):
    _, _, pydiator = test_app
    response = await _update(pydiator, _request())

    profile = response.user_profile
    assert profile.id == user_profile_fixture.id
    assert profile.first_name == "Петро"
    assert profile.last_name == "Іваненко"
    assert profile.email == "petro@example.com"

    stored = await _stored(db_session, user_fixture.id)
    assert stored == (
        user_profile_fixture.id,
        "Петро",
        "petro@example.com",
    )


@pytest.mark.asyncio
async def test_keeping_the_same_email_is_not_a_conflict(test_app, user_profile_fixture):
    """The email is already taken — by this very profile, which is fine."""
    _, _, pydiator = test_app
    response = await _update(
        pydiator,
        _request(email=user_profile_fixture.email),
    )
    assert response.user_profile.email == user_profile_fixture.email
    assert response.user_profile.first_name == "Петро"


@pytest.mark.asyncio
async def test_creates_the_profile_when_there_is_none(
    test_app, db_session, user_fixture, set_context_user
):
    _, _, pydiator = test_app
    set_context_user(user_fixture.id, user_fixture.phone_number)
    assert await _stored(db_session, user_fixture.id) is None

    response = await _update(pydiator, _request())

    assert response.user_profile.user_id == user_fixture.id
    assert response.user_profile.email == "petro@example.com"
    stored = await _stored(db_session, user_fixture.id)
    assert stored is not None
    assert stored.id == response.user_profile.id


@pytest.mark.asyncio
async def test_email_of_another_profile_is_rejected(
    test_app,
    db_session,
    user_fixture,
    user_profile_fixture,
    other_user_fixture,
):
    _, _, pydiator = test_app
    other_profile = UserProfileFactory.create(user=other_user_fixture)

    with pytest.raises(EntityAlreadyExistsException):
        await _update(pydiator, _request(email=other_profile.email))

    stored = await _stored(db_session, user_fixture.id)
    assert stored.email == user_profile_fixture.email


@pytest.mark.asyncio
async def test_changes_the_user_type(
    test_app, db_session, user_fixture, user_profile_fixture
):
    _, _, pydiator = test_app
    response = await _update(pydiator, _request(user_type=ProfileUserType.CUSTOMER))

    assert response.user_profile.user_type == UserType.CUSTOMER
    assert await _stored_user_type(db_session, user_fixture.id) == UserType.CUSTOMER


@pytest.mark.asyncio
async def test_update_without_user_type_keeps_the_current_one(
    test_app, db_session, signed_in_user
):
    """The web clients never send user_type, so saving their form must not
    turn a CUSTOMER account back into a plain user."""
    _, _, pydiator = test_app
    UserProfileFactory.create(user=signed_in_user, user_type=UserType.CUSTOMER)

    response = await _update(pydiator, _request())

    assert response.user_profile.user_type == UserType.CUSTOMER
    assert await _stored_user_type(db_session, signed_in_user.id) == UserType.CUSTOMER


@pytest.mark.asyncio
async def test_creates_the_missing_profile_with_the_given_user_type(
    test_app, db_session, user_fixture, set_context_user
):
    _, _, pydiator = test_app
    set_context_user(user_fixture.id, user_fixture.phone_number)

    response = await _update(pydiator, _request(user_type=ProfileUserType.CUSTOMER))

    assert response.user_profile.user_type == UserType.CUSTOMER
    assert await _stored_user_type(db_session, user_fixture.id) == UserType.CUSTOMER


def test_admin_user_type_cannot_be_chosen():
    with pytest.raises(RequestValidationError):
        _request(user_type="admin")


@pytest.mark.asyncio
async def test_new_photo_replaces_the_old_one(
    test_app,
    db_session,
    user_fixture,
    profile_with_photo,
    storage_dir,
):
    _, _, pydiator = test_app
    old_url = profile_with_photo.photo_url
    assert _stored_files(storage_dir) == {_file_name(old_url)}

    response = await _update(pydiator, _request(photo=_photo("new.webp")))

    new_url = response.user_profile.photo_url
    assert new_url is not None and new_url != old_url and new_url.endswith(".webp")
    assert _stored_files(storage_dir) == {_file_name(new_url)}
    assert await _stored_photo_url(db_session, user_fixture.id) == new_url


@pytest.mark.asyncio
async def test_update_without_photo_keeps_the_current_one(
    test_app,
    db_session,
    user_fixture,
    profile_with_photo,
    storage_dir,
):
    _, _, pydiator = test_app
    url = profile_with_photo.photo_url

    response = await _update(pydiator, _request(first_name="Олег"))

    assert response.user_profile.first_name == "Олег"
    assert response.user_profile.photo_url == url
    assert _stored_files(storage_dir) == {_file_name(url)}
    assert await _stored_photo_url(db_session, user_fixture.id) == url


@pytest.mark.asyncio
async def test_creates_the_profile_with_its_photo_when_there_is_none(
    test_app,
    db_session,
    user_fixture,
    set_context_user,
    storage_dir,
):
    _, _, pydiator = test_app
    set_context_user(user_fixture.id, user_fixture.phone_number)

    response = await _update(pydiator, _request(photo=_photo()))

    url = response.user_profile.photo_url
    assert _stored_files(storage_dir) == {_file_name(url)}
    assert await _stored_photo_url(db_session, user_fixture.id) == url


@pytest.mark.asyncio
async def test_invalid_photo_creates_neither_file_nor_profile(
    test_app,
    db_session,
    user_fixture,
    set_context_user,
    storage_dir,
):
    """Rejected before the missing profile is created, not halfway through."""
    _, _, pydiator = test_app
    set_context_user(user_fixture.id, user_fixture.phone_number)

    with pytest.raises(ValidationError):
        await _update(
            pydiator,
            _request(
                photo=UploadedFile(
                    file_name="page.html", content=b"<script>alert(1)</script>"
                ),
            ),
        )

    assert await _stored(db_session, user_fixture.id) is None
    assert _stored_files(storage_dir) == set()


@pytest.mark.asyncio
async def test_new_photo_is_removed_when_saving_fails(
    test_app,
    db_session,
    user_fixture,
    profile_with_photo,
    storage_dir,
    monkeypatch,
):
    _, _, pydiator = test_app
    old_url = profile_with_photo.photo_url

    async def failing_update(self, entity):
        raise RuntimeError("database is down")

    monkeypatch.setattr(UserProfileRepositorySQLAlchemy, "update", failing_update)

    with pytest.raises(RuntimeError):
        await _update(pydiator, _request(photo=_photo("new.png")))

    assert _stored_files(storage_dir) == {_file_name(old_url)}
    assert await _stored_photo_url(db_session, user_fixture.id) == old_url


@pytest.mark.asyncio
async def test_old_photo_that_cannot_be_deleted_does_not_fail_the_update(
    test_app,
    db_session,
    user_fixture,
    signed_in_user,
    storage_dir,
    caplog,
):
    """The profile is saved by then, so the leftover file is only logged.

    A URL from another host is one the local storage refuses to delete.
    """
    _, _, pydiator = test_app
    UserProfileFactory.create(
        user=signed_in_user,
        photo_url="https://cdn.example.com/old.png",
    )

    response = await _update(pydiator, _request(photo=_photo()))

    url = response.user_profile.photo_url
    assert _stored_files(storage_dir) == {_file_name(url)}
    assert await _stored_photo_url(db_session, user_fixture.id) == url
    assert "Could not delete replaced profile photo" in caplog.text


@pytest.mark.asyncio
async def test_anonymous_caller_is_rejected(test_app):
    _, _, pydiator = test_app
    with pytest.raises(Exception, match="User is not set in request context"):
        await _update(pydiator, _request())
