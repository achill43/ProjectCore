# pyright: reportIncompatibleVariableOverride=false
# (factory_boy's inner Meta; see base.py.)

from datetime import UTC, datetime
from functools import lru_cache

from factory.declarations import (
    LazyAttribute,
    LazyFunction,
    SelfAttribute,
    Sequence,
    SubFactory,
    Trait,
)
from factory.faker import Faker
from infrastructure.db.models.users import UserProfileSQL, UserSQL, UserType
from utils.password import get_hashed_password

from .base import ModelFactory, uk_faker

# The password every factory user signs in with, unless a test passes its own
# raw_password.
USER_PASSWORD = "String1234"


@lru_cache
def _hashed(password: str) -> str:
    # bcrypt is slow on purpose; one hash per distinct password is enough.
    return get_hashed_password(password)


class UserFactory(ModelFactory[UserSQL]):
    """An activated user who signs in with USER_PASSWORD.

    UserFactory(unconfirmed=True) is a user who signed up just now and has not
    entered the Telegram code yet. The code is in one_time_code and is still
    valid; the pause before another code has not passed.
    """

    class Meta:
        model = UserSQL

    class Params:
        raw_password = USER_PASSWORD
        unconfirmed = Trait(
            is_active=False,
            # Six digits, like the codes sign-up sends.
            one_time_code=Faker("numerify", text="######"),
            code_sent_at=LazyFunction(lambda: datetime.now(UTC)),
        )

    phone_number = Sequence(lambda n: f"+38067{n:07d}")
    password = LazyAttribute(lambda o: _hashed(o.raw_password))
    is_active = True
    one_time_code = ""


class UserProfileFactory(ModelFactory[UserProfileSQL]):
    """A plain user's profile."""

    class Meta:
        model = UserProfileSQL
        exclude = ("user",)

    user = SubFactory(UserFactory)

    user_id = SelfAttribute("user.id")
    first_name = uk_faker("first_name")
    last_name = uk_faker("last_name")
    email = Sequence(lambda n: f"user{n}@example.com")
    user_type = UserType.USER
    photo_url = None
