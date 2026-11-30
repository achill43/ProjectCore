import logging
from contextlib import asynccontextmanager

from api.depends.rate_limit_deps import attach_sign_up_limiters
from api.routers import include_routes
from config import settings
from core.exception_handles import ExceptionHandlers
from core.exceptions import (
    EntityAlreadyExistsException,
    EntityNotExistsException,
    NotAutorizationException,
    PermissionDenideException,
    RequestBodyTooLargeException,
    ServiceUnavailableException,
    TooManyRequestsException,
    ValidationError,
)
from core.middlewares import MAX_REQUEST_BODY_SIZE, MaxBodySizeMiddleware
from core.static_files import NoSniffStaticFiles
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi_injector import InjectorMiddleware, RequestScopeOptions, attach_injector
from injector_setup import injector_setup
from pydiator_setup import setup_pydiator


def init_app():
    # Without a root handler Python falls back to logging WARNING and above, so
    # anything an application module reports with logger.info — a finished
    # background task, for one — would never reach the console.
    logging.basicConfig(
        level=logging.INFO,
        format="%(levelname)s:     %(name)s - %(message)s",
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        """
        Function that handles startup and shutdown events.
        To understand more, read https://fastapi.tiangolo.com/advanced/events/
        """
        yield

    # Ініціалізація застосунку FastAPI
    _app = FastAPI(title=settings.PROJECT_NAME, docs_url="/api/docs")

    injector = injector_setup(app=_app)
    # Cleanup has to be switched on here: attach_injector rebinds
    # RequestScopeOptions to its own default, so setting it inside a module is
    # silently overwritten. Without it the request-scoped AsyncSession is never
    # exited, every request keeps its pooled connection checked out, and the
    # pool runs dry after 15 of them ("QueuePool limit of size 5 overflow 10
    # reached"). With it on, the scope closes the session when the request ends.
    attach_injector(_app, injector, RequestScopeOptions(enable_cleanup=True))
    setup_pydiator(injector)
    attach_sign_up_limiters(_app, settings)

    # Exception handler
    _app.add_exception_handler(Exception, ExceptionHandlers.unhandled_exception)
    _app.add_exception_handler(
        EntityAlreadyExistsException,
        ExceptionHandlers.already_exists,  # type: ignore
    )
    _app.add_exception_handler(
        ValidationError,
        ExceptionHandlers.internal_validation_exception,  # type: ignore
    )
    _app.add_exception_handler(
        NotAutorizationException,
        ExceptionHandlers.not_autorization,  # type: ignore
    )
    _app.add_exception_handler(
        EntityNotExistsException,
        ExceptionHandlers.entity_not_exist,  # type: ignore
    )
    _app.add_exception_handler(
        PermissionDenideException,
        ExceptionHandlers.permision_denide,  # type: ignore
    )
    _app.add_exception_handler(
        TooManyRequestsException,
        ExceptionHandlers.too_many_requests,  # type: ignore
    )
    _app.add_exception_handler(
        ServiceUnavailableException,
        ExceptionHandlers.service_unavailable,  # type: ignore
    )
    _app.add_exception_handler(
        RequestValidationError,
        ExceptionHandlers.request_validation_exception,  # type: ignore
    )
    _app.add_exception_handler(
        RequestBodyTooLargeException,
        ExceptionHandlers.request_too_large,  # type: ignore
    )

    # Middlewares. The last one added runs first, so CORS wraps the others and
    # a 413 from MaxBodySizeMiddleware still carries the CORS headers the
    # browser needs to read it.
    _app.add_middleware(MaxBodySizeMiddleware, max_body_size=MAX_REQUEST_BODY_SIZE)
    _app.add_middleware(InjectorMiddleware, injector=injector)
    _app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    include_routes(_app)

    # Serves what LocalFileStorageService stores: its default directory and URL
    # prefix are both /files, and module.py builds the public storage with the
    # defaults. Only images decoded and saved again get there
    # (utils/images.sanitize_image), so nothing is served from this origin that
    # a browser would run, nor any metadata a photo carried.
    # check_dir is off because the directory exists only in the container (a
    # volume in docker-compose), while the tests import this module on the host.
    _app.mount(
        "/files", NoSniffStaticFiles(directory="/files", check_dir=False), name="files"
    )

    return _app


app = init_app()
