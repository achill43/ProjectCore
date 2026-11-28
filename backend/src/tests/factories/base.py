# Every factory declares an inner Meta, as factory_boy requires, and pyright
# reads each one as an incompatible override of the parent's Meta.
# pyright: reportIncompatibleVariableOverride=false

from typing import Any, Generic, TypeVar

from factory.alchemy import SQLAlchemyModelFactory
from factory.faker import Faker
from sqlalchemy.orm import scoped_session, sessionmaker

ModelT = TypeVar("ModelT")

# A synchronous session of its own, bound by tests/conftest.py to the same
# SQLite file the handlers use.
#
# Why not the handlers' AsyncSession: factory_boy is synchronous. Its
# SubFactory, SelfAttribute and Trait all expect create() to return the object,
# not a coroutine.
#
# A separate session is also closer to production: the rows exist before the
# request, and the handler loads its own copies. The objects a factory returns
# are snapshots from creation time. A handler that changes or rolls back a row
# leaves them alone.
#
# expire_on_commit=False keeps those snapshots readable after each commit.
FactorySession = scoped_session(sessionmaker(expire_on_commit=False))


def uk_faker(provider: str, **kwargs: Any) -> Faker:
    """Faker with Ukrainian data, to match the app's user-facing language."""
    return Faker(provider, locale="uk_UA", **kwargs)


class ModelFactory(SQLAlchemyModelFactory, Generic[ModelT]):
    """Base for every model factory: saves each object and commits it.

    Relationships are filled through their foreign-key columns, not through the
    relationship attributes. Each factory takes the related object under the
    relationship's name (user=...) and copies its id into the
    column. The related object is never attached to the new one, so an object
    from build() can be handed to a repository on the handlers' session without
    dragging this session's objects along. Relationships on the returned
    object still work: they load lazily, through this session.

    Pass the related object, not its id. A bare user_id=... still runs the user
    SubFactory and creates an unused user.

    SQLAlchemyModelFactory does not pass its model type on to create() and
    build(), so they are redeclared here to return the model.
    """

    class Meta:
        abstract = True
        sqlalchemy_session = FactorySession
        sqlalchemy_session_persistence = "commit"

    @classmethod
    def create(cls, **kwargs: Any) -> ModelT:
        return super().create(**kwargs)

    @classmethod
    def build(cls, **kwargs: Any) -> ModelT:
        return super().build(**kwargs)

    @classmethod
    def create_batch(cls, size: int, **kwargs: Any) -> list[ModelT]:
        return super().create_batch(size, **kwargs)

    @classmethod
    def build_batch(cls, size: int, **kwargs: Any) -> list[ModelT]:
        return super().build_batch(size, **kwargs)


def reset_sequences() -> None:
    """Restarts every factory's Sequence counter from 0.

    The counters live on the factory classes, so without a reset they keep
    counting across tests. force=True also resets a factory that shares its
    counter with a parent factory.
    """
    pending = list(ModelFactory.__subclasses__())
    while pending:
        factory_class = pending.pop()
        pending.extend(factory_class.__subclasses__())
        if not factory_class._meta.abstract:
            factory_class.reset_sequence(force=True)
