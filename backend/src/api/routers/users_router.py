from typing import Annotated

from api.depends.auth_deps import get_current_user
from api.depends.rate_limit_deps import limit_sign_ups
from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from pydiator_core.mediatr import pydiator
from api.routers.uploads import read_upload
from application.use_cases.users.confirm_phone_number import (
    ConfirmPhoneNumberRequest,
    ConfirmPhoneNumberResponse,
)
from application.use_cases.users.create_user import (
    CreateUserRequest,
    CreateUserResponse,
)
from application.use_cases.users.create_user_profile import (
    CreateUserProfileRequest,
    CreateUserProfileResponse,
    ProfileUserType,
)
from application.use_cases.users.get_current_user_profile import (
    GetCurrentUserProfileRequest,
    GetCurrentUserProfileResponse,
)
from application.use_cases.users.refresh_token import (
    RefreshTokenRequest,
    RefreshTokenResponse,
)
from application.use_cases.users.update_user_profile import (
    UpdateUserProfileRequest,
    UpdateUserProfileResponse,
)
from application.use_cases.users.user_login import UserLoginRequest, UserLoginResponse
from utils.images import MAX_IMAGE_SIZE

users_router = APIRouter(prefix="/users", tags=["User"])


@users_router.post(
    "/sign_up/",
    summary="Create new user",
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_200_OK: {"model": CreateUserResponse},
    },
    dependencies=[Depends(limit_sign_ups)],
)
async def sign_up(req: CreateUserRequest):
    return await pydiator.send(req=req)


@users_router.post(
    "/confirm_phone_number/",
    summary="Confirm phone number and activate user",
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_200_OK: {"model": ConfirmPhoneNumberResponse},
    },
)
async def confirm_phone_number(req: ConfirmPhoneNumberRequest):
    return await pydiator.send(req=req)


@users_router.post(
    "/sign_in/",
    summary="Login in system",
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_200_OK: {"model": UserLoginResponse},
    },
)
async def sign_in(req: UserLoginRequest):
    return await pydiator.send(req=req)


@users_router.post(
    "/refresh_token/",
    summary="Refresh access token",
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_200_OK: {"model": RefreshTokenResponse},
    },
)
async def refresh_token(req: RefreshTokenRequest):
    return await pydiator.send(req=req)


@users_router.get(
    "/user_profile/",
    summary="Get details user profile",
    response_model=GetCurrentUserProfileResponse,
    dependencies=[Depends(get_current_user)],
)
async def get_user_profile():
    return await pydiator.send(req=GetCurrentUserProfileRequest())


@users_router.post(
    "/user_profile/",
    summary="Create new user profile",
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_200_OK: {"model": CreateUserProfileResponse},
    },
    dependencies=[Depends(get_current_user)],
)
async def create_user_profile(
    # multipart/form-data rather than JSON, because the photo is a file.
    user_id: Annotated[int, Form()],
    first_name: Annotated[str, Form()],
    last_name: Annotated[str, Form()],
    email: Annotated[str, Form()],
    user_type: Annotated[ProfileUserType, Form()] = ProfileUserType.USER,
    photo: Annotated[UploadFile | None, File()] = None,
):
    return await pydiator.send(
        req=CreateUserProfileRequest(
            user_id=user_id,
            first_name=first_name,
            last_name=last_name,
            email=email,
            user_type=user_type,
            photo=await read_upload(photo, MAX_IMAGE_SIZE),
        )
    )


@users_router.put(
    "/user_profile/",
    summary="Update current user profile",
    status_code=status.HTTP_200_OK,
    responses={
        status.HTTP_200_OK: {"model": UpdateUserProfileResponse},
    },
    dependencies=[Depends(get_current_user)],
)
async def update_user_profile(
    # multipart/form-data rather than JSON, because the photo is a file.
    first_name: Annotated[str, Form()],
    last_name: Annotated[str, Form()],
    email: Annotated[str, Form()],
    user_type: Annotated[ProfileUserType | None, Form()] = None,
    photo: Annotated[UploadFile | None, File()] = None,
):
    return await pydiator.send(
        req=UpdateUserProfileRequest(
            first_name=first_name,
            last_name=last_name,
            email=email,
            user_type=user_type,
            photo=await read_upload(photo, MAX_IMAGE_SIZE),
        )
    )
