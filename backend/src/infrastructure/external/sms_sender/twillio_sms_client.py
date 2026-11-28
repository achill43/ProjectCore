from config import Settings
from application.interfaces.sms_client import SMSClientPort
from starlette.concurrency import run_in_threadpool
from twilio.rest import Client


class TwillioSMSClient(SMSClientPort):
    def __init__(self, settings: Settings) -> None:
        self._client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)

    async def send_sms(
        self,
        to_phone: str,
        from_phone: str,
        content: str,
    ) -> None:
        await run_in_threadpool(
            self._client.messages.create,
            body=content,
            from_=from_phone,
            to=to_phone,
        )
