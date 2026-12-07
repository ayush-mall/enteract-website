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
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload

from app.auth.security import get_current_admin
from app.config import Settings, get_settings
from app.database import get_db
from app.models.alumni import Alumni, AlumniSection
from app.models.member import AuditLog
from app.schemas.alumni import AlumniOut, AlumniSectionOut
from app.services.storage import (
    delete_local_image_if_exists,
    get_public_base_url,
    save_alumni_image,
)

router = APIRouter(tags=["Alumni"])


def _normalize_linkedin_url(value: str) -> str:
    clean = value.strip()
    if not clean:
        return ""
    if "://" not in clean:
        clean = f"https://{clean}"
    parsed = urlparse(clean)
    if (
        parsed.scheme not in {"http", "https"}
        or parsed.hostname is None
        or parsed.hostname.lower() not in {"linkedin.com", "www.linkedin.com"}
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="LinkedIn URL must be a valid linkedin.com URL.",
        )
    return clean


def _log_alumni_change(
    db: Session,
    admin_username: str,
    action: str,
    alumni_id: str,
    details: str,
) -> None:
    db.add(
        AuditLog(
            admin_username=admin_username,
            action=action,
            target_type="alumni",
            target_id=alumni_id,
            details=details,
        )
    )


def _get_section(db: Session, section_id: str) -> AlumniSection:
    section = db.query(AlumniSection).filter(AlumniSection.id == section_id).first()
    if section is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alumni section not found.",
        )
    return section


@router.get("/api/alumni", response_model=list[AlumniSectionOut])
def list_public_alumni(db: Session = Depends(get_db)):
    return (
        db.query(AlumniSection)
        .options(selectinload(AlumniSection.alumni))
        .order_by(AlumniSection.sort_order, AlumniSection.name)
        .all()
    )


@router.get("/api/admin/alumni", response_model=list[AlumniSectionOut])
def list_admin_alumni(
    _: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return (
        db.query(AlumniSection)
        .options(selectinload(AlumniSection.alumni))
        .order_by(AlumniSection.sort_order, AlumniSection.name)
        .all()
    )


@router.post(
    "/api/admin/alumni/sections",
    response_model=AlumniSectionOut,
    status_code=status.HTTP_201_CREATED,
)
def create_alumni_section(
    name: str = Form(..., min_length=1, max_length=120),
    admin_username: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    clean_name = name.strip()
    if not clean_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Section name cannot be empty.",
        )
    if db.query(AlumniSection.id).filter(
        func.lower(AlumniSection.name) == clean_name.lower()
    ).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An alumni section with this name already exists.",
        )

    order = (
        db.query(func.max(AlumniSection.sort_order)).scalar() or 0
    ) + 1
    section = AlumniSection(name=clean_name, sort_order=order)
    db.add(section)
    db.flush()
    db.add(
        AuditLog(
            admin_username=admin_username,
            action="CREATE_ALUMNI_SECTION",
            target_type="alumni_section",
            target_id=section.id,
            details=f"Created alumni section '{section.name}'",
        )
    )
    db.commit()
    return (
        db.query(AlumniSection)
        .options(selectinload(AlumniSection.alumni))
        .filter(AlumniSection.id == section.id)
        .one()
    )


@router.post(
    "/api/admin/alumni",
    response_model=AlumniOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_alumnus(
    request: Request,
    section_id: str = Form(..., min_length=1),
    name: str = Form(..., min_length=1, max_length=120),
    batch: str = Form(default="", max_length=32),
    linkedin_url: str = Form(default="", max_length=500),
    description: str = Form(default=""),
    image: Optional[UploadFile] = File(default=None),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    section = _get_section(db, section_id)
    clean_name = name.strip()
    if not clean_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Alumni name is required.",
        )

    image_url = ""
    if image is not None and image.filename:
        image_url = await save_alumni_image(
            image, settings, get_public_base_url(request), db=db
        )

    alumnus = Alumni(
        section_id=section.id,
        name=clean_name,
        batch=batch.strip(),
        linkedin_url=_normalize_linkedin_url(linkedin_url),
        image_url=image_url,
        description=description.strip(),
    )
    db.add(alumnus)
    db.flush()
    _log_alumni_change(
        db,
        admin_username,
        "CREATE_ALUMNUS",
        alumnus.id,
        f"Added {alumnus.name} ({alumnus.batch}) to '{section.name}'",
    )
    db.commit()
    db.refresh(alumnus)
    return alumnus


@router.put("/api/admin/alumni/{alumni_id}", response_model=AlumniOut)
async def update_alumnus(
    alumni_id: str,
    request: Request,
    section_id: Optional[str] = Form(default=None),
    name: Optional[str] = Form(default=None, max_length=120),
    batch: Optional[str] = Form(default=None, max_length=32),
    linkedin_url: Optional[str] = Form(default=None, max_length=500),
    description: Optional[str] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    alumnus = db.query(Alumni).filter(Alumni.id == alumni_id).first()
    if alumnus is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alumni record not found.",
        )
    if section_id is not None:
        _get_section(db, section_id)
        alumnus.section_id = section_id
    if name is not None:
        if not name.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Alumni name cannot be empty.",
            )
        alumnus.name = name.strip()
    if batch is not None:
        alumnus.batch = batch.strip()
    if linkedin_url is not None:
        alumnus.linkedin_url = _normalize_linkedin_url(linkedin_url)
    if description is not None:
        alumnus.description = description.strip()

    old_image_url = alumnus.image_url
    if image is not None and image.filename:
        alumnus.image_url = await save_alumni_image(
            image, settings, get_public_base_url(request), db=db
        )
    _log_alumni_change(
        db,
        admin_username,
        "UPDATE_ALUMNUS",
        alumnus.id,
        f"Updated alumni record for {alumnus.name}",
    )
    db.commit()
    db.refresh(alumnus)
    if alumnus.image_url != old_image_url:
        delete_local_image_if_exists(old_image_url, db=db)
    return alumnus


@router.delete("/api/admin/alumni/{alumni_id}")
def delete_alumnus(
    alumni_id: str,
    admin_username: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    alumnus = db.query(Alumni).filter(Alumni.id == alumni_id).first()
    if alumnus is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alumni record not found.",
        )
    image_url = alumnus.image_url
    _log_alumni_change(
        db,
        admin_username,
        "DELETE_ALUMNUS",
        alumnus.id,
        f"Deleted alumni record for {alumnus.name}",
    )
    db.delete(alumnus)
    db.commit()
    delete_local_image_if_exists(image_url, db=db)
    return {"deleted": True, "id": alumni_id}
