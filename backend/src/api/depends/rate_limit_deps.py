from datetime import timedelta

from core.exceptions import TooManyRequestsException
from config import Settings
from fastapi import FastAPI, Request
from utils.rate_limit import FixedWindowRateLimiter

SIGN_UP_LIMIT_WINDOW = timedelta(hours=1)
TOO_MANY_SIGN_UPS = "Забагато спроб реєстрації. Спробуйте пізніше."


def attach_sign_up_limiters(app: FastAPI, settings: Settings) -> None:
    """Gives the app its own sign-up counters.

    On app.state rather than in this module, so every app, including each test
    app, starts with empty counts.
    """
    app.state.sign_up_limiter_per_ip = FixedWindowRateLimiter(
        settings.SIGN_UP_LIMIT_PER_IP, SIGN_UP_LIMIT_WINDOW
    )
    app.state.sign_up_limiter_total = FixedWindowRateLimiter(
        settings.SIGN_UP_LIMIT_TOTAL, SIGN_UP_LIMIT_WINDOW
    )


def limit_sign_ups(request: Request) -> None:
    """Refuses a sign-up over the hourly limits with a 429.

    Each sign-up sends a paid Telegram message. The pause in create_user is per
    number, so without these limits one client could send codes to any number
    of numbers. The total limit caps the bill when the requests come from many
    addresses.

    Behind a reverse proxy request.client is the proxy, unless uvicorn is told
    to trust its X-Forwarded-For (the FORWARDED_ALLOW_IPS environment variable).
    """
    client_ip = request.client.host if request.client else ""
    # The total is not counted for a request the per-address limit refuses.
    if not request.app.state.sign_up_limiter_per_ip.hit(
        client_ip
    ) or not request.app.state.sign_up_limiter_total.hit(""):
        raise TooManyRequestsException(TOO_MANY_SIGN_UPS)
