import io
import uuid
from pathlib import Path

import cloudinary
import cloudinary.uploader
from fastapi import HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.config import Settings
from app.database import SessionLocal
from app.models.media import StoredMedia

MAX_IMAGE_BYTES = 25 * 1024 * 1024  # 25 MB
MAX_DIMENSION_PX = 1600
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/pjpeg",
    "image/png",
    "image/webp",
    "application/octet-stream",
    "",
}
EXT_TO_MIME = {
    "jpg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
}
UPLOADS_BASE_DIR = Path(__file__).resolve().parent.parent.parent / "uploads"
UPLOAD_DIR = UPLOADS_BASE_DIR / "members"


def get_public_base_url(request: Request) -> str:
    """Resolve public base URL respecting HTTPS reverse-proxy headers (e.g. Render)."""
    base = str(request.base_url).rstrip("/")
    forwarded_proto = (
        (request.headers.get("x-forwarded-proto") or "")
        .split(",")[0]
        .strip()
        .lower()
    )
    if (
        forwarded_proto == "https" or ".onrender.com" in base.lower()
    ) and base.startswith("http://"):
        base = "https://" + base[len("http://") :]
    return base


def _detect_image_extension(data: bytes) -> str | None:
    """Validate actual image file signature (magic bytes) rather than trusting filename."""
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def _optimize_image_bytes(contents: bytes, ext: str) -> tuple[bytes, str]:
    """Auto-orient phone EXIF and compress large images so Postgres and mobile stay fast."""
    try:
        from PIL import Image, ImageOps
    except ImportError:
        return contents, ext

    try:
        with Image.open(io.BytesIO(contents)) as raw_img:
            img = ImageOps.exif_transpose(raw_img)
            w, h = img.size
            needs_resize = max(w, h) > MAX_DIMENSION_PX
            needs_reencode = needs_resize or len(contents) > 380 * 1024

            if not needs_reencode:
                return contents, ext

            if needs_resize:
                img.thumbnail((MAX_DIMENSION_PX, MAX_DIMENSION_PX), Image.Resampling.LANCZOS)

            buf = io.BytesIO()
            has_alpha = img.mode in {"RGBA", "LA"} or (
                img.mode == "P" and "transparency" in img.info
            )
            if has_alpha:
                if img.mode != "RGBA":
                    img = img.convert("RGBA")
                img.save(buf, format="WEBP", quality=84, method=4)
                return buf.getvalue(), "webp"

            if img.mode != "RGB":
                img = img.convert("RGB")
            img.save(buf, format="JPEG", quality=84, optimize=True, progressive=True)
            return buf.getvalue(), "jpg"
    except Exception:
        return contents, ext


async def save_uploaded_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
    subfolder: str = "members",
    db: Session | None = None,
) -> str:
    content_type = (file.content_type or "").lower().split(";")[0].strip()
    if (
        content_type
        and not content_type.startswith("image/")
        and content_type not in ALLOWED_MIME_TYPES
    ):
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

    optimized_bytes, final_ext = _optimize_image_bytes(contents, ext)

    if settings.cloudinary_enabled:
        cloudinary.config(
            cloud_name=settings.cloudinary_cloud_name,
            api_key=settings.cloudinary_api_key,
            api_secret=settings.cloudinary_api_secret,
            secure=True,
        )
        result = cloudinary.uploader.upload(
            optimized_bytes,
            folder=f"enteract/{subfolder}",
            resource_type="image",
        )
        return str(result["secure_url"])

    media_id = str(uuid.uuid4())
    mime_type = EXT_TO_MIME.get(final_ext, "image/jpeg")
    media_record = StoredMedia(
        id=media_id,
        folder=subfolder,
        filename=f"{media_id}.{final_ext}",
        mime_type=mime_type,
        size_bytes=len(optimized_bytes),
        data=optimized_bytes,
    )

    if db is not None:
        db.add(media_record)
        db.flush()
    else:
        own_db = SessionLocal()
        try:
            own_db.add(media_record)
            own_db.commit()
        finally:
            own_db.close()

    clean_base = base_url.rstrip("/")
    if ".onrender.com" in clean_base.lower() and clean_base.startswith("http://"):
        clean_base = "https://" + clean_base[len("http://") :]
    return f"{clean_base}/api/media/{media_id}"


async def save_member_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
    db: Session | None = None,
) -> str:
    return await save_uploaded_image(
        file, settings, base_url, subfolder="members", db=db
    )


async def save_event_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
    db: Session | None = None,
) -> str:
    return await save_uploaded_image(
        file, settings, base_url, subfolder="events", db=db
    )


async def save_hall_of_fame_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
    db: Session | None = None,
) -> str:
    return await save_uploaded_image(
        file, settings, base_url, subfolder="hall-of-fame", db=db
    )


async def save_alumni_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
    db: Session | None = None,
) -> str:
    return await save_uploaded_image(
        file, settings, base_url, subfolder="alumni", db=db
    )


async def save_gallery_image(
    file: UploadFile,
    settings: Settings,
    base_url: str,
    db: Session | None = None,
) -> str:
    return await save_uploaded_image(
        file, settings, base_url, subfolder="gallery", db=db
    )


def delete_local_image_if_exists(
    image_url: str,
    db: Session | None = None,
) -> None:
    """Clean up persisted DB media rows and any legacy local upload files."""
    if not image_url:
        return

    media_marker = "/api/media/"
    if media_marker in image_url:
        media_id = image_url.split(media_marker, 1)[1].split("?")[0].split(".")[0].strip()
        if media_id:
            if db is not None:
                db.query(StoredMedia).filter(StoredMedia.id == media_id).delete()
                db.commit()
            else:
                own_db = SessionLocal()
                try:
                    own_db.query(StoredMedia).filter(
                        StoredMedia.id == media_id
                    ).delete()
                    own_db.commit()
                finally:
                    own_db.close()
        return

    for subfolder in ("members", "events", "hall-of-fame", "alumni", "gallery"):
        marker = f"/uploads/{subfolder}/"
        if marker in image_url:
            filename = image_url.split(marker, 1)[1].split("?")[0]
            safe_name = Path(filename).name
            target = UPLOADS_BASE_DIR / subfolder / safe_name
            if target.is_file():
                target.unlink(missing_ok=True)
            return
