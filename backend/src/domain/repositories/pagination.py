from domain.entities import PaginatedEntities
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

DEFAULT_PAGE = 1
DEFAULT_PAGE_SIZE = 100
# The largest page a list request accepts.
MAX_PAGE_SIZE = 100


async def paginate(
    db: AsyncSession,
    query: Select,
    page: int = DEFAULT_PAGE,
    page_size: int = DEFAULT_PAGE_SIZE,
) -> PaginatedEntities:
    """Runs `query` for a single page and reports how many rows matched overall.

    Shared by every repository so the count-then-page pair exists once: running
    the query and then handing the *result* back to the session is an easy
    mistake, and it fails at runtime rather than at type-check time.
    """
    # Clamped because repositories are also called internally, where the values
    # do not pass through request validation. page=0 would offset by -page_size.
    page = max(page, DEFAULT_PAGE)
    page_size = max(page_size, 1)

    # Counted before offset/limit, so `total` describes the whole match rather
    # than the size of the page.
    total = await db.scalar(select(func.count()).select_from(query.subquery()))
    results = await db.scalars(query.offset((page - 1) * page_size).limit(page_size))

    return PaginatedEntities(
        total=total or 0,
        page=page,
        page_size=page_size,
        data=list(results),
    )
