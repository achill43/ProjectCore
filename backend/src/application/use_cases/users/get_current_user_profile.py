from core.exceptions import NotAutorizationException
from config import Settings
from injector import Inject
from infrastructure.db.models.users import UserType
from pydantic import BaseModel
from pydiator_core.interfaces import BaseHandler, BaseRequest, BaseResponse
from domain.repositories.repositories import UserProfileRepository
from request_context import RequestContextProvider
from domain.entities.users import UserProfileEmptyResponse, UserProfileResponse


class GetCurrentUserProfileRequest(BaseModel, BaseRequest):
    pass


class GetCurrentUserProfileResponse(BaseModel, BaseResponse):
    user_profile: UserProfileResponse | UserProfileEmptyResponse


class GetCurrentUserProfileHandler(BaseHandler):
    def __init__(
        self,
        context: Inject[RequestContextProvider],
        user_profile_repository: Inject[UserProfileRepository],
        settings: Inject[Settings],
    ):
        self.user_profile_repository = user_profile_repository
        self._settings = settings
        self._context = context

    async def handle(  # type: ignore
        self, req: GetCurrentUserProfileRequest
    ) -> GetCurrentUserProfileResponse:
        current_user = self._context.get_user()

        if not current_user:
            raise NotAutorizationException("Ви не авторизовані в системі!")
        user_profile = await self.user_profile_repository.get_by_user_id(
            user_id=current_user.get("user_id")
        )
        if not user_profile:
            return GetCurrentUserProfileResponse(
                user_profile=UserProfileEmptyResponse(
                    id=None,
                    user_id=current_user.get("user_id"),
                    first_name="",
                    last_name="",
                    email="",
                    user_type=UserType.USER,
                    photo_url=None,
                )
            )
        return GetCurrentUserProfileResponse(
            user_profile=UserProfileResponse.model_validate(user_profile)
        )
