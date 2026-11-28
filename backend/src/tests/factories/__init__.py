"""factory_boy factories for every model the tests create.

Each factory saves and commits its object, along with whatever it depends on:
UserProfileFactory() alone creates the user and the profile. Pass the objects a
test cares about; the factory fills in the rest.

The session is bound to the test database by the db_session fixture, so any
test or fixture that uses a factory has to depend on db_session (test_app
does). See base.py for why the factories have a session of their own.

images.py is no model's factory: it builds the image files uploads carry.
"""

from .base import FactorySession, reset_sequences
from .images import (
    JPEG_BYTES,
    PNG_BYTES,
    ROTATED_CLOCKWISE,
    SAMPLE_SIZE,
    WEBP_BYTES,
    image_bytes,
    phone_photo,
    stored_image,
)
from .users import USER_PASSWORD, UserFactory, UserProfileFactory

__all__ = [
    "JPEG_BYTES",
    "PNG_BYTES",
    "ROTATED_CLOCKWISE",
    "SAMPLE_SIZE",
    "USER_PASSWORD",
    "WEBP_BYTES",
    "FactorySession",
    "UserFactory",
    "UserProfileFactory",
    "image_bytes",
    "phone_photo",
    "reset_sequences",
    "stored_image",
]
