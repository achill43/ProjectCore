from typing import cast

from core.exceptions import EntityNotExistsException
from domain.entities import PaginatedEntities
from domain.entities.users import UserProfileCreateModel, UserProfileModel
from domain.repositories.pagination import DEFAULT_PAGE, DEFAULT_PAGE_SIZE, paginate
from domain.repositories.repositories import UserProfileRepository
from infrastructure.db.models.users import UserProfileSQL
from sqlalchemy import delete, exists, select, update
from sqlalchemy.ext.asyncio import AsyncSession


class UserProfileRepositorySQLAlchemy(UserProfileRepository):
    def __init__(self, db: AsyncSession):
        self.db = db

    async def map_to_domain_entity(self, model: UserProfileSQL) -> UserProfileModel:
        return UserProfileModel.model_validate(model)

    async def map_to_infrastructure_entity(
        self, entity: UserProfileModel
    ) -> UserProfileSQL:
        return UserProfileSQL(**entity.model_dump())

    async def create(self, model: UserProfileCreateModel) -> UserProfileModel:
        profile = UserProfileSQL(**model.model_dump())
        self.db.add(profile)
        await self.db.commit()
        await self.db.refresh(profile)
        return await self.map_to_domain_entity(profile)

    async def exists(self, _id: int) -> bool:
        is_exists = await self.db.scalar(
            select(exists().where(UserProfileSQL.id == _id))
        )
        is_exists = True if is_exists else False
        return is_exists

    async def exists_by_user_id(self, user_id: int) -> bool:
        is_exists = await self.db.scalar(
            select(exists().where(UserProfileSQL.user_id == user_id))
        )
        is_exists = True if is_exists else False
        return is_exists

    async def exists_by_email(self, email: str) -> bool:
        is_exists = await self.db.scalar(
            select(exists().where(UserProfileSQL.email == email))
        )
        is_exists = True if is_exists else False
        return is_exists

    async def update(self, entity: UserProfileModel) -> UserProfileModel:
        await self.db.execute(
            update(UserProfileSQL)
            .where(UserProfileSQL.id == entity.id)
            # The owner never changes.
            .values(**entity.model_dump(exclude={"id", "user_id"}))
        )
        await self.db.commit()
        profile = await self.get_by_id(entity.id)
        if profile is None:
            raise EntityNotExistsException("Профіль не знайдено!")
        return profile

    async def get_by_id(self, _id: int) -> UserProfileModel | None:
        result = await self.db.execute(select(UserProfileSQL).filter_by(id=_id))
        profile = result.scalar_one_or_none()
        return await self.map_to_domain_entity(profile) if profile else None

    async def get_by_user_id(self, user_id: int) -> UserProfileModel | None:
        result = await self.db.execute(
            select(UserProfileSQL).filter_by(user_id=user_id)
        )
        profile = result.scalar_one_or_none()
        return await self.map_to_domain_entity(profile) if profile else None

    async def delete_by_id(self, _id: int):
        profile = cast(
            UserProfileSQL,
            await self.db.scalar(
                select(UserProfileSQL).where(UserProfileSQL.id == _id)
            ),
        )
        if not profile:
            return None
        await self.db.execute(delete(UserProfileSQL).where(UserProfileSQL.id == _id))
        await self.db.commit()

    async def get_list(
        self, page: int = DEFAULT_PAGE, page_size: int = DEFAULT_PAGE_SIZE
    ) -> PaginatedEntities:
        query = select(UserProfileSQL)
        result = await paginate(self.db, query, page, page_size)
        result.data = [await self.map_to_domain_entity(row) for row in result.data]
        return result
