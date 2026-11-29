from datetime import datetime
from typing import Protocol

from domain.entities.users import (
    UserCreateModel,
    UserModel,
    UserProfileCreateModel,
    UserProfileModel,
    UserUpdateModel,
)
from domain.repositories.base_repository import Repository
from infrastructure.db.models.users import UserType


class UserRepository(
    Repository[UserModel, int, UserCreateModel, UserUpdateModel], Protocol
):
    async def get_user_by_phone_number(self, phone_number: str) -> UserModel | None: ...

    async def get_user_and_type_by_phone_number(
        self, phone_number: str
    ) -> tuple[UserModel, UserType] | None: ...

    async def activate_user(self, _id: int, one_time_code: str) -> bool: ...

    async def renew_code(
        self, _id: int, password: str, one_time_code: str, sent_before: datetime
    ) -> bool: ...

    async def use_code_attempt(
        self, _id: int, max_attempts: int, sent_after: datetime
    ) -> bool: ...

    async def reset_code_sent_at(self, _id: int) -> None: ...


class UserProfileRepository(
    Repository[UserProfileModel, int, UserProfileCreateModel, UserProfileModel],
    Protocol,
):
    async def exists_by_user_id(self, user_id: int) -> bool: ...

    async def exists_by_email(self, email: str) -> bool: ...

    async def get_by_user_id(self, user_id: int) -> UserProfileModel | None: ...
