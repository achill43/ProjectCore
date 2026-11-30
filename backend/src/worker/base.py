"""Runs async tasks in the Celery worker with the API's dependency injection.

Celery calls a task synchronously, while the use cases, the repositories and
their AsyncSession are async. InjectorTask bridges the two the way
InjectorMiddleware does for a request: every run gets a request scope of its
own on the worker's injector, so a task sends a request to pydiator and the
handler resolves exactly as it would in a route. When the run ends the scope
closes its session, which also rolls back whatever a failed run left
uncommitted.

    @async_task  # from worker.celery_app
    async def my_task(user_id: int) -> int:
        response = await pydiator.send(req=SomeRequest(user_id=user_id))
        return response.count

Async code in the API sends it with `await my_task.enqueue(user_id)`.

Tasks run in the worker only. The first run in a process points the global
pydiator at the worker's injector, so a task run inside the API process (a
direct call, or task_always_eager) would take pydiator away from the API's
requests.

Nothing is built at import. Celery's prefork pool forks its children from the
process that imported the task modules, and neither an event loop nor the
thread fastapi_injector's RequestScope starts survives a fork. So a process
builds its injector on its first task, and a thread its event loop.
"""

import asyncio
import logging
import os
import threading
from collections.abc import Callable
from typing import Any, ParamSpec, Protocol, TypeVar

from celery import Task
from celery.result import AsyncResult
from celery.signals import worker_process_shutdown
from config import settings
from core.exceptions import ServiceUnavailableException
from fastapi_injector import RequestScopeFactory, RequestScopeOptions, request_scope
from injector import CallableProvider, Injector, InstanceProvider, singleton
from injector_setup import injector_setup
from kombu.exceptions import OperationalError
from pydiator_setup import setup_pydiator
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

logger = logging.getLogger(__name__)

QUEUE_UNAVAILABLE_MESSAGE = "Черга фонових завдань зараз недоступна. Спробуйте пізніше."


def build_worker_injector(
    session_factory: Callable[[], AsyncSession] | None = None,
) -> Injector:
    """The API's injector, plus what attach_injector adds to it in the app.

    Each run's session comes from session_factory, by default a sessionmaker
    of the worker's own.
    """
    injector = injector_setup()
    # Cleanup on, as in app/server.py: closing a run's scope then closes its
    # session. Without it every run would leave its connection open.
    injector.binder.bind(
        RequestScopeOptions,
        to=InstanceProvider(RequestScopeOptions(enable_cleanup=True)),
        scope=singleton,
    )
    injector.binder.bind(RequestScopeFactory, to=RequestScopeFactory, scope=singleton)

    # Not db.SessionLocal by default: its engine keeps a pool, and an asyncpg
    # connection belongs to the event loop that opened it. Without a pool a
    # connection lasts as long as its session, one run, so none is ever handed
    # to another loop or process.
    sessions = session_factory or async_sessionmaker(
        bind=create_async_engine(
            settings.DATABASE_URL, echo=settings.ECHO_SQL, poolclass=NullPool
        ),
        expire_on_commit=False,
    )
    injector.binder.bind(
        AsyncSession, to=CallableProvider(lambda: sessions()), scope=request_scope
    )
    return injector


_process: tuple[int, Injector] | None = None
_process_lock = threading.Lock()
_thread = threading.local()


def worker_injector() -> Injector:
    """This process's injector, built and handed to pydiator on first use."""
    global _process
    with _process_lock:
        if _process is None or _process[0] != os.getpid():
            injector = build_worker_injector()
            # Registers the handlers imported so far. Before its first task the
            # worker imports every module in celery_app's include list, and
            # each imports the use cases its tasks send to.
            setup_pydiator(injector)
            _process = (os.getpid(), injector)
        return _process[1]


def _event_loop() -> asyncio.AbstractEventLoop:
    """This thread's loop, kept between runs as the API keeps its own."""
    loop: asyncio.AbstractEventLoop | None = getattr(_thread, "loop", None)
    if loop is None or loop.is_closed() or _thread.pid != os.getpid():
        loop = _thread.loop = asyncio.new_event_loop()
        _thread.pid = os.getpid()
    return loop


@worker_process_shutdown.connect
def close_event_loop(**_: Any) -> None:
    """Closes the calling thread's loop, if it has one.

    Connected to worker_process_shutdown, which a pool process sends on the
    thread its tasks ran on.
    """
    loop: asyncio.AbstractEventLoop | None = getattr(_thread, "loop", None)
    _thread.loop = None
    if loop is not None and not loop.is_closed():
        loop.run_until_complete(loop.shutdown_asyncgens())
        loop.close()


class InjectorTask(Task):
    """Base for tasks written as `async def`; see the module docstring."""

    def __call__(self, *args: Any, **kwargs: Any) -> Any:
        # Not through Task.__call__: the worker has already pushed this run's
        # request (its id, retries and so on), and Task.__call__ would push a
        # blank one over it.
        return _event_loop().run_until_complete(
            self._run_in_request_scope(*args, **kwargs)
        )

    async def _run_in_request_scope(self, *args: Any, **kwargs: Any) -> Any:
        async with worker_injector().get(RequestScopeFactory).create_scope():
            return await self.run(*args, **kwargs)

    async def enqueue(self, *args: Any, **kwargs: Any) -> AsyncResult:
        """Sends the task to the worker from async code, such as a handler.

        apply_async talks to Redis synchronously, and while Redis is
        unreachable it keeps retrying for a while. In a thread it does not hold
        up the event loop, and every other request on it, meanwhile.

        Raises ServiceUnavailableException (503) when Redis cannot be reached.
        """
        try:
            return await asyncio.to_thread(self.apply_async, args, kwargs)
        except (OperationalError, RuntimeError) as error:
            # With Redis stopped, the result backend fails first: before
            # publishing, apply_async subscribes to the task's result, and
            # after about 20 s of reconnecting the Redis backend raises a
            # RuntimeError ("The Celery application must be restarted"). It
            # need not be: the next send reconnects once Redis is back.
            # OperationalError is the broker refusing the message.
            logger.error("Could not send task %s: %r", self.name, error)
            raise ServiceUnavailableException(QUEUE_UNAVAILABLE_MESSAGE) from error


P = ParamSpec("P")
R_co = TypeVar("R_co", covariant=True)


class AsyncTask(Protocol[P, R_co]):
    """A task made with worker.celery_app.async_task, as pyright sees it."""

    name: str

    def __call__(self, *args: P.args, **kwargs: P.kwargs) -> R_co: ...

    async def enqueue(self, *args: P.args, **kwargs: P.kwargs) -> AsyncResult: ...
