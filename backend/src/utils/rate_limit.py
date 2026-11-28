import time
from collections.abc import Callable
from datetime import timedelta


class FixedWindowRateLimiter:
    """Allows up to limit hits per key in each window, counted in memory.

    The counts live in this process and reset when it restarts. With several
    workers each one counts on its own, so the real limit is the configured one
    times the number of workers. No lock: hit() never awaits, so under asyncio
    no other request runs in the middle of it.
    """

    def __init__(
        self,
        limit: int,
        window: timedelta,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._limit = limit
        self._window_seconds = window.total_seconds()
        self._clock = clock
        self._window_index: int | None = None
        self._counts: dict[str, int] = {}

    def hit(self, key: str) -> bool:
        """Counts one hit for key. Returns False, counting nothing, over the limit."""
        window_index = int(self._clock() // self._window_seconds)
        if window_index != self._window_index:
            # The previous window's counts no longer matter, so memory holds
            # only the keys seen in the current one.
            self._window_index = window_index
            self._counts.clear()
        count = self._counts.get(key, 0)
        if count >= self._limit:
            return False
        self._counts[key] = count + 1
        return True
