import struct
import zlib
from io import BytesIO

import pytest
from core.exceptions import ValidationError
from factories import (
    JPEG_BYTES,
    PNG_BYTES,
    ROTATED_CLOCKWISE,
    SAMPLE_SIZE,
    WEBP_BYTES,
    image_bytes,
    phone_photo,
)
from PIL import ExifTags, Image, ImageCms, PngImagePlugin
from domain.entities import UploadedFile
from utils.images import MAX_IMAGE_PIXELS, sanitize_image

TOO_MANY_PIXELS_MESSAGE = "Роздільна здатність зображення не може перевищувати 40 Мп!"
UNREADABLE_MESSAGE = "Не вдалося прочитати зображення: файл пошкоджений!"
SECRET = b"secret-note"


def png_header(width: int, height: int) -> bytes:
    """Only the start of a PNG: it declares its size but holds no pixels.

    What a decompression bomb amounts to before decoding. Anything that tried
    to decode it would find no data and call the file broken, so a refusal
    for its size shows the size was checked first.
    """
    header = b"IHDR" + struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + struct.pack(">I", len(header) - 4)
        + header
        + struct.pack(">I", zlib.crc32(header))
        # Pillow stops reading at the first IDAT chunk's header.
        + struct.pack(">I", 0)
        + b"IDAT"
    )


def decoded(image: UploadedFile) -> Image.Image:
    return Image.open(BytesIO(image.content))


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "file_name, content, pillow_format",
    [
        ("logo.png", PNG_BYTES, "PNG"),
        ("photo.jpg", JPEG_BYTES, "JPEG"),
        ("photo.webp", WEBP_BYTES, "WEBP"),
    ],
)
async def test_returns_the_same_picture_in_the_same_format(
    file_name, content, pillow_format
):
    image = await sanitize_image(UploadedFile(file_name=file_name, content=content))

    assert image.file_name == file_name
    stored = decoded(image)
    assert stored.format == pillow_format
    assert stored.size == SAMPLE_SIZE


@pytest.mark.asyncio
async def test_drops_what_a_phone_writes_into_a_photo():
    upload = phone_photo()
    exif = Image.open(BytesIO(upload)).getexif()
    assert exif[ExifTags.Base.Make] and exif.get_ifd(ExifTags.IFD.GPSInfo)

    image = await sanitize_image(UploadedFile(file_name="photo.jpg", content=upload))

    assert not decoded(image).getexif()
    assert b"PhoneMaker" not in image.content


def png_text(text: str) -> PngImagePlugin.PngInfo:
    info = PngImagePlugin.PngInfo()
    info.add_text("Comment", text)
    return info


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "file_name, pillow_format, save_options",
    [
        ("photo.jpg", "JPEG", {"xmp": SECRET, "comment": SECRET}),
        ("photo.webp", "WEBP", {"xmp": SECRET}),
        ("logo.png", "PNG", {"pnginfo": png_text(SECRET.decode())}),
    ],
    ids=["jpeg-xmp-and-comment", "webp-xmp", "png-text"],
)
async def test_drops_xmp_comments_and_text(file_name, pillow_format, save_options):
    upload = image_bytes(pillow_format, **save_options)
    assert SECRET in upload

    image = await sanitize_image(UploadedFile(file_name=file_name, content=upload))

    assert SECRET not in image.content


@pytest.mark.asyncio
async def test_turns_a_sideways_photo_upright():
    """The orientation goes with the rest of the EXIF, so the pixels have to
    be turned instead, or browsers would show the photo lying on its side."""
    image = await sanitize_image(
        UploadedFile(
            file_name="photo.jpg", content=phone_photo(orientation=ROTATED_CLOCKWISE)
        )
    )

    width, height = SAMPLE_SIZE
    assert decoded(image).size == (height, width)


@pytest.mark.asyncio
async def test_keeps_the_colour_profile():
    profile = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    upload = image_bytes("JPEG", icc_profile=profile)

    image = await sanitize_image(UploadedFile(file_name="photo.jpg", content=upload))

    assert decoded(image).info.get("icc_profile") == profile


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "file_name, content",
    [
        ("broken.png", b"\x89PNG\r\n\x1a\nnot-a-png"),
        ("broken.jpg", b"\xff\xd8\xff\xe0not-a-jpeg"),
        ("truncated.jpg", JPEG_BYTES[: len(JPEG_BYTES) // 2]),
    ],
    ids=["png-header-only", "jpeg-header-only", "truncated"],
)
async def test_refuses_a_file_that_does_not_decode(file_name, content):
    with pytest.raises(ValidationError) as error:
        await sanitize_image(UploadedFile(file_name=file_name, content=content))
    assert error.value.error_info.message == UNREADABLE_MESSAGE


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "width, height",
    [
        # Just past our limit, which Pillow alone would still decode.
        (MAX_IMAGE_PIXELS // 1000 + 1, 1000),
        # Past Pillow's own limit too.
        (100_000, 100_000),
    ],
    ids=["past-our-limit", "past-pillows-limit"],
)
async def test_refuses_too_many_pixels_before_decoding_them(width, height):
    with pytest.raises(ValidationError) as error:
        await sanitize_image(
            UploadedFile(file_name="bomb.png", content=png_header(width, height))
        )
    assert error.value.error_info.message == TOO_MANY_PIXELS_MESSAGE


@pytest.mark.asyncio
async def test_still_runs_the_checks_that_need_no_decoding():
    with pytest.raises(ValidationError) as error:
        await sanitize_image(UploadedFile(file_name="photo.jpg", content=PNG_BYTES))
    assert (
        error.value.error_info.message == "Вміст файлу не відповідає його розширенню!"
    )
