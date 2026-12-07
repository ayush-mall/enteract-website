import json
from typing import Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Request,
    UploadFile,
    status,
)
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, selectinload

from app.auth.security import get_current_admin
from app.config import Settings, get_settings
from app.database import get_db
from app.models.gallery import GalleryItem, GalleryPhoto
from app.models.member import AuditLog
from app.schemas.gallery import GalleryItemOut
from app.services.storage import (
    delete_local_image_if_exists,
    get_public_base_url,
    save_gallery_image,
)

router = APIRouter(tags=["Gallery"])

VALID_FRAME_STYLES = {
    "none",
    "baroque-gold",
    "velvet-burgundy",
    "midnight-botanical",
    "vintage-polaroid",
    "noir-gallery",
    "arch-proscenium",
}

VALID_COLLAGE_LAYOUTS = {
    "none",
    "single-spotlight",
    "masonry-duo",
    "polaroid-scatter",
    "filmstrip-story",
    "grand-triptych",
    "mosaic-grid",
}


def _normalize_frame_style(value: str) -> str:
    clean = value.strip().lower()
    if not clean:
        return "none"
    if clean not in VALID_FRAME_STYLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported frame style '{value}'.",
        )
    return clean


def _normalize_collage_layout(value: str) -> str:
    clean = value.strip().lower()
    if not clean:
        return "none"
    if clean not in VALID_COLLAGE_LAYOUTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported collage layout '{value}'.",
        )
    return clean


def _parse_json_string_list(raw: str, field_name: str) -> list[str]:
    if not raw.strip():
        return []
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid JSON payload for {field_name}.",
        ) from exc
    if not isinstance(parsed, list):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{field_name} must be a JSON array.",
        )
    return [str(entry).strip() for entry in parsed]


def _log_gallery_change(
    db: Session,
    admin_username: str,
    action: str,
    item: GalleryItem,
) -> None:
    db.add(
        AuditLog(
            admin_username=admin_username,
            action=action,
            target_type="gallery",
            target_id=item.id,
            details=(
                f"{action.replace('_', ' ').title()} '{item.title}' "
                f"({item.year} · {item.performance_type} · {item.venue})"
            ),
        )
    )


def _get_gallery_item_or_404(db: Session, item_id: str) -> GalleryItem:
    item = (
        db.query(GalleryItem)
        .options(selectinload(GalleryItem.photos))
        .filter(GalleryItem.id == item_id)
        .first()
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gallery entry not found.",
        )
    return item


@router.get("/api/gallery", response_model=list[GalleryItemOut])
def list_public_gallery(
    year: Optional[str] = Query(default=None),
    venue: Optional[str] = Query(default=None),
    performance_type: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(GalleryItem).options(selectinload(GalleryItem.photos))
    if year and year.strip():
        query = query.filter(func.lower(GalleryItem.year) == year.strip().lower())
    if venue and venue.strip():
        query = query.filter(GalleryItem.venue.ilike(f"%{venue.strip()}%"))
    if performance_type and performance_type.strip():
        query = query.filter(
            GalleryItem.performance_type.ilike(f"%{performance_type.strip()}%")
        )
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                GalleryItem.title.ilike(term),
                GalleryItem.performance_type.ilike(term),
                GalleryItem.venue.ilike(term),
                GalleryItem.year.ilike(term),
                GalleryItem.description.ilike(term),
            )
        )
    return query.order_by(
        GalleryItem.year.desc(),
        GalleryItem.sort_order.asc(),
        GalleryItem.created_at.desc(),
    ).all()


