import asyncio
from pathlib import Path
from urllib.parse import urlparse
from uuid import uuid4

from core.exceptions import ValidationError

from application.interfaces.file_storage_services import FileStorageService


class LocalFileStorageService(FileStorageService):
    def __init__(self, base_path: str = "/files", base_url: str = "/files"):
        self.base_path = Path(base_path).resolve()
        # May be absolute ("http://localhost:8000/files"): the web clients run on
        # another origin, so a bare path would resolve against their host.
        self.base_url = base_url.rstrip("/")

    async def upload_file(self, file: bytes, file_name: str) -> str:
        # The client's name is never used as the stored name: two users sending
        # "photo.png" would overwrite each other, and the name could carry
        # "../". Only the extension is kept, so the file is still served with
        # the right content type.
        #
        # This is only file-name hygiene, not a policy on file types: callers
        # decide what they accept (see utils/images.sanitize_image). The check
        # is ASCII-only because isalnum() alone also passes Cyrillic and other
        # Unicode letters, which have no place in a stored file name.
        suffix = Path(file_name).suffix.lower()
        extension = suffix[1:]
        if not (extension.isascii() and extension.isalnum()):
            suffix = ""
        path = self._get_path(f"{uuid4().hex}{suffix}")
        await asyncio.to_thread(self._write, path, file)
        return await self.get_file_url(path.name)

    async def delete_file(self, file_url: str) -> None:
        path = self._get_path_from_url(file_url)
        # Deleting a file that is already gone is not an error: the caller
        # only needs it to be absent afterwards.
        await asyncio.to_thread(path.unlink, missing_ok=True)

    async def get_file_url(self, file_name: str) -> str:
        return f"{self.base_url}/{self._get_path(file_name).name}"

    def is_own_url(self, file_url: str) -> bool:
        return urlparse(file_url).path.startswith(self._url_prefix())

    def _url_prefix(self) -> str:
        return f"{urlparse(self.base_url).path}/"

    def _get_path_from_url(self, file_url: str) -> Path:
        if not self.is_own_url(file_url):
            raise ValidationError("Файл не належить локальному сховищу")
        return self._get_path(urlparse(file_url).path.removeprefix(self._url_prefix()))

    def _get_path(self, file_name: str) -> Path:
        # Files are stored flat, so anything that resolves outside base_path
        # itself ("../x", "a/b", "", "..") is rejected rather than followed.
        path = (self.base_path / file_name).resolve()
        if path.parent != self.base_path:
            raise ValidationError("Некоректне ім'я файлу")
        return path

    @staticmethod
    def _write(path: Path, content: bytes) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
