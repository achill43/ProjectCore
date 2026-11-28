from typing import Protocol


class FileStorageService(Protocol):
    async def upload_file(
        self,
        file: bytes,
        file_name: str,
    ) -> str: ...

    async def delete_file(
        self,
        file_url: str,
    ) -> None: ...

    async def get_file_url(
        self,
        file_name: str,
    ) -> str: ...
