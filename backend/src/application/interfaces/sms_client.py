from typing import Protocol


class SMSClientPort(Protocol):
    async def send_sms(
        self,
        to_phone: str,
        from_phone: str,
        content: str,
    ) -> None: ...
