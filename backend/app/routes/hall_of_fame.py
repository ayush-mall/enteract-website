from typing import Optional
from urllib.parse import urlparse

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.auth.security import get_current_admin
from app.config import Settings, get_settings
from app.database import get_db
from app.models.hall_of_fame import HallOfFameEntry
from app.models.member import AuditLog
from app.schemas.hall_of_fame import HallOfFameEntryOut
from app.services.storage import (
    delete_local_image_if_exists,
    get_public_base_url,
    save_hall_of_fame_image,
)

router = APIRouter(tags=["Hall of Fame"])


def _validate_image_url(value: str) -> str:
    clean = value.strip()
    if not clean:
        return ""
    if "://" not in clean:
        clean = f"https://{clean}"
    parsed = urlparse(clean)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image URL must be a valid http(s) URL.",
        )
    return clean


def _log_change(
    db: Session,
    admin_username: str,
    action: str,
    entry: HallOfFameEntry,
) -> None:
    db.add(
        AuditLog(
            admin_username=admin_username,
            action=action,
            target_type="hall_of_fame",
            target_id=entry.id,
            details=f"{action.replace('_', ' ').title()} '{entry.title}' ({entry.year}, {entry.place})",
        )
    )


@router.get("/api/hall-of-fame", response_model=list[HallOfFameEntryOut])
def list_public_hall_of_fame(db: Session = Depends(get_db)):
    return db.query(HallOfFameEntry).order_by(
        HallOfFameEntry.year.desc(), HallOfFameEntry.created_at.desc()
    ).all()


@router.get(
    "/api/admin/hall-of-fame", response_model=list[HallOfFameEntryOut]
)
def list_admin_hall_of_fame(
    _: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return db.query(HallOfFameEntry).order_by(
        HallOfFameEntry.year.desc(), HallOfFameEntry.created_at.desc()
    ).all()


@router.post(
    "/api/admin/hall-of-fame",
    response_model=HallOfFameEntryOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_hall_of_fame_entry(
    request: Request,
    title: str = Form(..., min_length=1, max_length=180),
    year: str = Form(..., min_length=1, max_length=32),
    place: str = Form(..., min_length=1, max_length=180),
    position: str = Form(..., min_length=1, max_length=120),
    description: str = Form(default=""),
    image_url: str = Form(default=""),
    image: Optional[UploadFile] = File(default=None),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    clean_title = title.strip()
    clean_year = year.strip()
    clean_place = place.strip()
    clean_position = position.strip()
    if not all((clean_title, clean_year, clean_place, clean_position)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Title, year, place, and position are required.",
        )

    final_image_url = _validate_image_url(image_url)
    if image is not None and image.filename:
        final_image_url = await save_hall_of_fame_image(
            image, settings, get_public_base_url(request), db=db
        )

    entry = HallOfFameEntry(
        title=clean_title,
        year=clean_year,
        place=clean_place,
        position=clean_position,
        description=description.strip(),
        image_url=final_image_url,
    )
    db.add(entry)
    db.flush()
    _log_change(db, admin_username, "CREATE_HALL_OF_FAME", entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.put(
    "/api/admin/hall-of-fame/{entry_id}",
    response_model=HallOfFameEntryOut,
)
async def update_hall_of_fame_entry(
    entry_id: str,
    request: Request,
    title: Optional[str] = Form(default=None, max_length=180),
    year: Optional[str] = Form(default=None, max_length=32),
    place: Optional[str] = Form(default=None, max_length=180),
    position: Optional[str] = Form(default=None, max_length=120),
    description: Optional[str] = Form(default=None),
    image_url: Optional[str] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    entry = db.query(HallOfFameEntry).filter(
        HallOfFameEntry.id == entry_id
    ).first()
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Hall of Fame entry not found.",
        )

    for field, value in (
        ("title", title),
        ("year", year),
        ("place", place),
        ("position", position),
    ):
        if value is not None:
            clean_value = value.strip()
            if not clean_value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"{field.title()} cannot be empty.",
                )
            setattr(entry, field, clean_value)

    if description is not None:
        entry.description = description.strip()

    old_image_url = entry.image_url
    if image is not None and image.filename:
        entry.image_url = await save_hall_of_fame_image(
            image, settings, get_public_base_url(request), db=db
        )
    elif image_url is not None and image_url.strip() != entry.image_url:
        entry.image_url = _validate_image_url(image_url)

    _log_change(db, admin_username, "UPDATE_HALL_OF_FAME", entry)
    db.commit()
    db.refresh(entry)
    if entry.image_url != old_image_url:
        delete_local_image_if_exists(old_image_url, db=db)
    return entry


@router.delete("/api/admin/hall-of-fame/{entry_id}")
def delete_hall_of_fame_entry(
    entry_id: str,
    admin_username: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    entry = db.query(HallOfFameEntry).filter(
        HallOfFameEntry.id == entry_id
    ).first()
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Hall of Fame entry not found.",
        )
    image_url = entry.image_url
    _log_change(db, admin_username, "DELETE_HALL_OF_FAME", entry)
    db.delete(entry)
    db.commit()
    delete_local_image_if_exists(image_url, db=db)
    return {"deleted": True, "id": entry_id}
