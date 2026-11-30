from pathlib import Path
from typing import AsyncIterator, Tuple
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
import pytest_asyncio
from application.interfaces.file_storage_services import FileStorageService
from application.interfaces.verification_code_sender import VerificationCodeSenderPort
from core.server import app, init_app
from factories import FactorySession, UserFactory, UserProfileFactory, reset_sequences
from factory.random import reseed_random
from fastapi import Depends, FastAPI
from fastapi_injector import InjectorMiddleware, attach_injector, request_scope
from fastapi_injector.request_scope import RequestScope, _request_id_ctx
from httpx import ASGITransport, AsyncClient
from infrastructure.db.db import Base, get_db
from infrastructure.db.models.users import UserProfileSQL, UserSQL, UserType
from infrastructure.external.file_storage_services.local_file_storage_service import (
    LocalFileStorageService,
)
from injector import Injector, InstanceProvider
from injector_setup import injector_setup
from pydiator_core.mediatr import Mediatr
from pydiator_setup import setup_pydiator
from request_context import RequestContextProvider, RequestUserDataDict
from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from utils.jwt_token import generate_token, generate_token_data

DATABASE_URL = "sqlite+aiosqlite:///./test.db"
# The same file through the synchronous driver, for the factories.
FACTORY_DATABASE_URL = "sqlite:///./test.db"

# Seed for Faker and the fuzzy attributes, applied before every test.
FACTORY_SEED = "sto-ua"

engine = create_async_engine(DATABASE_URL, echo=False, future=True)
# expire_on_commit mirrors the app's SessionLocal. Left at the default, every
# commit expires the instances already loaded, so the next attribute read wants
# a refresh — which is IO, and under asyncio that surfaces as MissingGreenlet
# rather than as anything resembling the real failure.
TestSessionLocal = async_sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

# Factories write through a synchronous session on the same file (see
# factories/base.py). Every factory commits at once, so the two connections
# never hold a write lock at the same time.
FactorySession.configure(bind=create_engine(FACTORY_DATABASE_URL))


@pytest.fixture(autouse=True)
def reset_factory_state():
    """Gives each test the same factory data, whatever ran before it.

    Faker, the fuzzy attributes and the Sequence counters keep their state
    between tests. Seeded only once, at import, the values a test gets would
    depend on which tests ran before it (selection, order, xdist), and a
    failure from the full suite would not reproduce when the test runs alone.

    Autouse fixtures run before the other fixtures of a test, so this also
    covers objects that fixtures such as user_fixture create.
    """
    reseed_random(FACTORY_SEED)
    reset_sequences()


@pytest.fixture
def fake_code_sender() -> AsyncMock:
    """Stands in for the verification code sender in both test injectors.

    The real one, TelegramGatewayClient, sends a paid Telegram message to a
    real phone, and without TELEGRAM_GATEWAY_TOKEN (as in CI) it refuses to
    send at all. Tests that care what was sent can assert on this mock.
    """
    return AsyncMock(spec=VerificationCodeSenderPort)


@pytest.fixture(scope="session")
def db_engine():
    return engine


@pytest_asyncio.fixture
async def db_session(db_engine):
    """The handlers' session, on a freshly created schema.

    It also scopes the factories: their session is released here, before the
    schema is dropped, so no factory object outlives its test.
    """
    async with db_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with TestSessionLocal() as session:
        yield session

    FactorySession.remove()
    async with db_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.fixture
def test_app(db_session, fake_code_sender) -> Tuple[FastAPI, Injector, Mediatr]:
    injector = injector_setup(app)
    attach_injector(app, injector)
    app.add_middleware(InjectorMiddleware, injector=injector)

    # Override get_db dependency
    app.dependency_overrides[get_db] = Depends(db_session)
    injector.binder.bind(AsyncSession, to=db_session, scope=request_scope)
    # An explicit provider, for the same reason as in storage_dir.
    injector.binder.bind(
        VerificationCodeSenderPort, to=InstanceProvider(fake_code_sender)
    )

    pydiator = setup_pydiator(injector)

    # Set up request scope cache
    request_id = uuid4()
    _request_id_ctx.set(request_id)
    request_scope_obj = injector.get(RequestScope)
    request_scope_obj.cache[request_id] = {}

    return app, injector, pydiator


