"""The profile routes over HTTP: the multipart contract the clients rely on.

The handler tests call pydiator directly and never reach the Form() and File()
parameters, which is where these routes differ from the rest of the API.
"""

from core.exception_handles import ErrorInfoContainer
from factories import PNG_BYTES, UserProfileFactory, phone_photo, stored_image

BOUNDARY = "browser-form"


def profile_form(user_id: int, **overrides: str) -> dict[str, str]:
    form = {
        "user_id": str(user_id),
        "first_name": "Іван",
        "last_name": "Петренко",
        "email": "ivan.petrenko@example.com",
    }
    form.update(overrides)
    return form


async def test_creates_profile_from_a_multipart_form(
    http_client, auth_headers, user_fixture
):
    response = await http_client.post(
        "/users/user_profile/",
        data=profile_form(user_fixture.id),
        headers=auth_headers,
    )

    assert response.status_code == 200, response.text
    profile = response.json()["user_profile"]
    assert profile["first_name"] == "Іван"
    assert profile["user_type"] == "user"
    assert profile["photo_url"] is None


async def test_creates_profile_with_a_photo(
    http_client, auth_headers, user_fixture, tmp_path
):
    response = await http_client.post(
        "/users/user_profile/",
        data=profile_form(user_fixture.id),
        files={"photo": ("me.png", PNG_BYTES, "image/png")},
        headers=auth_headers,
    )

    assert response.status_code == 200, response.text
    photo_url = response.json()["user_profile"]["photo_url"]
    assert photo_url.startswith("/files/") and photo_url.endswith(".png")
    [stored] = list((tmp_path / "files").iterdir())
    assert stored_image(stored).format == "PNG"


async def test_empty_file_input_means_no_photo(http_client, auth_headers, user_fixture):
    # What a browser sends for a file input left empty: the part, with an
    # empty file name and no content. Built by hand, because httpx leaves an
    # empty filename out, and the part then arrives as a plain text field.
    parts = [
        f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n'
        f"{value}\r\n"
        for name, value in profile_form(user_fixture.id).items()
    ]
    parts.append(
        f"--{BOUNDARY}\r\n"
        'Content-Disposition: form-data; name="photo"; filename=""\r\n'
        "Content-Type: application/octet-stream\r\n\r\n\r\n"
    )
    parts.append(f"--{BOUNDARY}--\r\n")
    response = await http_client.post(
        "/users/user_profile/",
        content="".join(parts).encode(),
        headers={
            **auth_headers,
            "Content-Type": f"multipart/form-data; boundary={BOUNDARY}",
        },
    )

    assert response.status_code == 200, response.text
    assert response.json()["user_profile"]["photo_url"] is None


async def test_updates_profile_from_a_multipart_form(
    http_client, auth_headers, user_fixture
):
    UserProfileFactory.create(user=user_fixture)

    form = profile_form(user_fixture.id, first_name="Петро")
    del form["user_id"]  # the update takes the user from the token
    response = await http_client.put(
        "/users/user_profile/", data=form, headers=auth_headers
    )

    assert response.status_code == 200, response.text
    assert response.json()["user_profile"]["first_name"] == "Петро"


async def test_update_replaces_the_photo_with_one_stripped_of_its_metadata(
    http_client, auth_headers, user_fixture, tmp_path
):
    files_dir = tmp_path / "files"
    files_dir.mkdir()
    (files_dir / "old.png").write_bytes(PNG_BYTES)
    UserProfileFactory.create(user=user_fixture, photo_url="/files/old.png")

    form = profile_form(user_fixture.id)
    del form["user_id"]  # the update takes the user from the token
    response = await http_client.put(
        "/users/user_profile/",
        data=form,
        files={"photo": ("me.jpg", phone_photo(), "image/jpeg")},
        headers=auth_headers,
    )

    assert response.status_code == 200, response.text
    photo_url = response.json()["user_profile"]["photo_url"]
    assert photo_url.startswith("/files/") and photo_url.endswith(".jpg")
    # The old photo is gone, and what the public storage now serves carries
    # none of the phone's EXIF (its GPS position among it).
    [stored] = list(files_dir.iterdir())
    assert stored.name == photo_url.rsplit("/", 1)[1]
    assert not stored_image(stored).getexif()


async def test_missing_required_field_is_refused_with_a_message(
    http_client, auth_headers, user_fixture
):
    form = profile_form(user_fixture.id)
    del form["last_name"]
    response = await http_client.post(
        "/users/user_profile/", data=form, headers=auth_headers
    )

    assert response.status_code == 422
    body = response.json()
    assert body["error_message"] == ErrorInfoContainer.request_validation_error.message
    assert ["body", "last_name"] in [
        error["loc"] for error in body["validation_errors"]
    ]


async def test_json_body_is_refused(http_client, auth_headers, user_fixture):
    # The route used to take JSON; a client that still sends it gets told so
    # instead of having a profile half-saved.
    response = await http_client.post(
        "/users/user_profile/",
        json=profile_form(user_fixture.id),
        headers=auth_headers,
    )

    assert response.status_code == 422
    assert response.json()["error_message"]
