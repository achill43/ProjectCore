from enum import Enum

from application.dto import UploadedFile
from application.dto.users import UserProfileResponse
from application.interfaces.file_storage_services import FileStorageService
from config import Settings
from core.exceptions import EntityAlreadyExistsException, NotAutorizationException
from domain.entities.users import UserProfileCreateModel
from domain.repositories.repositories import UserProfileRepository, UserRepository
from infrastructure.db.models.users import UserType
from injector import Inject
from pydantic import BaseModel
from pydiator_core.interfaces import BaseHandler, BaseRequest, BaseResponse
from request_context import RequestContextProvider
from utils.images import sanitize_image


class ProfileUserType(str, Enum):
    """The types users may pick for themselves.

    ADMIN is left out on purpose: it is granted, never chosen.
    """

    CUSTOMER = "customer"
    USER = "user"


class CreateUserProfileRequest(BaseModel, BaseRequest):
    user_id: int
    first_name: str
    last_name: str
    email: str
    user_type: ProfileUserType = ProfileUserType.USER
    photo: UploadedFile | None = None


class CreateUserProfileResponse(BaseModel, BaseResponse):
    user_profile: UserProfileResponse


class CreateUserProfileHandler(BaseHandler):
    def __init__(
        self,
        context: Inject[RequestContextProvider],
        user_profile_repository: Inject[UserProfileRepository],
        user_repository: Inject[UserRepository],
        file_storage_service: Inject[FileStorageService],
        settings: Inject[Settings],
    ):
        self.user_profile_repository = user_profile_repository
        self.user_repository = user_repository
        self.file_storage_service = file_storage_service
        self._settings = settings
        self._context = context

    async def handle(self, req: CreateUserProfileRequest) -> CreateUserProfileResponse:  # type: ignore
        current_user = self._context.get_user()

        if not current_user:
            raise NotAutorizationException("Ви не авторизовані в системі!")

        # Checked (and re-encoded without its metadata) before anything is
        # written, so a rejected request leaves no file behind.
        photo = await sanitize_image(req.photo) if req.photo else None

        profile_exists = await self.user_profile_repository.exists_by_user_id(
            user_id=current_user.get("user_id")
        )
        if profile_exists:
            raise EntityAlreadyExistsException("У цього користувача вже є профіль!")

        email_exists = await self.user_profile_repository.exists_by_email(
            email=req.email
        )
        if email_exists:
            raise EntityAlreadyExistsException(
                "Ця електронна пошта вже використовується!"
            )

        photo_url = None
        if photo:
            photo_url = await self.file_storage_service.upload_file(
                file=photo.content,
                file_name=photo.file_name,
            )

        try:
            user_profile = await self.user_profile_repository.create(
                UserProfileCreateModel(
                    user_id=current_user.get("user_id"),
                    first_name=req.first_name,
                    last_name=req.last_name,
                    email=req.email,
                    user_type=UserType(req.user_type.value),
                    photo_url=photo_url,
                )
            )
        except Exception:
            # Without the row nothing refers to the file, so it would stay on
            # disk for good.
            if photo_url:
                await self.file_storage_service.delete_file(photo_url)
            raise

        return CreateUserProfileResponse(
            user_profile=UserProfileResponse.model_validate(user_profile)
        )
