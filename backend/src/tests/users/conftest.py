import pytest
from factories import UserFactory, UserProfileFactory
from infrastructure.db.models.users import UserProfileSQL, UserSQL


@pytest.fixture
def unconfirmed_user_fixture(db_session) -> UserSQL:
    """A user who signed up but has not entered the SMS code yet."""
    return UserFactory.create(unconfirmed=True)


@pytest.fixture
def user_profile_fixture(signed_in_user) -> UserProfileSQL:
    """user_fixture, signed in, with a profile."""
    return UserProfileFactory.create(user=signed_in_user)
