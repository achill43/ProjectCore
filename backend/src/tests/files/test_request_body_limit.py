"""MaxBodySizeMiddleware, through the profile route, which takes a photo.

Sent without a token on purpose: the body is refused before the route, or its
auth dependency, ever runs.
"""

from typing import AsyncIterator

from core.middlewares import MAX_REQUEST_BODY_SIZE

CHUNK = b"x" * (1024 * 1024)
PROFILE_ROUTE = "/users/user_profile/"


async def test_declared_oversized_body_is_refused_before_it_is_read(http_client):
    response = await http_client.post(
        PROFILE_ROUTE,
        data={"first_name": "Іван", "last_name": "Завеликий"},
        files={"photo": ("big.png", b"x" * MAX_REQUEST_BODY_SIZE, "image/png")},
    )

    assert response.status_code == 413
    assert response.json()["error_message"].startswith("Запит завеликий")


async def test_chunked_oversized_body_is_refused_as_it_arrives(http_client):
    # A generator gives httpx no length to declare, so it sends the body
    # chunked, and only counting the bytes can stop it. The part header comes
    # first so the multipart parser takes the rest as file content rather
    # than failing on it.
    async def body() -> AsyncIterator[bytes]:
        yield (
            b"--limit\r\n"
            b'Content-Disposition: form-data; name="photo"; filename="big.png"'
            b"\r\nContent-Type: image/png\r\n\r\n"
        )
        for _ in range(MAX_REQUEST_BODY_SIZE // len(CHUNK) + 2):
            yield CHUNK

    response = await http_client.post(
        PROFILE_ROUTE,
        content=body(),
        headers={"Content-Type": "multipart/form-data; boundary=limit"},
    )

    assert "content-length" not in response.request.headers
    assert response.status_code == 413
    assert response.json()["error_message"].startswith("Запит завеликий")
