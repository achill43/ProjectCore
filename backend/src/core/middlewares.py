from core.exception_handles import ExceptionHandlers
from core.exceptions import RequestBodyTooLargeException
from starlette.datastructures import Headers
from starlette.types import ASGIApp, Message, Receive, Scope, Send
from utils.images import MAX_IMAGE_SIZE

# The largest body any route takes: a profile photo at its limit, plus room
# for the text fields and the multipart framing.
MAX_REQUEST_BODY_SIZE = MAX_IMAGE_SIZE + 1024 * 1024  # 6 MB


class MaxBodySizeMiddleware:
    """Refuses a request body larger than max_body_size with a 413.

    The routes' own limits (routers/uploads.read_upload) come too late for this:
    Starlette writes a whole file part to a temporary file before the route
    runs, so a multi-gigabyte "photo" would fill the disk first.
    """

    def __init__(self, app: ASGIApp, max_body_size: int) -> None:
        self.app = app
        self.max_body_size = max_body_size

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        # Refused before a byte of the body is read. Browsers always declare
        # the length of a form they send.
        content_length = Headers(scope=scope).get("content-length", "")
        if content_length.isdigit() and int(content_length) > self.max_body_size:
            response = ExceptionHandlers.request_too_large(
                None, RequestBodyTooLargeException()
            )
            await response(scope, receive, send)
            return

        # A chunked body declares no length, so it is counted as it arrives.
        received = 0

        async def receive_limited() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max_body_size:
                    # Answered by the exception handler registered in server.py.
                    raise RequestBodyTooLargeException()
            return message

        await self.app(scope, receive_limited, send)