@router.get("/api/admin/gallery", response_model=list[GalleryItemOut])
def list_admin_gallery(
    _: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return (
        db.query(GalleryItem)
        .options(selectinload(GalleryItem.photos))
        .order_by(
            GalleryItem.year.desc(),
            GalleryItem.sort_order.asc(),
            GalleryItem.created_at.desc(),
        )
        .all()
    )


@router.post(
    "/api/admin/gallery",
    response_model=GalleryItemOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_gallery_item(
    request: Request,
    title: str = Form(..., min_length=1, max_length=180),
    performance_type: str = Form(..., min_length=1, max_length=120),
    venue: str = Form(..., min_length=1, max_length=180),
    year: str = Form(..., min_length=1, max_length=32),
    description: str = Form(default=""),
    frame_style: str = Form(default="none"),
    collage_layout: str = Form(default="none"),
    sort_order: int = Form(default=1),
    photo_captions: str = Form(default=""),
    images: list[UploadFile] = File(default=[]),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    clean_title = title.strip()
    clean_type = performance_type.strip()
    clean_venue = venue.strip()
    clean_year = year.strip()
    if not all((clean_title, clean_type, clean_venue, clean_year)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Title, performance type, place/venue, and year are required.",
        )

    valid_files = [f for f in images if f is not None and f.filename]
    if not valid_files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload at least one image for this gallery section.",
        )

    clean_frame = _normalize_frame_style(frame_style)
    clean_collage = _normalize_collage_layout(collage_layout)
    captions = _parse_json_string_list(photo_captions, "photo_captions")

    saved_urls: list[str] = []
    public_base = get_public_base_url(request)
    try:
        for upload in valid_files:
            url = await save_gallery_image(upload, settings, public_base, db=db)
            saved_urls.append(url)
    except Exception:
        db.rollback()
        raise

    item = GalleryItem(
        title=clean_title,
        performance_type=clean_type,
        venue=clean_venue,
        year=clean_year,
        description=description.strip(),
        frame_style=clean_frame,
        collage_layout=clean_collage,
        sort_order=sort_order,
    )
    for idx, url in enumerate(saved_urls):
        cap = captions[idx][:240] if idx < len(captions) else ""
        item.photos.append(
            GalleryPhoto(
                image_url=url,
                caption=cap,
                sort_order=idx + 1,
            )
        )

    db.add(item)
    db.flush()
    _log_gallery_change(db, admin_username, "create_gallery_item", item)
    db.commit()
    return _get_gallery_item_or_404(db, item.id)


@router.put("/api/admin/gallery/{item_id}", response_model=GalleryItemOut)
async def update_gallery_item(
    item_id: str,
    request: Request,
    title: Optional[str] = Form(default=None),
    performance_type: Optional[str] = Form(default=None),
    venue: Optional[str] = Form(default=None),
    year: Optional[str] = Form(default=None),
    description: Optional[str] = Form(default=None),
    frame_style: Optional[str] = Form(default=None),
    collage_layout: Optional[str] = Form(default=None),
    sort_order: Optional[int] = Form(default=None),
    remove_photo_ids: str = Form(default=""),
    photo_captions: str = Form(default=""),
    images: list[UploadFile] = File(default=[]),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    item = _get_gallery_item_or_404(db, item_id)

    if title is not None:
        clean = title.strip()
        if not clean:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Title cannot be empty.",
            )
        item.title = clean
    if performance_type is not None:
        clean = performance_type.strip()
        if not clean:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Performance type cannot be empty.",
            )
        item.performance_type = clean
    if venue is not None:
        clean = venue.strip()
        if not clean:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Place/venue cannot be empty.",
            )
        item.venue = clean
    if year is not None:
        clean = year.strip()
        if not clean:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Year cannot be empty.",
            )
        item.year = clean
    if description is not None:
        item.description = description.strip()
    if frame_style is not None:
        item.frame_style = _normalize_frame_style(frame_style)
    if collage_layout is not None:
        item.collage_layout = _normalize_collage_layout(collage_layout)
    if sort_order is not None:
        item.sort_order = sort_order

    ids_to_remove = set(_parse_json_string_list(remove_photo_ids, "remove_photo_ids"))
    new_files = [f for f in images if f is not None and f.filename]
    captions = _parse_json_string_list(photo_captions, "photo_captions")

    remaining_photos = [p for p in item.photos if p.id not in ids_to_remove]
    if len(remaining_photos) + len(new_files) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A gallery entry must contain at least one image.",
        )

    removed_urls: list[str] = []
    if ids_to_remove:
        for photo in list(item.photos):
            if photo.id in ids_to_remove:
                removed_urls.append(photo.image_url)
                item.photos.remove(photo)

    saved_urls: list[str] = []
    public_base = get_public_base_url(request)
    try:
        for upload in new_files:
            url = await save_gallery_image(upload, settings, public_base, db=db)
            saved_urls.append(url)
    except Exception:
        db.rollback()
        raise

    next_order = max((p.sort_order for p in item.photos), default=0) + 1
    for idx, url in enumerate(saved_urls):
        cap = captions[idx][:240] if idx < len(captions) else ""
        item.photos.append(
            GalleryPhoto(
                image_url=url,
                caption=cap,
                sort_order=next_order + idx,
            )
        )

    _log_gallery_change(db, admin_username, "update_gallery_item", item)
    db.commit()

    for url in removed_urls:
        delete_local_image_if_exists(url, db=db)

    return _get_gallery_item_or_404(db, item.id)


@router.delete("/api/admin/gallery/{item_id}")
def delete_gallery_item(
    item_id: str,
    admin_username: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    item = _get_gallery_item_or_404(db, item_id)
    photo_urls = [p.image_url for p in item.photos]
    _log_gallery_change(db, admin_username, "delete_gallery_item", item)
    db.delete(item)
    db.commit()
    for url in photo_urls:
        delete_local_image_if_exists(url, db=db)
    return {"deleted": True, "id": item_id}


@router.delete("/api/admin/gallery/{item_id}/photos/{photo_id}")
def delete_gallery_photo(
    item_id: str,
    photo_id: str,
    admin_username: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    item = _get_gallery_item_or_404(db, item_id)
    target = next((p for p in item.photos if p.id == photo_id), None)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gallery photo not found.",
        )
    if len(item.photos) <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete the only remaining image in a gallery entry; delete the entry instead.",
        )
    image_url = target.image_url
    item.photos.remove(target)
    _log_gallery_change(db, admin_username, "delete_gallery_photo", item)
    db.commit()
    delete_local_image_if_exists(image_url, db=db)
    return {"deleted": True, "id": photo_id}
