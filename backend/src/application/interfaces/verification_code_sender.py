from typing import Protocol


class VerificationCodeSenderPort(Protocol):
    """Надсилає користувачу код підтвердження.

    Окремо від SMSClientPort: сервіси на кшталт Telegram Gateway приймають лише
    сам код, а текст повідомлення складають самі.
    """

    async def send_code(self, to_phone: str, code: str) -> None: ...
