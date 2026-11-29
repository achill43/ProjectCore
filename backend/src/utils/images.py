import asyncio
from io import BytesIO
from pathlib import Path

from core.exceptions import ValidationError
from PIL import Image, ImageOps
from application.dto import UploadedFile

# The stored file keeps its extension and is served with the content type that
# extension implies, so anything else (.html, .svg) would be served from the
# API's origin as a page that can run script.
IMAGE_FORMAT_BY_EXTENSION = {
    ".png": "png",
    ".jpg": "jpeg",
    ".jpeg": "jpeg",
    ".webp": "webp",
}

# Profile photos are shown small, so 5 MB is plenty.
MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB

# A small file can still declare a huge picture (a decompression bomb), and
# decoding takes about 4 bytes per pixel, so the size it declares is checked
# before anything is decoded. 40 MP covers any phone photo small enough to
# pass MAX_IMAGE_SIZE.
MAX_IMAGE_PIXELS = 40_000_000
PIXELS_PER_MEGAPIXEL = 1_000_000

# For the lossy formats (PNG ignores it): high enough that a photo saved again
# looks the same, without growing much past the original.
REENCODE_QUALITY = 90

# What a stored image keeps of the upload's metadata: the colour profile and
# PNG transparency, which only change how its pixels look. The rest, such as
# EXIF (a phone's GPS position, camera and time), XMP and comments, is dropped.
KEPT_METADATA = ("icc_profile", "transparency")


def detect_image_format(content: bytes) -> str | None:
    """Names the format from the file's leading bytes, whatever it is called."""
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if content.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "webp"
    return None


def validate_image(image: UploadedFile, max_size: int = MAX_IMAGE_SIZE) -> str:
    """Checks the upload's name, size and leading bytes; returns its format.

    Only what can be told without decoding it: sanitize_image, which the use
    cases call, also decodes it.
    """
    expected_format = IMAGE_FORMAT_BY_EXTENSION.get(
        Path(image.file_name).suffix.lower()
    )
    if expected_format is None:
        raise ValidationError("Зображення має бути у форматі PNG, JPG або WEBP!")
    if not image.content:
        raise ValidationError("Файл зображення порожній!")
    if len(image.content) > max_size:
        raise ValidationError(
            f"Зображення не може бути більшим за {max_size // (1024 * 1024)} МБ!"
        )
    # The extension alone proves nothing: a page renamed to .png would be
    # stored and served as one.
    if detect_image_format(image.content) != expected_format:
        raise ValidationError("Вміст файлу не відповідає його розширенню!")
    return expected_format


async def sanitize_image(
    image: UploadedFile, max_size: int = MAX_IMAGE_SIZE
) -> UploadedFile:
    """Checks an upload and returns the copy of it to store.

    The copy is the same picture, decoded and saved again, so none of the
    upload's own bytes are stored: a photo leaves its EXIF behind, a file that
    only starts like an image is refused, and so is one that declares more
    pixels than MAX_IMAGE_PIXELS. An animated image keeps its first frame.
    """
    image_format = validate_image(image, max_size)
    # Decoding and encoding a large photo take a while; in a thread, the
    # event loop goes on serving other requests meanwhile.
    content = await asyncio.to_thread(_reencode, image.content, image_format)
    return UploadedFile(file_name=image.file_name, content=content)


def _reencode(content: bytes, image_format: str) -> bytes:
    pillow_format = image_format.upper()
    too_large = ValidationError(
        "Роздільна здатність зображення не може перевищувати "
        f"{MAX_IMAGE_PIXELS // PIXELS_PER_MEGAPIXEL} Мп!"
    )
    # Pillow reports a malformed file through many exception types (OSError,
    # SyntaxError, struct.error, EOFError...); to the client they all mean the
    # same thing.
    unreadable = ValidationError("Не вдалося прочитати зображення: файл пошкоджений!")

    try:
        # Only the decoder for the format already checked, so Pillow never
        # tries its others on what the client sent.
        image = Image.open(BytesIO(content), formats=[pillow_format])
    except Image.DecompressionBombError:
        # Pillow's own limit, far above ours, refused it while opening.
        raise too_large
    except Exception:
        raise unreadable

    with image:
        # Opening reads only the header, so nothing is decoded yet.
        if image.width * image.height > MAX_IMAGE_PIXELS:
            raise too_large
        try:
            # Decodes it, and turns a phone photo upright: browsers rotate it
            # by its EXIF orientation, which goes with the rest of the EXIF.
            upright = ImageOps.exif_transpose(image)
        except Exception:
            raise unreadable

    # Pillow falls back to an image's own metadata for some fields it saves
    # (a JPEG comment, a PNG colour profile), so the rest is removed here
    # rather than only left out of save().
    upright.info = {
        key: upright.info[key] for key in KEPT_METADATA if key in upright.info
    }
    output = BytesIO()
    upright.save(
        output,
        format=pillow_format,
        quality=REENCODE_QUALITY,
        icc_profile=upright.info.get("icc_profile"),
    )
    return output.getvalue()
