import pytest
from application.dto import UploadedFile
from core.exceptions import ValidationError
from utils.images import MAX_IMAGE_SIZE, validate_image

PNG_BYTES = b"\x89PNG\r\n\x1a\nfake-image-data"
JPEG_BYTES = b"\xff\xd8\xff\xe0fake-image-data"
WEBP_BYTES = b"RIFF\x00\x00\x00\x00WEBPVP8 fake-image-data"


@pytest.mark.parametrize(
    "file_name, content",
    [
        ("photo.png", PNG_BYTES),
        ("photo.jpg", JPEG_BYTES),
        ("photo.jpeg", JPEG_BYTES),
        ("photo.webp", WEBP_BYTES),
        ("PHOTO.PNG", PNG_BYTES),
    ],
)
def test_accepts_an_image_whose_content_matches_its_extension(file_name, content):
    validate_image(UploadedFile(file_name=file_name, content=content))


@pytest.mark.parametrize(
    "file_name, content",
    [
        ("page.png", b"<script>alert(1)</script>"),
        ("photo.jpg", PNG_BYTES),
        ("photo.png", WEBP_BYTES),
        ("sound.webp", b"RIFF\x00\x00\x00\x00WAVEfmt "),
    ],
    ids=["page-named-png", "png-named-jpg", "webp-named-png", "riff-but-not-webp"],
)
def test_rejects_content_that_is_not_the_named_format(file_name, content):
    with pytest.raises(ValidationError) as error:
        validate_image(UploadedFile(file_name=file_name, content=content))
    assert (
        error.value.error_info.message == "Вміст файлу не відповідає його розширенню!"
    )


def test_each_caller_can_set_its_own_size_limit():
    image = UploadedFile(
        file_name="photo.png", content=PNG_BYTES + b"0" * MAX_IMAGE_SIZE
    )
    with pytest.raises(ValidationError) as error:
        validate_image(image)
    assert error.value.error_info.message == "Зображення не може бути більшим за 5 МБ!"

    validate_image(image, max_size=2 * MAX_IMAGE_SIZE)
