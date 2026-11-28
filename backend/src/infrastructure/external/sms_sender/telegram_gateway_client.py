import logging

import aiohttp
from core.exceptions import ValidationError
from config import Settings
from application.interfaces.verification_code_sender import (
    VerificationCodeSenderPort,
)

logger = logging.getLogger(__name__)

# Документація: https://core.telegram.org/gateway/api
TELEGRAM_GATEWAY_URL = "https://gatewayapi.telegram.org"
CLIENT_TIMEOUT_SECONDS = 15
# Скільки секунд Telegram намагається доставити код (допустимо від 30 до 3600).
# Код, не доставлений за цей час, не оплачується.
CODE_TTL_SECONDS = 300
# Скільки символів відповіді з помилкою потрапляє в лог.
ERROR_BODY_LIMIT = 500


class TelegramGatewayClient(VerificationCodeSenderPort):
    """Надсилає код підтвердження повідомленням у Telegram через Telegram Gateway.

    Працює без особистого акаунта й сесії: лише токен з gateway.telegram.org.
    Текст повідомлення складає Telegram, ми передаємо тільки код (4–8 цифр).
    Коди на власний номер акаунта Gateway безкоштовні — так зручно перевіряти.
    """

    def __init__(self, settings: Settings) -> None:
        self.__token = settings.TELEGRAM_GATEWAY_TOKEN

    async def send_code(self, to_phone: str, code: str) -> None:
        # Перевірка тут, а не в __init__: інакше без токена не збирався б і
        # обробник реєстрації, а з ним — тести, що підміняють цей клієнт.
        if not self.__token:
            # Назва змінної — для лога, а не для відповіді: її бачить кожен,
            # хто реєструється.
            logger.error("TELEGRAM_GATEWAY_TOKEN is not set; sign-up cannot send codes")
            raise ValidationError(
                "Не вдалося надіслати код підтвердження. Спробуйте пізніше."
            )
        # Без повторів: реєстрацію чекає людина, а повтор після таймауту міг би
        # надіслати їй код удруге. Сама реєстрація після помилки повторюється.
        try:
            async with aiohttp.ClientSession(
                timeout=aiohttp.ClientTimeout(total=CLIENT_TIMEOUT_SECONDS)
            ) as session:
                async with session.post(
                    f"{TELEGRAM_GATEWAY_URL}/sendVerificationMessage",
                    headers={"Authorization": f"Bearer {self.__token}"},
                    json={
                        "phone_number": to_phone,
                        "code": code,
                        "ttl": CODE_TTL_SECONDS,
                    },
                ) as response:
                    data = await response.json(content_type=None)
        # TimeoutError окремо: aiohttp підіймає таймаут саме ним, а до ієрархії
        # ClientError він не належить. ValueError — тіло, що не є JSON.
        except (aiohttp.ClientError, TimeoutError, ValueError) as error:
            logger.warning("Telegram Gateway unavailable: %r", error)
            raise ValidationError(
                "Не вдалося зв'язатися з Telegram. Спробуйте пізніше."
            )

        if not isinstance(data, dict) or data.get("ok") is not True:
            # Тіло помилки — {"ok": false, "error": "ACCESS_TOKEN_INVALID"}.
            logger.warning(
                "Telegram Gateway refused the code: %s", str(data)[:ERROR_BODY_LIMIT]
            )
            raise ValidationError(
                "Не вдалося надіслати код підтвердження в Telegram. Перевірте, "
                "що цей номер зареєстрований у Telegram, або спробуйте пізніше."
            )