@pytest.fixture
def set_context_user(test_app):
    """Marks a user as signed in.

    Handlers that call RequestContextProvider.get_user() need this: outside a
    real request nothing populates the context, and get_user() raises.
    """
    _, injector, _ = test_app

    def _set_context_user(
        user_id: int,
        phone_number: str = "+380501234567",
        user_type: UserType = UserType.USER,
    ) -> None:
        context = injector.get(RequestContextProvider)
        context.set_user(
            RequestUserDataDict(
                user_id=user_id, user_phone_number=phone_number, user_type=user_type
            )
        )

    return _set_context_user


@pytest.fixture
def storage_dir(test_app, tmp_path) -> Path:
    """Points file storage at an empty temp dir.

    The app's default, /files, is not writable outside the container, and
    tests must not leave files behind anyway.
    """
    _, injector, _ = test_app
    path = tmp_path / "files"
    path.mkdir()
    # An explicit provider: binding a bare instance makes injector run
    # isinstance() against the interface, which a plain Protocol refuses.
    injector.binder.bind(
        FileStorageService,
        to=InstanceProvider(LocalFileStorageService(str(path))),
    )
    return path


@pytest.fixture
def http_app(db_session, tmp_path, fake_code_sender) -> FastAPI:
    """A fresh app for tests that go through HTTP, on the test database.

    Its own instance rather than app.server.app: test_app adds middleware to
    that one for every test, which Starlette refuses once a request has been
    served. Don't combine it with test_app (or fixtures built on it, such as
    signed_in_user) in one test: both point the shared pydiator at their own
    injector, and the requests would resolve handlers through the wrong one.

    Uploads land in tmp_path / "files".
    """
    _app = init_app()
    injector: Injector = _app.state.injector
    injector.binder.bind(AsyncSession, to=db_session, scope=request_scope)
    # Explicit providers, for the same reason as in storage_dir.
    injector.binder.bind(
        FileStorageService,
        to=InstanceProvider(LocalFileStorageService(str(tmp_path / "files"))),
    )
    injector.binder.bind(
        VerificationCodeSenderPort, to=InstanceProvider(fake_code_sender)
    )
    return _app


@pytest_asyncio.fixture
async def http_client(http_app) -> AsyncIterator[AsyncClient]:
    async with AsyncClient(
        transport=ASGITransport(app=http_app), base_url="http://test"
    ) as client:
        yield client


@pytest.fixture
def auth_headers(user_fixture) -> dict[str, str]:
    """user_fixture's bearer token, sent the way the clients send it."""
    token_data = generate_token_data(
        user_fixture, jti=uuid4().hex, live_time=3600, token_type="access"
    )
    return {"Authorization": f"Bearer {generate_token(token_data)}"}


@pytest.fixture
def user_fixture(db_session) -> UserSQL:
    """An activated user; the password is factories.USER_PASSWORD."""
    return UserFactory.create()


@pytest.fixture
def admin_profile(user_fixture) -> UserProfileSQL:
    """Makes user_fixture an admin, so auth_headers pass require_roles(ADMIN)."""
    return UserProfileFactory.create(user=user_fixture, user_type=UserType.ADMIN)


@pytest.fixture
def other_user_fixture(db_session) -> UserSQL:
    """A second activated user, for ownership checks.

    Not signed in: tests that need this user as the caller set the context
    themselves, so the default caller stays user_fixture.
    """
    return UserFactory.create()


@pytest.fixture
def signed_in_user(user_fixture, set_context_user) -> UserSQL:
    """user_fixture, who also counts as signed in.

    Several handlers read RequestContextProvider.get_user(); outside a real
    request nothing fills it, so it has to be set explicitly.
    """
    set_context_user(user_fixture.id, user_fixture.phone_number)
    return user_fixture
