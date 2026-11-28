"""require_roles over HTTP, on a route for admins only.

No route of the app is limited to a role at the moment, so these tests add one
of their own to the app http_client talks to.
"""

import pytest
from api.depends.auth_deps import require_roles
from factories import UserProfileFactory
from fastapi import APIRouter, Depends
from infrastructure.db.models.users import UserType
from sqlalchemy import event

ADMIN_ROUTE = "/test/admin_only/"

admin_router = APIRouter()


@admin_router.get(ADMIN_ROUTE, dependencies=[Depends(require_roles(UserType.ADMIN))])
async def admin_only() -> dict[str, str]:
    return {"status": "ok"}


@pytest.fixture(autouse=True)
def with_admin_route(http_app):
    """Added before the first request, which is when the app builds its stack."""
    http_app.include_router(admin_router)


@pytest.mark.usefixtures("admin_profile")
async def test_admin_passes(http_client, auth_headers):
    response = await http_client.get(ADMIN_ROUTE, headers=auth_headers)

    assert response.status_code == 200, response.text


@pytest.mark.usefixtures("admin_profile")
async def test_user_and_type_are_read_in_one_query(
    http_client, auth_headers, db_engine
):
    """The role check adds no query of its own: get_current_user reads the
    profile's type together with the user."""
    statements: list[str] = []

    def record(conn, cursor, statement, parameters, context, executemany):
        statements.append(statement)

    event.listen(db_engine.sync_engine, "before_cursor_execute", record)
    try:
        response = await http_client.get(ADMIN_ROUTE, headers=auth_headers)
    finally:
        event.remove(db_engine.sync_engine, "before_cursor_execute", record)

    assert response.status_code == 200, response.text
    user_queries = [
        statement
        for statement in statements
        if "FROM users" in statement or "FROM user_profiles" in statement
    ]
    assert len(user_queries) == 1, user_queries


@pytest.mark.parametrize("user_type", [UserType.USER, UserType.CUSTOMER])
async def test_other_user_types_are_refused(
    http_client, auth_headers, user_fixture, user_type
):
    UserProfileFactory.create(user=user_fixture, user_type=user_type)

    response = await http_client.get(ADMIN_ROUTE, headers=auth_headers)

    assert response.status_code == 403
    assert (
        response.json()["error_message"]
        == "У вас немає прав для доступу до цього ресурсу"
    )


async def test_user_without_profile_is_refused(http_client, auth_headers):
    response = await http_client.get(ADMIN_ROUTE, headers=auth_headers)

    assert response.status_code == 403


async def test_sign_in_is_still_required(http_client):
    response = await http_client.get(ADMIN_ROUTE)

    assert response.status_code in (401, 403)


async def test_routes_without_roles_still_sign_the_user_in(http_client, auth_headers):
    """Depends(get_current_user) alone must still put the user in the context."""
    response = await http_client.get("/users/user_profile/", headers=auth_headers)

    assert response.status_code == 200, response.text
