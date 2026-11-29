from typing import TypeVar

from pydantic import BaseModel


class BaseDomainEntity(BaseModel):
    id: int


# Invariant: a repository both returns it and takes it, in
# map_to_infrastructure_entity.
DomainEntity = TypeVar("DomainEntity", bound=BaseDomainEntity)  # Domain Entity Type
ID = TypeVar("ID", bound=object, contravariant=True)  # ID Type
CreateModel = TypeVar(
    "CreateModel", bound=object, contravariant=True
)  # Create Domain Entity Type
UpdateModel = TypeVar("UpdateModel", bound=object, contravariant=True)


class PaginatedEntities(BaseModel):
    total: int
    page: int
    page_size: int
    data: list


class UploadedFile(BaseModel):
    """A file received from the client, already read into memory.

    Use cases take this rather than FastAPI's UploadFile, so they stay free of
    the web framework and tests can build one from plain bytes.
    """

    file_name: str
    content: bytes
