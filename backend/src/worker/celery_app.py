"""The Celery app. docker-compose runs its worker and its beat from backend/src:

    celery -A worker.celery_app:celery_app worker --concurrency=1 -l info
    celery -A worker.celery_app:celery_app beat -l info

Prefetching is switched off below (worker_disable_prefetch), not on the command
line, so a worker started any other way keeps it off too.

Tasks are async functions registered with @async_task, which runs them on
worker.base.InjectorTask. A new task module has to go into the include list.
"""

from collections.abc import Callable, Coroutine
from typing import Any, ParamSpec, TypeVar, cast

from celery import Celery
from config import settings
from worker.base import AsyncTask, InjectorTask

P = ParamSpec("P")
R = TypeVar("R")

celery_app = Celery(
    "project_core",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    # The worker imports these before its first task. That also registers, with
    # pydiator, the use cases the tasks send to (see worker.base).
    include=["worker.tasks"],
)
celery_app.conf.update(
    # Crontab entries in beat_schedule read in Ukrainian time; Celery still
    # keeps its own timestamps in UTC.
    timezone="Europe/Kyiv",
    # Retries the broker while it is starting, as Celery 5 does by default, and
    # spares the warning Celery 5.3+ logs when this is left unset.
    broker_connection_retry_on_startup=True,
    # A worker takes a message only when a process is free to run it. A task
    # can run for hours, and Redis gives a fetched but unacknowledged message to
    # a worker again after its visibility_timeout (1 hour), so a prefetched task
    # waiting behind a long one would run twice. Without prefetching it stays
    # in the queue.
    worker_disable_prefetch=True,
    # Periodic tasks for beat. None at the moment.
    beat_schedule={},
)


def async_task(fn: Callable[P, Coroutine[Any, Any, R]]) -> AsyncTask[P, R]:
    """Registers fn, an `async def`, as a task that runs on InjectorTask.

    The same as @celery_app.task(base=InjectorTask), typed. Pyright cannot
    follow Celery's untyped decorator and keeps seeing the coroutine function:
    calling the task would look like a coroutine left unawaited, and enqueue
    would be unknown.
    """
    return cast(AsyncTask[P, R], celery_app.task(base=InjectorTask)(fn))
