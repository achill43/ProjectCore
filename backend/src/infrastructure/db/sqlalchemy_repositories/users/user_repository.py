from datetime import UTC, datetime
from typing import cast

from core.exceptions import EntityNotExistsException
from domain.entities.users import UserCreateModel, UserModel, UserUpdateModel
from domain.repositories.repositories import UserRepository
from infrastructure.db.models.users import UserProfileSQL, UserSQL, UserType
from sqlalchemy import delete, exists, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession


class UserRegisterRepositorySQLAlchemy(UserRepository):
    def __init__(self, db: AsyncSession):
        self.db = db

    async def map_to_domain_entity(self, model: UserSQL) -> UserModel:
        return UserModel.model_validate(model)

    async def map_to_infrastructure_entity(self, entity: UserModel) -> UserSQL:
        return UserSQL(**entity.model_dump())

    async def create(self, model: UserCreateModel) -> UserModel:
        user = UserSQL(**model.model_dump())
        try:
            self.db.add(user)
            await self.db.commit()
        except IntegrityError:
            # Without the rollback the session stays in a failed transaction and
            # every later query of the same request fails with it.
            await self.db.rollback()
            raise
        await self.db.refresh(user)
        return await self.map_to_domain_entity(user)

    async def renew_code(
        self, _id: int, password: str, one_time_code: str, sent_before: datetime
    ) -> bool:
        """Gives an unconfirmed user a new password and code.

        Only if the last code went out before sent_before. The checks are part
        of the WHERE clause, so of two requests at the same moment only one
        changes the row and gets to send a code. Returns whether a row changed.
        """
        result = await self.db.execute(
            update(UserSQL)
            .where(
                UserSQL.id == _id,
                UserSQL.is_active.is_(False),
                or_(
                    UserSQL.code_sent_at.is_(None),
                    UserSQL.code_sent_at <= sent_before,
                ),
            )
            .values(
                password=password,
                one_time_code=one_time_code,
                code_sent_at=datetime.now(UTC),
                code_attempts=0,
            )
            # Otherwise the ORM evaluates the WHERE clause in Python against the
            # loaded user, and SQLite returns code_sent_at without a time zone,
            # which cannot be compared with sent_before. A user already loaded
            # in the session therefore keeps its old values.
            .execution_options(synchronize_session=False)
        )
        await self.db.commit()
        return result.rowcount > 0

    async def use_code_attempt(
        self, _id: int, max_attempts: int, sent_after: datetime
    ) -> bool:
        """Counts one attempt to enter the code of an unconfirmed user.

        Only while the code is live: sent after sent_after and tried fewer than
        max_attempts times. As in renew_code the checks are in the WHERE clause,
        so parallel requests cannot try the code more often than that. Returns
        whether the attempt was counted, that is, whether the code may be
        compared.
        """
        result = await self.db.execute(
            update(UserSQL)
            .where(
                UserSQL.id == _id,
                UserSQL.is_active.is_(False),
                UserSQL.one_time_code != "",
                UserSQL.code_sent_at >= sent_after,
                UserSQL.code_attempts < max_attempts,
            )
            .values(code_attempts=UserSQL.code_attempts + 1)
            # For the same reason as in renew_code.
            .execution_options(synchronize_session=False)
        )
        await self.db.commit()
        return result.rowcount > 0

    async def reset_code_sent_at(self, _id: int) -> None:
        """Lifts the resend pause, after a code that could not be sent."""
        await self.db.execute(
            update(UserSQL).where(UserSQL.id == _id).values(code_sent_at=None)
        )
        await self.db.commit()

    async def exists(self, _id: int) -> bool:
        is_exists = await self.db.scalar(select((exists().where(UserSQL.id == _id))))
        is_exists = True if is_exists else False
        return is_exists

    async def update(self, entity: UserUpdateModel) -> UserModel:
        # Only the fields the caller set; the others keep their stored values.
        values = entity.model_dump(exclude={"id"}, exclude_unset=True)
        if values:
            await self.db.execute(
                update(UserSQL).where(UserSQL.id == entity.id).values(**values)
            )
            await self.db.commit()
        user = await self.get_by_id(entity.id)
        if user is None:
            raise EntityNotExistsException("Користувача не знайдено!")
        return user

    async def get_by_id(self, _id: int) -> UserModel | None:
        result = await self.db.execute(select(UserSQL).filter_by(id=_id))
        user = result.scalar_one_or_none()
        return await self.map_to_domain_entity(user) if user else None

    async def get_user_by_phone_number(self, phone_number: str) -> UserModel | None:
        result = await self.db.execute(
            select(UserSQL).filter_by(phone_number=phone_number)
        )
        user = result.scalar_one_or_none()
        return await self.map_to_domain_entity(user) if user else None

    async def get_user_and_type_by_phone_number(
        self, phone_number: str
    ) -> tuple[UserModel, UserType] | None:
        """The user and their type, in one query.

        The type comes from the profile. A user who has no profile yet is a
        plain USER.
        """
        result = await self.db.execute(
            select(UserSQL, UserProfileSQL.user_type)
            .outerjoin(UserProfileSQL, UserProfileSQL.user_id == UserSQL.id)
            .where(UserSQL.phone_number == phone_number)
        )
        row = result.one_or_none()
        if row is None:
            return None
        user, user_type = row
        user_model = await self.map_to_domain_entity(user)
        return user_model, user_type or UserType.USER

    async def delete_by_id(self, _id: int):
        user = cast(
            UserSQL,
            await self.db.scalar(select(UserSQL).where(UserSQL.id == _id)),
        )
        if not user:
            return None
        await self.db.execute(delete(UserSQL).where(UserSQL.id == _id))
        await self.db.commit()

    async def activate_user(self, _id: int, one_time_code: str) -> bool:
        """Activates an unconfirmed user whose code is still one_time_code.

        The code is part of the WHERE clause: if a new sign-up replaced it (and
        the password with it) after the caller checked it, nothing changes. The
        code is cleared, so it cannot be used again. Returns whether the user
        was activated.
        """
        result = await self.db.execute(
            update(UserSQL)
            .where(
                UserSQL.id == _id,
                UserSQL.is_active.is_(False),
                UserSQL.one_time_code == one_time_code,
            )
            .values(is_active=True, one_time_code="", code_attempts=0)
        )
        await self.db.commit()
        return result.rowcount > 0
