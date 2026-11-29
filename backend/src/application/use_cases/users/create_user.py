import secrets
from datetime import UTC, datetime, timedelta

from application.dto.users import UserResponseShort
from application.interfaces.email_client import EmailClientPort
from application.interfaces.verification_code_sender import VerificationCodeSenderPort
from config import Settings
from core.exceptions import EntityAlreadyExistsException, ValidationError
from domain.entities.users import UserCreateModel
from domain.repositories.repositories import UserRepository
from injector import Inject
from pydantic import BaseModel, model_validator
from pydiator_core.interfaces import BaseHandler, BaseRequest, BaseResponse
from sqlalchemy.exc import IntegrityError

# from utils.email import send_email
from utils.password import get_hashed_password

# Не частіше одного коду на номер за цей час. Кожен код — платне повідомлення
# в Telegram, а подвійне натискання «Зареєструватися» інакше надіслало б два.
CODE_RESEND_PAUSE = timedelta(seconds=60)
CODE_LENGTH = 6
CODE_ALREADY_SENT = (
    "Код підтвердження вже надіслано в Telegram. Новий можна отримати за хвилину."
)


class CreateUserRequest(BaseModel, BaseRequest):
    phone_number: str
    password: str
    r_password: str

    @model_validator(mode="before")
    @classmethod
    def verify_password_match(cls, values: dict) -> dict:
        if values.get("password") != values.get("r_password"):
            raise ValidationError("Обидва поролі повині співпадати!")
        return values


class CreateUserResponse(BaseModel, BaseResponse):
    user: UserResponseShort


class CreateUserHandler(BaseHandler):
    def __init__(
        self,
        user_repository: Inject[UserRepository],
        settings: Inject[Settings],
        email_client: Inject[EmailClientPort],
        code_sender: Inject[VerificationCodeSenderPort],
    ):
        self.user_repository = user_repository
        self._settings = settings
        self.email_client = email_client
        self.code_sender = code_sender

    async def handle(self, req: CreateUserRequest) -> CreateUserResponse:  # type: ignore
        user = await self.user_repository.get_user_by_phone_number(
            phone_number=req.phone_number
        )
        if user and user.is_active:
            raise EntityAlreadyExistsException(
                "Користувач за цим номером телефону уже зареєсрований. Використовуйте форму логіну!"
            )
        password = get_hashed_password(req.password)
        # Шість цифр, зокрема з нулями на початку: мільйон варіантів замість
        # дев'яти тисяч. Термін дії й ліміт спроб — у confirm_phone_number.
        code = f"{secrets.randbelow(10**CODE_LENGTH):0{CODE_LENGTH}d}"

        # Рядок пишеться до надсилання коду: тоді другий одночасний запит з тим
        # самим номером упреться в базу й не надішле ще одне платне повідомлення.
        if user is None:
            try:
                user = await self.user_repository.create(
                    UserCreateModel(
                        phone_number=req.phone_number,
                        password=password,
                        is_active=False,
                        one_time_code=code,
                        code_sent_at=datetime.now(UTC),
                    )
                )
            except IntegrityError:
                # Номер щойно зареєстрував паралельний запит.
                raise ValidationError(CODE_ALREADY_SENT) from None
            is_new = True
        else:
            # Номер уже реєструвався, але код так і не ввели — загубився, не
            # дійшов чи його ввели не туди. Повторна реєстрація дає новий код і
            # новий пароль: інакше номер лишився б заблокованим назавжди.
            # Чужий пароль так не нав'язати: підтвердження вимагає разом із
            # кодом і пароль останньої реєстрації.
            renewed = await self.user_repository.renew_code(
                user.id,
                password=password,
                one_time_code=code,
                sent_before=datetime.now(UTC) - CODE_RESEND_PAUSE,
            )
            if not renewed:
                raise ValidationError(CODE_ALREADY_SENT)
            is_new = False

        # try:
        #     await self.code_sender.send_code(to_phone=req.phone_number, code=code)
        # except ValidationError:
        #     # Коду людина не отримала, тож і чекати паузу їй нема чого. Нового
        #     # користувача не лишаємо зовсім: номер, якого немає в Telegram,
        #     # інакше висів би в базі непідтвердженим.
        #     if is_new:
        #         await self.user_repository.delete_by_id(user.id)
        #     else:
        #         await self.user_repository.reset_code_sent_at(user.id)
        #     raise

        # await self.email_client.send_email(
        #     to_email=user.email,
        #     content=f"Hello {user.email},\n\nWelcome to the club.\n\nBest regards,\n\nThe Club",
        #     subject="Welcome to the club",
        #     from_email=self._settings.SENDGRID_NOREPLY_EMAIL,
        # )

        return CreateUserResponse(
            user=UserResponseShort.from_orm(user),
        )
