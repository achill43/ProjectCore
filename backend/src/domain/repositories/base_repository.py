from abc import abstractmethod
from typing import Any, Protocol

from domain.entities import ID, CreateModel, DomainEntity, UpdateModel


class Repository(Protocol[DomainEntity, ID, CreateModel, UpdateModel]):
    # Any rather than object: each implementation names its own ORM model,
    # and an override may not narrow a parameter typed object.
    @abstractmethod
    async def map_to_domain_entity(self, model: Any) -> DomainEntity: ...

    @abstractmethod
    async def map_to_infrastructure_entity(self, entity: DomainEntity) -> Any: ...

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
