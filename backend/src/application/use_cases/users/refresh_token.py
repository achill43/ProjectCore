from application.dto.users import SessionResponce
from config import Settings
from domain.repositories.repositories import UserRepository
from fastapi import HTTPException, status
from injector import Inject
from pydantic import BaseModel
from pydiator_core.interfaces import BaseHandler, BaseRequest, BaseResponse
from utils.jwt_token import (
    check_expired_token,
    decode_token,
    generate_token,
    generate_token_data,
)


class RefreshTokenRequest(BaseModel, BaseRequest):
    refresh_token: str


class RefreshTokenResponse(BaseModel, BaseResponse):
    session: SessionResponce


class RefreshTokenHandler(BaseHandler):
    def __init__(
        self, user_repository: Inject[UserRepository], settings: Inject[Settings]
    ):
        self.user_repository = user_repository
        self._settings = settings

    async def handle(self, req: RefreshTokenRequest) -> RefreshTokenResponse:  # type: ignore
        decoded_token = decode_token(req.refresh_token)

        if not decoded_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неправильний токен!",
            )

        if not check_expired_token(decoded_token.get("date_exp", None)):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Токен застарів. Будь ласка залогінтеся знову!",
            )

        user = await self.user_repository.get_user_by_phone_number(
            phone_number=decoded_token.get("phone_number", "")
        )
        if not user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Користувача за цим номером телефону не знайдено!",
            )
        jti = decoded_token.get("jti")
        if not jti:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Пошкоджений токен. Будь ласка залогінтеся знову!",
            )
        token_data = generate_token_data(
            user=user,
            jti=jti,
            live_time=self._settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            token_type="access",
        )
        access_token = generate_token(token_data=token_data)
        refresh_token = req.refresh_token
        return RefreshTokenResponse(
            session=SessionResponce(
                access_token=access_token, refresh_token=refresh_token
            ),
        )
