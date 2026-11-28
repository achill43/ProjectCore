from starlette.responses import Response
from starlette.staticfiles import StaticFiles
from starlette.types import Scope


class NoSniffStaticFiles(StaticFiles):
    """StaticFiles that keeps browsers from guessing a file's content type.

    Uploads are checked against their extension (utils/images.validate_image);
    nosniff makes the browser hold to the same rule and treat a file only as
    the type its extension names.
    """

    async def get_response(self, path: str, scope: Scope) -> Response:
        response = await super().get_response(path, scope)
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response
