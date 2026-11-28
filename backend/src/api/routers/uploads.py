from fastapi import UploadFile
from domain.entities import UploadedFile


async def read_upload(upload: UploadFile | None, max_size: int) -> UploadedFile | None:
    """Turns a form's file part into what the use cases take."""
    # A form whose file input was left empty still sends the part, only
    # without a file name: that means no file, not an invalid one.
    if not upload or not upload.filename:
        return None
    return UploadedFile(
        file_name=upload.filename,
        # One byte past the limit is enough for the use case to reject an
        # oversized file, without reading all of it into memory first.
        content=await upload.read(max_size + 1),
    )
