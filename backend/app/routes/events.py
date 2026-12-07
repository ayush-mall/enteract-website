import re
from datetime import datetime, timezone
from typing import Optional
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.auth.security import get_current_admin
from app.config import Settings, get_settings
from app.database import get_db
from app.models.event import Event
from app.models.member import AuditLog
from app.schemas.event import EventAdminListResponse, EventOut, EventStatsOut
from app.services.storage import (
    delete_local_image_if_exists,
    get_public_base_url,
    save_event_image,
)

router = APIRouter(tags=["Events"])

VALID_STATUSES = {"upcoming", "completed", "draft"}


def _log_event_audit(
    db: Session,
    admin_username: str,
    action: str,
    target_id: str,
    details: str,
) -> None:
    db.add(
        AuditLog(
            admin_username=admin_username,
            action=action,
            target_type="event",
            target_id=target_id,
            details=details,
        )
    )


def _slugify(title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.strip().lower()).strip("-")
    return base or "enteract-event"


def _unique_slug(db: Session, title: str, exclude_id: str | None = None) -> str:
    base = _slugify(title)
    candidate = base
    suffix = 2
    while True:
        q = db.query(Event.id).filter(Event.slug == candidate)
        if exclude_id:
            q = q.filter(Event.id != exclude_id)
        if q.first() is None:
            return candidate
        candidate = f"{base}-{suffix}"
        suffix += 1


def _validate_optional_url(value: str, field_label: str) -> str:
    clean = value.strip()
    if not clean:
        return ""
    if "://" not in clean:
        clean = f"https://{clean}"
    parsed = urlparse(clean)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{field_label} must be a valid http(s) URL.",
        )
    return clean


def _parse_event_date(raw: str) -> datetime | None:
    clean = raw.strip()
    if not clean:
        return None
    normalized = clean.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(normalized)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid event date format. Expected ISO date/datetime.",
        ) from exc


def _parse_bool(raw: str | bool) -> bool:
    if isinstance(raw, bool):
        return raw
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _compute_event_stats(db: Session) -> EventStatsOut:
    upcoming = (
        db.query(func.count(Event.id)).filter(Event.status == "upcoming").scalar() or 0
    )
    completed = (
        db.query(func.count(Event.id)).filter(Event.status == "completed").scalar() or 0
    )
    draft = (
        db.query(func.count(Event.id)).filter(Event.status == "draft").scalar() or 0
    )
    featured = (
        db.query(func.count(Event.id))
        .filter(Event.is_featured.is_(True), Event.status != "draft")
        .scalar()
        or 0
    )
    return EventStatsOut(
        upcoming=upcoming,
        completed=completed,
        draft=draft,
        featured=featured,
        total=upcoming + completed + draft,
    )


# =========================================================
# PUBLIC EVENT ENDPOINTS
# =========================================================


@router.get("/api/events", response_model=list[EventOut])
def list_public_events(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None, max_length=80),
    featured: Optional[bool] = Query(default=None),
    search: Optional[str] = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
):
    query = db.query(Event).filter(Event.status.in_(["upcoming", "completed"]))

    if status_filter and status_filter.strip():
        clean_status = status_filter.strip().lower()
        if clean_status in {"upcoming", "completed"}:
            query = query.filter(Event.status == clean_status)

    if category and category.strip():
        query = query.filter(Event.category.ilike(category.strip()))

    if featured is True:
        query = query.filter(Event.is_featured.is_(True))

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Event.event_name.ilike(pattern),
                Event.description.ilike(pattern),
                Event.category.ilike(pattern),
                Event.venue.ilike(pattern),
            )
        )

    return query.order_by(
        Event.is_featured.desc(),
        Event.event_date.desc(),
        Event.created_at.desc(),
    ).all()


@router.get("/api/events/featured", response_model=list[EventOut])
def list_featured_events(db: Session = Depends(get_db)):
    return (
        db.query(Event)
        .filter(Event.status.in_(["upcoming", "completed"]), Event.is_featured.is_(True))
        .order_by(Event.event_date.desc(), Event.created_at.desc())
        .all()
    )


@router.get("/api/events/{event_id_or_slug}", response_model=EventOut)
def get_public_event(event_id_or_slug: str, db: Session = Depends(get_db)):
    event = (
        db.query(Event)
        .filter(
            Event.status.in_(["upcoming", "completed"]),
            or_(Event.id == event_id_or_slug, Event.slug == event_id_or_slug),
        )
        .first()
    )
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )
    return event


# =========================================================
# ADMIN PROTECTED EVENT CMS ENDPOINTS
# =========================================================


@router.get("/api/admin/events", response_model=EventAdminListResponse)
def list_admin_events(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None, max_length=80),
    search: Optional[str] = Query(default=None, max_length=120),
    _: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Event)

    if status_filter and status_filter.strip().lower() in VALID_STATUSES:
        query = query.filter(Event.status == status_filter.strip().lower())

    if category and category.strip():
        query = query.filter(Event.category.ilike(category.strip()))

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Event.event_name.ilike(pattern),
                Event.description.ilike(pattern),
                Event.category.ilike(pattern),
                Event.venue.ilike(pattern),
            )
        )

    events = query.order_by(Event.created_at.desc()).all()
    return EventAdminListResponse(events=events, stats=_compute_event_stats(db))


