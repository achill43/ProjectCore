import traceback
from typing import List, Optional, Tuple, TypedDict, Union

from core.exceptions import (
    EntityAlreadyExistsException,
    EntityNotExistsException,
    ErrorInfoModel,
    NotAutorizationException,
    PermissionDenideException,
    RequestBodyTooLargeException,
    ServiceUnavailableException,
    TooManyRequestsException,
    ValidationError,
)
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel
from starlette import status
from starlette.responses import JSONResponse

Loc = Tuple[Union[int, str], ...]


class ValidationErrorDict(TypedDict):
    loc: Loc | None
    msg: str | None
    type: str | None


class ErrorInfoContainer:
    # General errors
    unhandled_error = ErrorInfoModel(code=1, message="Internal server error")
    could_not_get_excepted_response = ErrorInfoModel(
        code=2, message="Could not get expected response"
    )
    model_validation_error = ErrorInfoModel(code=3, message="Model validation error")
    not_found_error = ErrorInfoModel(code=4, message="Not found")
    request_validation_error = ErrorInfoModel(
        code=ErrorInfoModel.VALIDATION_ERROR_CODE,
        message="Перевірте, чи всі обов'язкові поля заповнені правильно!",
    )


class ErrorResponseModel(BaseModel):
    error_code: int | None = None
    error_message: str | None = None
    error_detail: list | None = None
    validation_errors: list[ValidationErrorDict] | None = None


class ExceptionHandlers:
    @staticmethod
    def __get_error_content(
        error_info: ErrorInfoModel,
        error_detail: Optional[List] = None,
        validation_errors: Optional[List[ValidationErrorDict]] = None,
    ):
        return jsonable_encoder(
            ErrorResponseModel(
                error_code=error_info.code,
                error_message=error_info.message,
                error_detail=error_detail,
                validation_errors=validation_errors,
            ).dict()
        )

    @staticmethod
    def __get_stack_trace(exc: Exception) -> str:
        return "".join(traceback.TracebackException.from_exception(exc).format())

    @staticmethod
    def unhandled_exception(_, exc: Exception):
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=ExceptionHandlers.__get_error_content(
                error_info=ErrorInfoContainer.unhandled_error,
                error_detail=[ExceptionHandlers.__get_stack_trace(exc)],
            ),
        )

    @staticmethod
    def request_validation_exception(_, exc: RequestValidationError):
        # FastAPI's own answer is {"detail": [...]}, which has no error_message,
        # so the clients could only show a generic text.
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=ExceptionHandlers.__get_error_content(
                error_info=ErrorInfoContainer.request_validation_error,
                validation_errors=[
                    ValidationErrorDict(
                        loc=tuple(error["loc"]), msg=error["msg"], type=error["type"]
                    )
                    for error in exc.errors()
                ],
            ),
        )

    @staticmethod
    def request_too_large(_, exc: RequestBodyTooLargeException):
        return JSONResponse(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            content=ExceptionHandlers.__get_error_content(error_info=exc.error_info),
        )

    @staticmethod
    def internal_validation_exception(_, exc: ValidationError):
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content=ExceptionHandlers.__get_error_content(error_info=exc.error_info),
        )

    @staticmethod
    def already_exists(_, exc: EntityAlreadyExistsException):
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content=ExceptionHandlers.__get_error_content(error_info=exc.error_info),
        )

    @staticmethod
    def not_autorization(_, exc: NotAutorizationException):
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content=ExceptionHandlers.__get_error_content(error_info=exc.error_info),
        )

    @staticmethod
    def entity_not_exist(_, exc: EntityNotExistsException):
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content=ExceptionHandlers.__get_error_content(error_info=exc.error_info),
        )

    @staticmethod
    def permision_denide(_, exc: PermissionDenideException):
        return JSONResponse(
            status_code=status.HTTP_403_FORBIDDEN,
            content=ExceptionHandlers.__get_error_content(error_info=exc.error_info),
        )

    @staticmethod
    def too_many_requests(_, exc: TooManyRequestsException):
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content=ExceptionHandlers.__get_error_content(error_info=exc.error_info),
        )

    @staticmethod
    def service_unavailable(_, exc: ServiceUnavailableException):
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=ExceptionHandlers.__get_error_content(error_info=exc.error_info),
        )
