from config import Settings
from application.interfaces.email_client import EmailClientPort
from sendgrid import Email, SendGridAPIClient
from sendgrid.helpers.mail import Mail
from starlette.concurrency import run_in_threadpool


# If performance of sending emails becomes an issue, it's better to use
# sendgrid REST API with httpx client directly instead of their python lib with run_in_threadpool
class SendgridEmailClientAdapter(EmailClientPort):
    def __init__(self, settings: Settings):
        self._sg = SendGridAPIClient(api_key=settings.SENDGRID_API_KEY)
        self._from_email = settings.SENDGRID_NOREPLY_EMAIL

    async def send_email(
        self,
        to_email: str,
        content: str,
        subject: str,
        from_email: str | Email | None = None,
    ) -> None:
        message = Mail(
            from_email=from_email or self._from_email,
            to_emails=to_email,
            subject=subject,
            html_content=content,
        )
        await run_in_threadpool(self._sg.send, message)  # type: ignore
