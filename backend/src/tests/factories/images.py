"""Image files that decode, for the tests of everything that takes uploads.

utils/images.sanitize_image decodes every upload and stores it saved again, so
bytes that only start like an image are refused, and a stored file is not the
uploaded one byte for byte: compare what it decodes to instead.
"""

from io import BytesIO
from pathlib import Path

from PIL import ExifTags, Image

SAMPLE_SIZE = (4, 3)

PHONE_MAKE = "PhoneMaker"
# Kyiv, as the degrees, minutes and seconds EXIF stores.
PHONE_LATITUDE = (50.0, 27.0, 0.0)
# The EXIF orientation of a photo taken with the phone held upright: the
# pixels are stored sideways, and viewers turn them 90° clockwise.
ROTATED_CLOCKWISE = 6


def image_bytes(
    image_format: str = "PNG", size: tuple[int, int] = SAMPLE_SIZE, **save_options
) -> bytes:
    """A plain picture in the given Pillow format ("PNG", "JPEG", "WEBP").

    save_options go to Image.save, such as exif= for a photo's metadata.
    """
    buffer = BytesIO()
    Image.new("RGB", size, "teal").save(buffer, format=image_format, **save_options)
    return buffer.getvalue()


def phone_photo(orientation: int | None = None) -> bytes:
    """A JPEG with what a phone writes into one: its make and GPS position."""
    exif = Image.Exif()
    exif[ExifTags.Base.Make] = PHONE_MAKE
    exif.get_ifd(ExifTags.IFD.GPSInfo)[ExifTags.GPS.GPSLatitude] = PHONE_LATITUDE
    if orientation is not None:
        exif[ExifTags.Base.Orientation] = orientation
    return image_bytes("JPEG", exif=exif)


def stored_image(path: Path) -> Image.Image:
    """The stored file, decoded."""
    with Image.open(path) as image:
        image.load()
        return image


PNG_BYTES = image_bytes("PNG")
JPEG_BYTES = image_bytes("JPEG")
WEBP_BYTES = image_bytes("WEBP")
