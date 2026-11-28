from uuid import uuid4

from config import Settings
from fastapi import HTTPException, status
from injector import Inject
from pydantic import BaseModel
from pydiator_core.interfaces import BaseHandler, BaseRequest, BaseResponse
from domain.repositories.repositories import UserRepository
from domain.entities.users import SessionResponce, UserResponseShort
from utils.jwt_token import generate_token, generate_token_data
from utils.password import verify_password


class UserLoginRequest(BaseModel, BaseRequest):
    phone_number: str
    password: str


class UserLoginResponse(BaseModel, BaseResponse):
    user: UserResponseShort
    session: SessionResponce


class UserLoginHandler(BaseHandler):
    def __init__(
        self, user_repository: Inject[UserRepository], settings: Inject[Settings]
    ):
        self.user_repository = user_repository
        self._settings = settings

    async def handle(self, req: UserLoginRequest) -> UserLoginResponse:  # type: ignore
        user = await self.user_repository.get_user_by_phone_number(
            phone_number=req.phone_number
        )
        if not user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Користувач з таким номером телефону не існує!",
            )
        if not verify_password(password=req.password, hashed_pass=user.password):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Неправильний пароль!"
            )
        jti = uuid4().hex
        token_data = generate_token_data(
            user=user,
            jti=jti,
            live_time=self._settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            token_type="access",
        )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Перед тим як логінитися вам потрібно підтвердити свій номер "
                    "телефону за допомогою коду, відправленого вам у Telegram! "
                    "Якщо коду немає, зареєструйтеся ще раз з тим самим номером — "
                    "ми надішлемо новий."
                ),
            )
        access_token = generate_token(token_data=token_data)
        token_data = generate_token_data(
            user=user,
            jti=jti,
            live_time=self._settings.REFRESH_TOKEN_EXPIRE_MINUTES,
            token_type="refresh",
        )
        refresh_token = generate_token(token_data=token_data)
        return UserLoginResponse(
            user=UserResponseShort.from_orm(user),
            session=SessionResponce(
                access_token=access_token, refresh_token=refresh_token
            ),
        )
