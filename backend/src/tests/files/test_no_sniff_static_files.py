from core.static_files import NoSniffStaticFiles
from httpx import ASGITransport, AsyncClient
from starlette.applications import Starlette
from starlette.routing import Mount

PNG_BYTES = b"\x89PNG\r\n\x1a\nfake-image-data"


async def test_served_files_forbid_content_type_sniffing(tmp_path):
    (tmp_path / "photo.png").write_bytes(PNG_BYTES)
    app = Starlette(
        routes=[Mount("/files", NoSniffStaticFiles(directory=str(tmp_path)))]
    )

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/files/photo.png")

    assert response.status_code == 200
    assert response.content == PNG_BYTES
    assert response.headers["content-type"] == "image/png"
    assert response.headers["x-content-type-options"] == "nosniff"
