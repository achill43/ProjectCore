from datetime import datetime

from domain.entities import BaseDomainEntity
from infrastructure.db.models.users import UserType
from pydantic import BaseModel, Field


class UserCreateModel(BaseModel):
    phone_number: str
    # The bcrypt hash, not the password itself.
    password: str = Field(repr=False)
    is_active: bool = False
    one_time_code: str = ""
    code_sent_at: datetime | None = None


class UserModel(BaseDomainEntity):
    phone_number: str
    # The bcrypt hash. Kept out of repr so it does not end up in logs.
    password: str = Field(repr=False)
    is_active: bool
    one_time_code: str
    code_sent_at: datetime | None = None
    code_attempts: int = 0

    class Config:
        from_attributes = True


class UserUpdateModel(BaseDomainEntity):
    """The user to change and the fields to change; fields left unset keep
    their stored values."""

    password: str | None = Field(default=None, repr=False)
    is_active: bool | None = None
    one_time_code: str | None = None
    code_sent_at: datetime | None = None
    code_attempts: int | None = None


class UserProfileCreateModel(BaseModel):
    user_id: int
    first_name: str
    last_name: str
    email: str
    user_type: UserType = UserType.USER
    photo_url: str | None = None


class UserProfileModel(BaseDomainEntity):
    user_id: int
    first_name: str
    last_name: str
    email: str
    user_type: UserType
    photo_url: str | None

    class Config:
        from_attributes = True
