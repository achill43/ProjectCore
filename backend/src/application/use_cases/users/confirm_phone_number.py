import secrets
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from application.dto.users import SessionResponce, UserResponseShort
from config import Settings
from core.exceptions import EntityAlreadyExistsException, ValidationError
from domain.repositories.repositories import UserRepository
from injector import Inject
from pydantic import BaseModel
from pydiator_core.interfaces import BaseHandler, BaseRequest, BaseResponse
from utils.jwt_token import generate_token, generate_token_data
from utils.password import verify_password

# Скільки діє код і скільки разів його можна ввести. Разом із шістьма цифрами
# це робить перебір безнадійним: п'ять спроб з мільйона на кожен код.
CODE_LIFETIME = timedelta(minutes=10)
MAX_CODE_ATTEMPTS = 5

ALREADY_CONFIRMED = "Номер уже підтверджено. Увійдіть зі своїм паролем."
CODE_NOT_VALID = (
    "Код більше не дійсний: він застарів або його вводили забагато разів. "
    "Зареєструйтеся ще раз з тим самим номером — ми надішлемо новий код."
)
WRONG_CODE_OR_PASSWORD = (
    "Невірний код або пароль! Перевірте код, надісланий вам у Telegram, і "
    "пароль, вказаний під час реєстрації."
)


class ConfirmPhoneNumberRequest(BaseModel, BaseRequest):
    phone_number: str
    one_time_code: str
    # Пароль з реєстрації. Повторна реєстрація того самого номера замінює
    # пароль, і без цієї перевірки хтось міг би зареєструвати чужий номер зі
    # своїм паролем: власник ввів би код, що прийшов йому, і активував би
    # акаунт, у який зловмисник уже знає пароль.
    password: str


class ConfirmPhoneNumberResponse(BaseModel, BaseResponse):
    user: UserResponseShort
    session: SessionResponce


class ConfirmPhoneNumberHandler(BaseHandler):
    def __init__(
        self,
        user_repository: Inject[UserRepository],
        settings: Inject[Settings],
    ):
        self.user_repository = user_repository
        self._settings = settings

    async def handle(  # type: ignore
        self, req: ConfirmPhoneNumberRequest
    ) -> ConfirmPhoneNumberResponse:
        user = await self.user_repository.get_user_by_phone_number(
            phone_number=req.phone_number
        )
        if not user:
            raise EntityAlreadyExistsException(
                "Користувач з таким номером телефону не існує!"
            )
        if user.is_active:
            raise ValidationError(ALREADY_CONFIRMED)
        # Спроба рахується до порівняння, а не після невдалого: інакше паралельні
        # запити встигли б перевірити код більше разів, ніж дозволено.
        if not await self.user_repository.use_code_attempt(
            user.id,
            max_attempts=MAX_CODE_ATTEMPTS,
            sent_after=datetime.now(UTC) - CODE_LIFETIME,
        ):
            raise ValidationError(CODE_NOT_VALID)
        # compare_digest — щоб час відповіді не підказував, скільки цифр
        # збіглося. Байти, бо рядки з не-ASCII символами він не приймає.
        code_matches = secrets.compare_digest(
            user.one_time_code.encode(), req.one_time_code.encode()
        )
        if not code_matches or not verify_password(
            password=req.password, hashed_pass=user.password
        ):
            raise ValidationError(WRONG_CODE_OR_PASSWORD)
        # Поки ми перевіряли, повторна реєстрація могла замінити код і пароль.
        if not await self.user_repository.activate_user(
            user.id, one_time_code=user.one_time_code
        ):
            raise ValidationError(CODE_NOT_VALID)
        # activate_user changed the row, not this copy of it.
        user = user.model_copy(update={"is_active": True})
        jti = uuid4().hex
        token_data = generate_token_data(
            user=user,
            jti=jti,
            live_time=self._settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            token_type="access",
        )
        access_token = generate_token(token_data=token_data)
        token_data = generate_token_data(
            user=user,
            jti=jti,
            live_time=self._settings.REFRESH_TOKEN_EXPIRE_MINUTES,
            token_type="refresh",
        )
        refresh_token = generate_token(token_data=token_data)

        return ConfirmPhoneNumberResponse(
            user=UserResponseShort.from_orm(user),
            session=SessionResponce(
                access_token=access_token, refresh_token=refresh_token
            ),
        )