@router.post("/api/admin/events/upload-image")
async def upload_event_poster(
    request: Request,
    image: UploadFile = File(...),
    _: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    image_url = await save_event_image(
        image, settings, get_public_base_url(request), db=db
    )
    db.commit()
    return {"image_url": image_url}


@router.post(
    "/api/admin/events",
    response_model=EventOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_event(
    request: Request,
    event_name: str = Form(..., min_length=1, max_length=180),
    description: str = Form(default=""),
    event_date: str = Form(default=""),
    venue: str = Form(default=""),
    category: str = Form(default="Stage Play"),
    event_status: str = Form(default="upcoming", alias="status"),
    is_featured: str = Form(default="false"),
    event_link: str = Form(default=""),
    registration_link: str = Form(default=""),
    image_url: str = Form(default=""),
    image: Optional[UploadFile] = File(default=None),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    clean_name = event_name.strip()
    clean_category = category.strip() or "Stage Play"
    clean_status = event_status.strip().lower()
    if clean_status not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Status must be upcoming, completed, or draft.",
        )

    parsed_date = _parse_event_date(event_date)
    clean_event_link = _validate_optional_url(event_link, "Event link")
    clean_reg_link = _validate_optional_url(registration_link, "Registration link")

    final_image_url = _validate_optional_url(image_url, "Image URL")
    if image is not None and image.filename:
        final_image_url = await save_event_image(
            image, settings, get_public_base_url(request), db=db
        )

    event = Event(
        event_name=clean_name,
        slug=_unique_slug(db, clean_name),
        description=description.strip(),
        image_url=final_image_url,
        event_link=clean_event_link,
        registration_link=clean_reg_link,
        venue=venue.strip(),
        event_date=parsed_date,
        category=clean_category,
        status=clean_status,
        is_featured=_parse_bool(is_featured),
    )
    db.add(event)
    db.flush()
    _log_event_audit(
        db,
        admin_username=admin_username,
        action="CREATE_EVENT",
        target_id=event.id,
        details=f"Created event '{event.event_name}' ({event.category}, status={event.status})",
    )
    db.commit()
    db.refresh(event)
    return event


@router.put("/api/admin/events/{event_id}", response_model=EventOut)
async def update_event(
    event_id: str,
    request: Request,
    event_name: Optional[str] = Form(default=None),
    description: Optional[str] = Form(default=None),
    event_date: Optional[str] = Form(default=None),
    venue: Optional[str] = Form(default=None),
    category: Optional[str] = Form(default=None),
    event_status: Optional[str] = Form(default=None, alias="status"),
    is_featured: Optional[str] = Form(default=None),
    event_link: Optional[str] = Form(default=None),
    registration_link: Optional[str] = Form(default=None),
    image_url: Optional[str] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )

    if event_name is not None:
        clean_name = event_name.strip()
        if not clean_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Event name cannot be empty.",
            )
        if clean_name != event.event_name:
            event.event_name = clean_name
            event.slug = _unique_slug(db, clean_name, exclude_id=event.id)

    if description is not None:
        event.description = description.strip()

    if event_date is not None:
        event.event_date = _parse_event_date(event_date)

    if venue is not None:
        event.venue = venue.strip()

    if category is not None:
        clean_cat = category.strip()
        if clean_cat:
            event.category = clean_cat

    if event_status is not None:
        clean_status = event_status.strip().lower()
        if clean_status not in VALID_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Status must be upcoming, completed, or draft.",
            )
        event.status = clean_status

    if is_featured is not None:
        event.is_featured = _parse_bool(is_featured)

    if event_link is not None:
        event.event_link = _validate_optional_url(event_link, "Event link")

    if registration_link is not None:
        event.registration_link = _validate_optional_url(
            registration_link, "Registration link"
        )

    if image is not None and image.filename:
        old_url = event.image_url
        event.image_url = await save_event_image(
            image, settings, get_public_base_url(request), db=db
        )
        delete_local_image_if_exists(old_url, db=db)
    elif image_url is not None and image_url.strip() != event.image_url:
        event.image_url = _validate_optional_url(image_url, "Image URL")

    _log_event_audit(
        db,
        admin_username=admin_username,
        action="UPDATE_EVENT",
        target_id=event.id,
        details=f"Updated event '{event.event_name}' (status={event.status}, featured={event.is_featured})",
    )
    db.commit()
    db.refresh(event)
    return event


@router.delete("/api/admin/events/{event_id}")
def delete_event(
    event_id: str,
    admin_username: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )

    title = event.event_name
    poster_url = event.image_url
    db.delete(event)
    _log_event_audit(
        db,
        admin_username=admin_username,
        action="DELETE_EVENT",
        target_id=event_id,
        details=f"Deleted event '{title}'",
    )
    db.commit()
    delete_local_image_if_exists(poster_url, db=db)
    return {"deleted": True, "id": event_id}
