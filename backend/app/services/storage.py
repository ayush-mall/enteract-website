import uuid
from pathlib import Path

import cloudinary
import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status

from app.config import Settings

MAX_IMAGE_BYTES = 25 * 1024 * 1024  # 25 MB
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/pjpeg",
    "image/png",
    "image/webp",
    "application/octet-stream",
    "",
}
UPLOADS_BASE_DIR = Path(__file__).resolve().parent.parent.parent / "uploads"
UPLOAD_DIR = UPLOADS_BASE_DIR / "members"


def _detect_image_extension(data: bytes) -> str | None:
    """Validate actual image file signature (magic bytes) rather than trusting filename."""
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


async def save_uploaded_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
    subfolder: str = "members",
) -> str:
    content_type = (file.content_type or "").lower().split(";")[0].strip()
    if content_type and not content_type.startswith("image/") and content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Please upload JPG, PNG, or WebP.",
        )

    contents = await file.read()
    if not contents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(contents) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image exceeds the 25 MB size limit.",
        )

    ext = _detect_image_extension(contents)
    if ext is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image content. File signature does not match JPG, PNG, or WebP.",
        )

    if settings.cloudinary_enabled:
        cloudinary.config(
            cloud_name=settings.cloudinary_cloud_name,
            api_key=settings.cloudinary_api_key,
            api_secret=settings.cloudinary_api_secret,
            secure=True,
        )
        result = cloudinary.uploader.upload(
            contents,
            folder=f"enteract/{subfolder}",
            resource_type="image",
        )
        return str(result["secure_url"])

    target_dir = UPLOADS_BASE_DIR / subfolder
    target_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}.{ext}"
    destination = target_dir / filename
    destination.write_bytes(contents)
    return f"{base_url.rstrip('/')}/uploads/{subfolder}/{filename}"


async def save_member_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
) -> str:
    return await save_uploaded_image(file, settings, base_url, subfolder="members")


async def save_event_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
) -> str:
    return await save_uploaded_image(file, settings, base_url, subfolder="events")


async def save_hall_of_fame_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
) -> str:
    return await save_uploaded_image(
        file, settings, base_url, subfolder="hall-of-fame"
    )


async def save_alumni_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
) -> str:
    return await save_uploaded_image(file, settings, base_url, subfolder="alumni")


async def save_gallery_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
) -> str:
    return await save_uploaded_image(file, settings, base_url, subfolder="gallery")


def delete_local_image_if_exists(image_url: str) -> None:
    """Clean up locally stored upload files when a record is deleted."""
    for subfolder in ("members", "events", "hall-of-fame", "alumni", "gallery"):
        marker = f"/uploads/{subfolder}/"
        if marker in image_url:
            filename = image_url.split(marker, 1)[1].split("?")[0]
            safe_name = Path(filename).name
            target = UPLOADS_BASE_DIR / subfolder / safe_name
            if target.is_file():
                target.unlink(missing_ok=True)
            return
