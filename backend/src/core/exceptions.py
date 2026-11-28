from starlette import status
from starlette.exceptions import HTTPException


class ErrorInfoModel:
    VALIDATION_ERROR_CODE = 1
    ALREADY_EXISTS = 2
    NOT_AUTH = 3
    NOT_EXIST = 4
    PERMISSION_DENIDE = 5
    TOO_MANY_REQUESTS = 6
    SERVICE_UNAVAILABLE = 7

    def __init__(self, code: int, message: str):
        self.code = code
        self.message = message

    def __repr__(self):
        return f"code:{self.code},message:{self.message}"


class BaseException(Exception):
    def __init__(
        self, error_info: ErrorInfoModel, exception: Exception | None = None
    ) -> None:
        super().__init__()
        self.exception = exception
        self.error_info = error_info


class ValidationError(BaseException):
    def __init__(self, message: str, exception: Exception | None = None) -> None:
        super().__init__(
            ErrorInfoModel(ErrorInfoModel.VALIDATION_ERROR_CODE, message), exception
        )


class EntityAlreadyExistsException(BaseException):
    def __init__(
        self, message: str = "Entity already exists", exception: Exception | None = None
    ) -> None:
        super().__init__(
            ErrorInfoModel(ErrorInfoModel.ALREADY_EXISTS, message), exception
        )


class NotAutorizationException(BaseException):
    def __init__(
        self,
        message: str = "You are not autorization",
        exception: Exception | None = None,
    ) -> None:
        super().__init__(ErrorInfoModel(ErrorInfoModel.NOT_AUTH, message), exception)


class EntityNotExistsException(BaseException):
    def __init__(
        self, message: str = "Entity not exists", exception: Exception | None = None
    ) -> None:
        super().__init__(ErrorInfoModel(ErrorInfoModel.NOT_EXIST, message), exception)


class PermissionDenideException(BaseException):
    def __init__(
        self,
        message: str = "You do not have permision for this operation",
        exception: Exception | None = None,
    ) -> None:
        super().__init__(
            ErrorInfoModel(ErrorInfoModel.PERMISSION_DENIDE, message), exception
        )


class TooManyRequestsException(BaseException):
    def __init__(
        self,
        message: str = "Забагато запитів. Спробуйте пізніше.",
        exception: Exception | None = None,
    ) -> None:
        super().__init__(
            ErrorInfoModel(ErrorInfoModel.TOO_MANY_REQUESTS, message), exception
        )


class ServiceUnavailableException(BaseException):
    """A service the request depends on, such as the task queue, is unreachable."""

    def __init__(
        self,
        message: str = "Сервіс тимчасово недоступний. Спробуйте пізніше.",
        exception: Exception | None = None,
    ) -> None:
        super().__init__(
            ErrorInfoModel(ErrorInfoModel.SERVICE_UNAVAILABLE, message), exception
        )


class RequestBodyTooLargeException(HTTPException):
    """The request body is larger than app.middlewares.MaxBodySizeMiddleware allows.

    An HTTPException rather than one of the exceptions above: it is raised while
    FastAPI reads the body, and FastAPI answers anything else raised there with
    a 400 "There was an error parsing the body".
    """

    def __init__(self) -> None:
        super().__init__(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE)
        self.error_info = ErrorInfoModel(
            ErrorInfoModel.VALIDATION_ERROR_CODE,
            "Запит завеликий: файл перевищує допустимий розмір!",
        )
