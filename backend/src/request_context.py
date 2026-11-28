from typing import TypedDict

from infrastructure.db.models.users import UserType


class RequestUserDataDict(TypedDict):
    user_id: int
    user_phone_number: str
    # From the profile; USER for a user without one. get_current_user reads it
    # in the same query as the user, so require_roles needs no query of its own.
    user_type: UserType


class RequestEmbeddableDataDict(TypedDict):
    register_ids: list[int]


class RequestContextValuesDict(TypedDict):
    user: RequestUserDataDict | None


class RequestContextProvider:
    def __init__(self):
        self._values = RequestContextValuesDict(user=None)

    def set_user(self, user: RequestUserDataDict):
        self._values["user"] = user

    def get_user(self) -> RequestUserDataDict:
        if not self._values["user"]:
            # Potentially breaks all celery tasks
            raise Exception("User is not set in request context")
        return self._values["user"]
