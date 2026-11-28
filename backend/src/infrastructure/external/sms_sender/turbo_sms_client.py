import json

import requests
from config import Settings
from application.interfaces.sms_client import SMSClientPort
from starlette.concurrency import run_in_threadpool


class TurboSMSClient(SMSClientPort):
    def __init__(self, settings: Settings) -> None:
        self.__api_key = settings.TURBO_SMS_API_KEY

    def _send_sms(self, phone: str, message: str):
        api_token = self.__api_key
        send_data = {
            "recipients": [phone],
            "sms": {
                "sender": "TAXI",
                "text": message,
            },
        }
        headers = {
            "Content-type": "application/json",
            "Authorization": "Bearer %s" % (api_token),
        }
        responce = requests.post(
            "https://api.turbosms.ua/message/send.json",
            data=json.dumps(send_data),
            headers=headers,
        )
        result_data = json.loads(responce.content)
        print(result_data)
        print("SMS was send!!!")

    async def send_sms(
        self,
        to_phone: str,
        from_phone: str,
        content: str,
    ) -> None:
        await run_in_threadpool(self._send_sms, phone=to_phone, message=content)
