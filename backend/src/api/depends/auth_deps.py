from core.exceptions import PermissionDenideException
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from injector import Injector
from infrastructure.db.models.users import UserType
from domain.repositories.repositories import UserRepository
from request_context import RequestContextProvider, RequestUserDataDict
from domain.entities.users import UserResponse
from utils.jwt_token import check_expired_token, decode_token


async def get_current_user(
    request: Request,
    access_token: HTTPAuthorizationCredentials = Depends(HTTPBearer()),
) -> UserResponse:
    injector: Injector = request.app.state.injector
    user_repo = injector.get(UserRepository)
    context = injector.get(RequestContextProvider)
    decoded_token = decode_token(access_token.credentials)

    if not decoded_token:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not check_expired_token(decoded_token.get("date_exp", None)):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expired",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # The type is read in the same query, so require_roles does not need a
    # second round trip for the profile.
    found = await user_repo.get_user_and_type_by_phone_number(
        phone_number=decoded_token.get("phone_number", "")
    )

    if not found:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Could not find user",
        )
    user, user_type = found

    context.set_user(
        user=RequestUserDataDict(
            user_id=user.id, user_phone_number=user.phone_number, user_type=user_type
        )
    )

    request.state.user = UserResponse.from_orm(user)
    return request.state.user


def require_roles(*roles: UserType):
    """A dependency that lets through only signed-in users of the given types.

    Use it as Depends(require_roles(UserType.ADMIN)). It runs get_current_user
    first, so the route needs no separate Depends(get_current_user).
    """

    async def check_roles(
        request: Request, user: UserResponse = Depends(get_current_user)
    ) -> UserResponse:
        injector: Injector = request.app.state.injector
        # Put there by get_current_user, which read it with the user.
        user_type = injector.get(RequestContextProvider).get_user()["user_type"]

        if user_type not in roles:
            raise PermissionDenideException(
                "У вас немає прав для доступу до цього ресурсу"
            )
        return user

    return check_roles
