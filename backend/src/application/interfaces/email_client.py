from typing import Protocol, runtime_checkable

from sendgrid import Email


@runtime_checkable
class EmailClientPort(Protocol):
    async def send_email(
        self,
        to_email: str,
        content: str,
        subject: str,
        from_email: str | Email | None = None,
    ) -> None: ...
