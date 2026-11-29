import logging

from application.dto import UploadedFile
from application.dto.users import UserProfileResponse
from application.interfaces.file_storage_services import FileStorageService
from application.use_cases.users.create_user_profile import (
    CreateUserProfileRequest,
    ProfileUserType,
)
from config import Settings
from core.exceptions import EntityAlreadyExistsException, EntityNotExistsException
from domain.repositories.repositories import UserProfileRepository
from infrastructure.db.models.users import UserType
from injector import Inject
from pydantic import BaseModel
from pydiator_core.interfaces import BaseHandler, BaseRequest, BaseResponse
from pydiator_core.mediatr import pydiator
from request_context import RequestContextProvider
from utils.images import sanitize_image

logger = logging.getLogger(__name__)


class UpdateUserProfileRequest(BaseModel, BaseRequest):
    first_name: str
    last_name: str
    email: str
    # None keeps the current type. A default of USER would demote every CUSTOMER
    # account on each save from the web clients, which do not send it.
    user_type: ProfileUserType | None = None
    # None keeps the current photo; a new one replaces it.
    photo: UploadedFile | None = None


class UpdateUserProfileResponse(BaseModel, BaseResponse):
    user_profile: UserProfileResponse


class UpdateUserProfileHandler(BaseHandler):
    def __init__(
        self,
        context: Inject[RequestContextProvider],
        user_profile_repository: Inject[UserProfileRepository],
        file_storage_service: Inject[FileStorageService],
        settings: Inject[Settings],
    ):
        self._context = context
        self.user_profile_repository = user_profile_repository
        self.file_storage_service = file_storage_service
        self._settings = settings

    async def handle(self, req: UpdateUserProfileRequest) -> UpdateUserProfileResponse:  # type: ignore
        current_user = self._context.get_user()

        # Checked (and re-encoded without its metadata) before anything is
        # written: a rejected photo must neither leave a file behind nor
        # create the missing profile below.
        photo = await sanitize_image(req.photo) if req.photo else None

        user_profile = await self.user_profile_repository.get_by_user_id(
            user_id=current_user.get("user_id")
        )

        if not user_profile or req.email != user_profile.email:
            email_exists = await self.user_profile_repository.exists_by_email(
                email=req.email
            )
            if email_exists:
                raise EntityAlreadyExistsException(
                    "Ця електронна пошта вже використовується!"
                )

        if not user_profile:
            await pydiator.send(
                CreateUserProfileRequest(
                    user_id=current_user.get("user_id"),
                    first_name=req.first_name,
                    last_name=req.last_name,
                    email=req.email,
                    user_type=req.user_type or ProfileUserType.USER,
                )
            )
            user_profile = await self.user_profile_repository.get_by_user_id(
                user_id=current_user.get("user_id")
            )
            if not user_profile:
                raise EntityNotExistsException("Профіль не знайдено!")

        new_photo_url = None
        if photo:
            new_photo_url = await self.file_storage_service.upload_file(
                file=photo.content,
                file_name=photo.file_name,
            )
        old_photo_url = user_profile.photo_url

        user_profile.first_name = req.first_name
        user_profile.last_name = req.last_name
        user_profile.email = req.email
        if req.user_type:
            user_profile.user_type = UserType(req.user_type.value)
        if new_photo_url:
            user_profile.photo_url = new_photo_url

        try:
            updated_profile = await self.user_profile_repository.update(user_profile)
        except Exception:
            # The stored profile still points at the old photo, so nothing
            # would ever refer to the new file.
            if new_photo_url:
                await self.file_storage_service.delete_file(new_photo_url)
            raise

        # Removed only once the profile no longer refers to it.
        if new_photo_url and old_photo_url:
            try:
                await self.file_storage_service.delete_file(old_photo_url)
            except Exception:
                # The profile is already saved with the new photo: failing the
                # request now would report a successful update as lost.
                logger.exception(
                    "Could not delete replaced profile photo %s", old_photo_url
                )

        return UpdateUserProfileResponse(
            user_profile=UserProfileResponse.model_validate(updated_profile)
        )
