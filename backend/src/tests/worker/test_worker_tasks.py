"""The Celery side: InjectorTask runs async tasks with the API's DI, and beat
schedules only tasks that exist.

worker/tasks.py has no tasks at the moment, so these tests register one of
their own, written the way a real task is: it sends a request to pydiator and
returns plain values.

Most tests call a task the way the worker does: synchronously, outside any
running event loop. Hence plain `def` tests.
"""

import threading
from collections.abc import Iterator
from typing import cast

import pytest
import worker.base
from application.use_cases.users.user_login import UserLoginRequest, UserLoginResponse
from core.exceptions import ServiceUnavailableException
from factories import USER_PASSWORD, UserFactory
from infrastructure.db.sqlalchemy_repositories.users.user_repository import (
    UserRegisterRepositorySQLAlchemy,
)
from kombu.exceptions import OperationalError
from pydiator_core.mediatr import pydiator
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool
from worker.base import (
    QUEUE_UNAVAILABLE_MESSAGE,
    build_worker_injector,
    close_event_loop,
)
from worker.celery_app import async_task, celery_app


@async_task
async def sign_in_task(phone_number: str, password: str) -> int:
    """Signs the user in through pydiator; returns the user's id."""
    response = cast(
        UserLoginResponse,
        await pydiator.send(
            req=UserLoginRequest(phone_number=phone_number, password=password)
        ),
    )
    return response.user.id


class RecordingSession(AsyncSession):
    """Remembers being closed, which the end of a run's request scope does."""

    closed = False

    async def close(self) -> None:
        self.closed = True
        await super().close()


@pytest.fixture
def worker_sessions(db_session, db_engine, monkeypatch) -> Iterator[list]:
    """Points the worker at the test database; lists the sessions it opens.

    The worker builds its injector on its first task, so the builder is
    swapped for one on the test database, and any injector an earlier test
    left behind is forgotten. Without a pool, as in the worker.
    """
    sessions = async_sessionmaker(
        bind=create_async_engine(db_engine.url, poolclass=NullPool),
        class_=RecordingSession,
        expire_on_commit=False,
    )
    opened: list[RecordingSession] = []

    def open_session() -> AsyncSession:
        session = sessions()
        opened.append(session)
        return session

    injector = build_worker_injector(open_session)
    monkeypatch.setattr(worker.base, "build_worker_injector", lambda: injector)
    monkeypatch.setattr(worker.base, "_process", None)
    yield opened
    close_event_loop()


def test_task_runs_the_use_case_on_the_database(worker_sessions):
    user = UserFactory.create()

    assert sign_in_task(user.phone_number, USER_PASSWORD) == user.id


def test_each_run_gets_a_session_of_its_own_and_closes_it(worker_sessions):
    user = UserFactory.create()

    sign_in_task(user.phone_number, USER_PASSWORD)
    sign_in_task(user.phone_number, USER_PASSWORD)

    first, second = worker_sessions
    assert first is not second
    assert first.closed and second.closed


def test_failed_run_still_closes_its_session(worker_sessions, monkeypatch):
    async def fail(self, phone_number):
        raise RuntimeError("database went away")

    monkeypatch.setattr(
        UserRegisterRepositorySQLAlchemy, "get_user_by_phone_number", fail
    )

    # Raised to Celery, which records the run as failed.
    with pytest.raises(RuntimeError, match="database went away"):
        sign_in_task("+380000000000", USER_PASSWORD)

    [session] = worker_sessions
    assert session.closed


async def test_enqueue_sends_the_task_without_blocking_the_event_loop(monkeypatch):
    sent = []

    def apply_async(args, kwargs):
        sent.append((args, kwargs, threading.get_ident()))
        return "async-result"

    monkeypatch.setattr(sign_in_task, "apply_async", apply_async)

    result = await sign_in_task.enqueue("+380000000000", password=USER_PASSWORD)

    assert result == "async-result"
    [(args, kwargs, thread_id)] = sent
    assert (args, kwargs) == (("+380000000000",), {"password": USER_PASSWORD})
    # Off the event loop's thread, so a slow Redis holds up no other request.
    assert thread_id != threading.get_ident()


@pytest.mark.parametrize(
    "failure",
    [
        # What the Redis result backend raises once it gives up reconnecting,
        # which with Redis stopped comes before the broker's own error.
        RuntimeError("Retry limit exceeded while trying to reconnect"),
        # What the broker raises when it refuses the message.
        OperationalError("Error 111 connecting to redis:6379. Connection refused."),
    ],
)
async def test_enqueue_raises_service_unavailable_when_redis_is_unreachable(
    monkeypatch, failure
):
    def apply_async(args, kwargs):
        raise failure

    monkeypatch.setattr(sign_in_task, "apply_async", apply_async)

    with pytest.raises(ServiceUnavailableException) as error:
        await sign_in_task.enqueue("+380000000000", USER_PASSWORD)

    # A 503 with a Ukrainian message rather than a 500 with a stack trace.
    assert error.value.error_info.message == QUEUE_UNAVAILABLE_MESSAGE
    assert error.value.__cause__ is failure


def test_beat_schedules_only_tasks_the_worker_registers():
    # What the worker imports at start: celery_app's include list.
    celery_app.loader.import_default_modules()

    scheduled = {entry["task"] for entry in celery_app.conf.beat_schedule.values()}

    # Beat names tasks by string, so a task that was renamed or moved would
    # otherwise only show up as an error in the worker's log. The schedule is
    # empty for now; this guards the entries added to it later.
    assert scheduled <= set(celery_app.tasks)


def test_worker_does_not_prefetch():
    """In the config, not only on compose's command line: a task prefetched
    while a long task holds the worker would run twice once Redis's
    visibility_timeout passed (see worker/celery_app.py)."""
    assert celery_app.conf.worker_disable_prefetch is True
