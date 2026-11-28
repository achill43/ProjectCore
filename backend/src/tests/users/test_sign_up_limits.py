"""The hourly sign-up limits: every sign-up sends a paid Telegram message.

The limits are a route dependency, so these tests go through HTTP. Each test
app starts with empty counts; the tests swap in limiters with small limits
rather than sending the configured number of requests.
"""

from datetime import timedelta

from api.depends.rate_limit_deps import TOO_MANY_SIGN_UPS
from factories import USER_PASSWORD
from httpx import ASGITransport, AsyncClient
from utils.rate_limit import FixedWindowRateLimiter

WINDOW = timedelta(hours=1)


def sign_up_body(n: int) -> dict[str, str]:
    """A sign-up of its own number, so the per-number pause does not interfere."""
    return {
        "phone_number": f"+38050000000{n}",
        "password": USER_PASSWORD,
        "r_password": USER_PASSWORD,
    }


def test_limiter_refuses_hits_over_the_limit():
    limiter = FixedWindowRateLimiter(2, WINDOW, clock=lambda: 0.0)

    assert limiter.hit("10.0.0.1") is True
    assert limiter.hit("10.0.0.1") is True
    assert limiter.hit("10.0.0.1") is False
    # Each key has its own count.
    assert limiter.hit("10.0.0.2") is True


def test_limiter_starts_over_in_the_next_window():
    now = 0.0
    limiter = FixedWindowRateLimiter(1, WINDOW, clock=lambda: now)
    assert limiter.hit("10.0.0.1") is True
    assert limiter.hit("10.0.0.1") is False

    now = WINDOW.total_seconds()

    assert limiter.hit("10.0.0.1") is True


async def test_sign_ups_from_one_address_are_limited(
    http_app, http_client, fake_code_sender
):
    http_app.state.sign_up_limiter_per_ip = FixedWindowRateLimiter(2, WINDOW)
    for n in range(2):
        response = await http_client.post("/users/sign_up/", json=sign_up_body(n))
        assert response.status_code == 200, response.text

    response = await http_client.post("/users/sign_up/", json=sign_up_body(2))

    assert response.status_code == 429
    assert response.json()["error_message"] == TOO_MANY_SIGN_UPS
    assert fake_code_sender.send_code.await_count == 2


async def test_sign_ups_from_all_addresses_are_limited(http_app, fake_code_sender):
    """Rotating addresses does not get past the total."""
    http_app.state.sign_up_limiter_total = FixedWindowRateLimiter(1, WINDOW)
    statuses = []
    for n, ip in enumerate(("10.0.0.1", "10.0.0.2")):
        async with AsyncClient(
            transport=ASGITransport(app=http_app, client=(ip, 50000)),
            base_url="http://test",
        ) as client:
            response = await client.post("/users/sign_up/", json=sign_up_body(n))
            statuses.append(response.status_code)

    assert statuses == [200, 429]
    fake_code_sender.send_code.assert_awaited_once()
