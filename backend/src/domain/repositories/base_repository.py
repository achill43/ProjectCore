from abc import abstractmethod
from typing import Protocol

from domain.entities import ID, CreateModel, DomainEntity, UpdateModel


class Repository(Protocol[DomainEntity, ID, CreateModel, UpdateModel]):
    @abstractmethod
    async def get_by_id(self, _id: ID) -> DomainEntity | None: ...

    @abstractmethod
    async def exists(self, _id: ID) -> bool: ...

    @abstractmethod
    async def create(self, model: CreateModel) -> DomainEntity: ...

    @abstractmethod
    async def update(self, entity: UpdateModel) -> DomainEntity: ...

    @abstractmethod
    async def delete_by_id(self, _id: ID): ...
