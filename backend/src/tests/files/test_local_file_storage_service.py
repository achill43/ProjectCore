import pytest
from infrastructure.external.file_storage_services.local_file_storage_service import (
    LocalFileStorageService,
)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "file_name, stored_suffix",
    [
        ("Screen.PNG", ".png"),
        ("фото.пнг", ""),
        ("photo.png²", ""),
        ("no_extension", ""),
    ],
    ids=["ascii", "cyrillic", "unicode-digit", "none"],
)
async def test_keeps_only_a_plain_ascii_extension(tmp_path, file_name, stored_suffix):
    """isalnum() alone accepts Cyrillic letters and digits such as "²"."""
    storage = LocalFileStorageService(str(tmp_path))

    url = await storage.upload_file(b"data", file_name)

    [stored] = list(tmp_path.iterdir())
    assert stored.suffix == stored_suffix
    assert url == f"/files/{stored.name}"
