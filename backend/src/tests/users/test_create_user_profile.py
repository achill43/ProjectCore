from typing import cast

import pytest
from application.dto import UploadedFile
from application.use_cases.users.create_user_profile import (
    CreateUserProfileRequest,
    CreateUserProfileResponse,
    ProfileUserType,
)
from core.exceptions import EntityAlreadyExistsException, ValidationError
from domain.repositories.repositories import UserProfileRepository
from factories import JPEG_BYTES, PNG_BYTES, UserProfileFactory, stored_image
from infrastructure.db.models.users import UserProfileSQL, UserType
from infrastructure.db.sqlalchemy_repositories.users.user_profile_repository import (
    UserProfileRepositorySQLAlchemy,
)
from pydantic import ValidationError as RequestValidationError
from sqlalchemy import select
from utils.images import MAX_IMAGE_SIZE


def _request(
    user_id: int,
    photo: UploadedFile | None = None,
    user_type: ProfileUserType = ProfileUserType.USER,
) -> CreateUserProfileRequest:
    return CreateUserProfileRequest(
        user_id=user_id,
        first_name="Іван",
        last_name="Петренко",
        email="ivan@example.com",
        photo=photo,
        user_type=user_type,
    )


@pytest.mark.asyncio
async def test_create_user_profile_success(test_app, user_fixture, set_context_user):
    _, _, pydiator = test_app
    user = user_fixture
    set_context_user(user.id)
    response = cast(
        CreateUserProfileResponse,
        await pydiator.send(
            req=CreateUserProfileRequest(
                user_id=user.id,
                first_name="Іван",
                last_name="Петренко",
                email="ivan@example.com",
            )
        ),
    )
    assert response.user_profile.user_id == user.id
    assert response.user_profile.first_name == "Іван"
    assert response.user_profile.last_name == "Петренко"
    assert response.user_profile.email == "ivan@example.com"
    assert response.user_profile.photo_url is None
    assert response.user_profile.user_type == UserType.USER


@pytest.mark.asyncio
async def test_create_user_profile_saves_the_chosen_user_type(
    test_app, db_session, user_fixture, set_context_user
):
    _, _, pydiator = test_app
    set_context_user(user_fixture.id)
    response = cast(
        CreateUserProfileResponse,
        await pydiator.send(
            req=_request(
                user_fixture.id,
                user_type=ProfileUserType.CUSTOMER,
            )
        ),
    )

    assert response.user_profile.user_type == UserType.CUSTOMER
    stored = await db_session.scalar(
        select(UserProfileSQL.user_type).where(
            UserProfileSQL.user_id == user_fixture.id
        )
    )
    assert stored == UserType.CUSTOMER


def test_admin_user_type_cannot_be_chosen():
    """ADMIN is granted, never self-assigned through the profile form."""
    with pytest.raises(RequestValidationError):
        CreateUserProfileRequest(
            user_id=1,
            first_name="Іван",
            last_name="Петренко",
            email="ivan@example.com",
            user_type="admin",  # type: ignore[arg-type]
        )


@pytest.mark.asyncio
async def test_create_user_profile_saves_photo(
    test_app, user_fixture, set_context_user, storage_dir
):
    _, injector, pydiator = test_app
    set_context_user(user_fixture.id)
    response = cast(
        CreateUserProfileResponse,
        await pydiator.send(
            req=_request(
                user_fixture.id,
                UploadedFile(file_name="Avatar.JPG", content=JPEG_BYTES),
            )
        ),
    )

    url = response.user_profile.photo_url
    assert url is not None and url.startswith("/files/") and url.endswith(".jpg")
    [stored] = list(storage_dir.iterdir())
    assert stored.name == url.rsplit("/", 1)[1]
    assert stored_image(stored).format == "JPEG"

    saved = await injector.get(UserProfileRepository).get_by_id(
        response.user_profile.id
    )
    assert saved is not None and saved.photo_url == url


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "photo",
    [
        UploadedFile(file_name="page.html", content=b"<script>alert(1)</script>"),
        UploadedFile(file_name="image.svg", content=b"<svg/>"),
        UploadedFile(file_name="page.png", content=b"<script>alert(1)</script>"),
        UploadedFile(file_name="no_extension", content=PNG_BYTES),
        UploadedFile(file_name="empty.png", content=b""),
        UploadedFile(file_name="huge.png", content=b"0" * (MAX_IMAGE_SIZE + 1)),
        # Starts like a PNG, but does not decode as one.
        UploadedFile(file_name="broken.png", content=b"\x89PNG\r\n\x1a\nnot-a-png"),
    ],
    ids=[
        "html",
        "svg",
        "renamed-page",
        "no-extension",
        "empty",
        "too-large",
        "undecodable",
    ],
)
async def test_create_user_profile_rejects_invalid_photo(
    test_app,
    user_fixture,
    set_context_user,
    storage_dir,
    photo,
):
    _, injector, pydiator = test_app
    set_context_user(user_fixture.id)
    with pytest.raises(ValidationError):
        await pydiator.send(req=_request(user_fixture.id, photo))

    assert list(storage_dir.iterdir()) == []
    assert not await injector.get(UserProfileRepository).exists_by_user_id(
        user_fixture.id
    )


@pytest.mark.asyncio
async def test_create_user_profile_removes_photo_when_saving_fails(
    test_app,
    user_fixture,
    set_context_user,
    storage_dir,
    monkeypatch,
):
    _, _, pydiator = test_app
    set_context_user(user_fixture.id)

    async def failing_create(self, model):
        raise RuntimeError("database is down")

    monkeypatch.setattr(UserProfileRepositorySQLAlchemy, "create", failing_create)

    with pytest.raises(RuntimeError):
        await pydiator.send(
            req=_request(
                user_fixture.id,
                UploadedFile(file_name="avatar.png", content=PNG_BYTES),
            )
        )

    assert list(storage_dir.iterdir()) == []


@pytest.mark.asyncio
async def test_create_user_profile_without_authorization(test_app):
    """The handler takes the owner from the request context, so with nobody
    signed in it must refuse instead of creating an orphan profile."""
    _, _, pydiator = test_app
    with pytest.raises(Exception, match="User is not set in request context"):
        await pydiator.send(
            req=CreateUserProfileRequest(
                user_id=999999,
                first_name="Іван",
                last_name="Петренко",
                email="ivan@example.com",
            )
        )


@pytest.mark.asyncio
async def test_create_user_profile_already_exists_for_user(
    test_app, user_fixture, set_context_user
):
    _, _, pydiator = test_app
    user = user_fixture
    set_context_user(user.id)
    UserProfileFactory.create(user=user)
    is_exist = False
    try:
        await pydiator.send(
            req=CreateUserProfileRequest(
                user_id=user.id,
                first_name="Петро",
                last_name="Іваненко",
                email="petro@example.com",
            )
        )
    except EntityAlreadyExistsException:
        is_exist = True
    assert is_exist is True


@pytest.mark.asyncio
async def test_create_user_profile_email_already_used(
    test_app, other_user_fixture, set_context_user
):
    _, _, pydiator = test_app
    taken = UserProfileFactory.create()
    set_context_user(other_user_fixture.id, other_user_fixture.phone_number)

    is_exist = False
    try:
        await pydiator.send(
            req=CreateUserProfileRequest(
                user_id=other_user_fixture.id,
                first_name="Петро",
                last_name="Іваненко",
                email=taken.email,
            )
        )
    except EntityAlreadyExistsException:
        is_exist = True
    assert is_exist is True
