import aiohttp
import pytest
from core.exceptions import ValidationError
from config import settings
from infrastructure.external.sms_sender.telegram_gateway_client import (
    CODE_TTL_SECONDS,
    TELEGRAM_GATEWAY_URL,
    TelegramGatewayClient,
)

TEST_TOKEN = "test-telegram-gateway-token"


class FakeResponse:
    def __init__(self, payload):
        self._payload = payload

    async def json(self, **kwargs):
        return self._payload


class FakeRequestContextManager:
    def __init__(self, response):
        self._response = response

    async def __aenter__(self):
        return self._response

    async def __aexit__(self, exc_type, exc, tb):
        return False


def fake_gateway(monkeypatch, response):
    """Відповідає на POST до Gateway тілом response; повертає надіслані запити.

    Якщо response — виняток, POST його підіймає, як aiohttp при збої мережі.
    """
    requests = []

    def fake_post(self, url, **kwargs):
        requests.append({"url": url, **kwargs})
        if isinstance(response, Exception):
            raise response
        return FakeRequestContextManager(FakeResponse(response))

    monkeypatch.setattr(aiohttp.ClientSession, "post", fake_post)
    return requests


@pytest.fixture
def gateway_client(monkeypatch) -> TelegramGatewayClient:
    monkeypatch.setattr(settings, "TELEGRAM_GATEWAY_TOKEN", TEST_TOKEN)
    return TelegramGatewayClient(settings)


@pytest.mark.asyncio
async def test_sends_the_code_with_the_token(gateway_client, monkeypatch):
    requests = fake_gateway(monkeypatch, {"ok": True, "result": {"request_id": "1"}})

    await gateway_client.send_code(to_phone="+380501234567", code="1234")

    assert requests == [
        {
            "url": f"{TELEGRAM_GATEWAY_URL}/sendVerificationMessage",
            "headers": {"Authorization": f"Bearer {TEST_TOKEN}"},
            "json": {
                "phone_number": "+380501234567",
                "code": "1234",
                "ttl": CODE_TTL_SECONDS,
            },
        }
    ]


@pytest.mark.asyncio
async def test_refusal_is_raised(gateway_client, monkeypatch):
    fake_gateway(monkeypatch, {"ok": False, "error": "ACCESS_TOKEN_INVALID"})

    with pytest.raises(ValidationError):
        await gateway_client.send_code(to_phone="+380501234567", code="1234")


@pytest.mark.asyncio
async def test_network_failure_is_raised(gateway_client, monkeypatch):
    fake_gateway(monkeypatch, aiohttp.ClientConnectionError("connection refused"))

    with pytest.raises(ValidationError):
        await gateway_client.send_code(to_phone="+380501234567", code="1234")


@pytest.mark.asyncio
async def test_missing_token_is_rejected_before_any_request(monkeypatch):
    monkeypatch.setattr(settings, "TELEGRAM_GATEWAY_TOKEN", "")
    requests = fake_gateway(monkeypatch, {"ok": True})

    with pytest.raises(ValidationError) as exc_info:
        await TelegramGatewayClient(settings).send_code(
            to_phone="+380501234567", code="1234"
        )
    assert requests == []
    # Назва змінної оточення — для лога, а не для того, хто реєструється.
    assert "TELEGRAM_GATEWAY_TOKEN" not in exc_info.value.error_info.message
