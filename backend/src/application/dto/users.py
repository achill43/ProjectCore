from enum import Enum

from infrastructure.db.models.users import UserType
from pydantic import BaseModel

from domain.entities import BaseDomainEntity


class FOPGroup(str, Enum):
    FIRST = "first"
    SECOND = "second"
    THIRD = "third"


class UserCreate(BaseModel):
    phone_number: str
    password: str


class UserResponse(BaseDomainEntity):
    phone_number: str
    one_time_code: str
    is_active: bool

    class Config:
        from_attributes = True


class UserResponseShort(BaseDomainEntity):
    phone_number: str
    is_active: bool

    class Config:
        from_attributes = True


class SessionResponce(BaseModel):
    access_token: str
    refresh_token: str


class UserProfileResponse(BaseDomainEntity):
    user_id: int
    first_name: str
    last_name: str
    email: str
    user_type: UserType
    photo_url: str | None

    class Config:
        from_attributes = True


class UserProfileEmptyResponse(BaseModel):
    id: None = None
    user_id: int
    first_name: str | None
    last_name: str | None
    email: str | None
    user_type: UserType
    photo_url: str | None
