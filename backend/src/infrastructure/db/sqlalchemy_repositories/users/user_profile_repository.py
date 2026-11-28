from typing import cast

from infrastructure.db.models.users import UserProfileSQL
from domain.repositories.pagination import DEFAULT_PAGE, DEFAULT_PAGE_SIZE, paginate
from domain.repositories.repositories import UserProfileRepository
from domain.entities import PaginatedEntities
from sqlalchemy import delete, exists, select, update
from sqlalchemy.ext.asyncio import AsyncSession


class UserProfileRepositorySQLAlchemy(UserProfileRepository):
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, model: UserProfileSQL) -> UserProfileSQL:
        self.db.add(model)
        await self.db.commit()
        await self.db.refresh(model)
        return model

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

    async def update(self, entity: UserProfileSQL) -> UserProfileSQL:
        await self.db.execute(
            update(UserProfileSQL)
            .where(UserProfileSQL.id == entity.id)
            .values(
                first_name=entity.first_name,
                last_name=entity.last_name,
                email=entity.email,
                user_type=entity.user_type,
                photo_url=entity.photo_url,
            )
        )
        await self.db.commit()
        await self.db.refresh(entity)
        return entity

    async def get_by_id(self, _id: int) -> UserProfileSQL:
        result = await self.db.execute(select(UserProfileSQL).filter_by(id=_id))
        return result.scalar_one_or_none()

    async def get_by_user_id(self, user_id: int) -> UserProfileSQL:
        result = await self.db.execute(
            select(UserProfileSQL).filter_by(user_id=user_id)
        )
        return result.scalar_one_or_none()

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
        return await paginate(self.db, query, page, page_size)
