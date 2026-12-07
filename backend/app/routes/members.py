import csv
import io
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.auth.security import get_current_admin
from app.config import Settings, get_settings
from app.database import get_db
from app.models.member import AuditLog, Member
from app.schemas.member import (
    AuditLogOut,
    CsvImportRequest,
    CsvPreviewResponse,
    CsvPreviewRow,
    MemberAdminListResponse,
    MemberOut,
    MemberStatsOut,
)
from app.services.storage import (
    delete_local_image_if_exists,
    get_public_base_url,
    save_member_image,
)

router = APIRouter(tags=["Members"])

MAX_CSV_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_CSV_ROWS = 500
REQUIRED_CSV_COLUMNS = {"name", "year", "domain"}


def _log_audit(
    db: Session,
    admin_username: str,
    action: str,
    target_id: str,
    details: str,
) -> None:
    entry = AuditLog(
        admin_username=admin_username,
        action=action,
        target_type="member",
        target_id=target_id,
        details=details,
    )
    db.add(entry)


def _next_sort_order(db: Session, year: int) -> int:
    current_max = (
        db.query(func.max(Member.sort_order))
        .filter(Member.year == year)
        .scalar()
    )
    return (current_max or 0) + 1


def _compute_stats(db: Session) -> MemberStatsOut:
    y2 = (
        db.query(func.count(Member.id))
        .filter(Member.year == 2, Member.is_active.is_(True))
        .scalar()
        or 0
    )
    y3 = (
        db.query(func.count(Member.id))
        .filter(Member.year == 3, Member.is_active.is_(True))
        .scalar()
        or 0
    )
    y4 = (
        db.query(func.count(Member.id))
        .filter(Member.year == 4, Member.is_active.is_(True))
        .scalar()
        or 0
    )
    archived = (
        db.query(func.count(Member.id))
        .filter(Member.is_active.is_(False))
        .scalar()
        or 0
    )
    return MemberStatsOut(
        year_2=y2,
        year_3=y3,
        year_4=y4,
        archived=archived,
        total_active=y2 + y3 + y4,
    )


# =========================================================
# PUBLIC MEMBER ENDPOINTS
# =========================================================


@router.get("/api/members", response_model=list[MemberOut])
def list_public_members(
    year: Optional[int] = Query(default=None, ge=2, le=4),
    search: Optional[str] = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
):
    query = db.query(Member).filter(Member.is_active.is_(True))
    if year is not None:
        query = query.filter(Member.year == year)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(Member.name.ilike(pattern), Member.domain.ilike(pattern))
        )
    return query.order_by(
        Member.year.desc(), Member.sort_order.asc(), Member.created_at.asc()
    ).all()


@router.get("/api/members/{member_id}", response_model=MemberOut)
def get_public_member(member_id: str, db: Session = Depends(get_db)):
    member = (
        db.query(Member)
        .filter(Member.id == member_id, Member.is_active.is_(True))
        .first()
    )
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found",
        )
    return member


# =========================================================
# ADMIN PROTECTED MEMBER CMS ENDPOINTS
# =========================================================


@router.get("/api/admin/members", response_model=MemberAdminListResponse)
def list_admin_members(
    year: Optional[int] = Query(default=None, ge=2, le=4),
    include_inactive: bool = Query(default=True),
    search: Optional[str] = Query(default=None, max_length=100),
    _: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Member)
    if not include_inactive:
        query = query.filter(Member.is_active.is_(True))
    if year is not None:
        query = query.filter(Member.year == year)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Member.name.ilike(pattern),
                Member.domain.ilike(pattern),
                Member.batch.ilike(pattern),
            )
        )
    members = query.order_by(
        Member.year.desc(), Member.sort_order.asc(), Member.created_at.asc()
    ).all()
    return MemberAdminListResponse(members=members, stats=_compute_stats(db))


@router.post(
    "/api/admin/members",
    response_model=MemberOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_member(
    request: Request,
    name: str = Form(..., min_length=1, max_length=120),
    year: int = Form(..., ge=2, le=4),
    domain: str = Form(..., min_length=1, max_length=100),
    description: str = Form(default=""),
    batch: str = Form(default=""),
    sort_order: Optional[int] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    image_url: str = Form(default=""),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    clean_name = name.strip()
    clean_domain = domain.strip()
    if not clean_name or not clean_domain:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Member name and domain are required.",
        )

    final_image_url = image_url.strip()
    if image is not None and image.filename:
        final_image_url = await save_member_image(
            image, settings, get_public_base_url(request), db=db
        )

    assigned_order = (
        sort_order if sort_order is not None and sort_order > 0 else _next_sort_order(db, year)
    )

    member = Member(
        name=clean_name,
        year=year,
        domain=clean_domain,
        description=description.strip(),
        batch=batch.strip(),
        image_url=final_image_url,
        sort_order=assigned_order,
        is_active=True,
    )
    db.add(member)
    db.flush()
    _log_audit(
        db,
        admin_username=admin_username,
        action="CREATE_MEMBER",
        target_id=member.id,
        details=f"Added {member.name} (Year {member.year}, {member.domain}, order #{member.sort_order})",
    )
    db.commit()
    db.refresh(member)
    return member


@router.put("/api/admin/members/{member_id}", response_model=MemberOut)
async def update_member(
    member_id: str,
    request: Request,
    name: Optional[str] = Form(default=None),
    year: Optional[int] = Form(default=None, ge=2, le=4),
    domain: Optional[str] = Form(default=None),
    description: Optional[str] = Form(default=None),
    batch: Optional[str] = Form(default=None),
    sort_order: Optional[int] = Form(default=None),
    is_active: Optional[bool] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    admin_username: str = Depends(get_current_admin),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
):
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found",
        )

    if name is not None:
        clean_name = name.strip()
        if not clean_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Name cannot be empty.",
            )
        member.name = clean_name

    if year is not None and year != member.year:
        member.year = year
        if sort_order is None:
            member.sort_order = _next_sort_order(db, year)

    if domain is not None:
        clean_domain = domain.strip()
        if not clean_domain:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Domain cannot be empty.",
            )
        member.domain = clean_domain

    if description is not None:
        member.description = description.strip()
    if batch is not None:
        member.batch = batch.strip()
    if sort_order is not None and sort_order > 0:
        member.sort_order = sort_order
    if is_active is not None:
        member.is_active = is_active

    if image is not None and image.filename:
        old_url = member.image_url
        member.image_url = await save_member_image(
            image, settings, get_public_base_url(request), db=db
        )
        delete_local_image_if_exists(old_url, db=db)

    _log_audit(
        db,
        admin_username=admin_username,
        action="UPDATE_MEMBER",
        target_id=member.id,
        details=f"Updated {member.name} (Year {member.year}, active={member.is_active})",
    )
    db.commit()
    db.refresh(member)
    return member


@router.delete("/api/admin/members/{member_id}")
def delete_member(
    member_id: str,
    permanent: bool = Query(default=False),
    admin_username: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found",
        )

    member_name = member.name
    image_url = member.image_url

    if permanent:
        db.delete(member)
        _log_audit(
            db,
            admin_username=admin_username,
            action="HARD_DELETE_MEMBER",
            target_id=member_id,
            details=f"Permanently deleted {member_name}",
        )
        db.commit()
        delete_local_image_if_exists(image_url, db=db)
        return {"deleted": True, "permanent": True, "id": member_id}

    member.is_active = False
    _log_audit(
        db,
        admin_username=admin_username,
        action="SOFT_DELETE_MEMBER",
        target_id=member_id,
        details=f"Removed {member_name} from public website (archived)",
    )
    db.commit()
    return {"deleted": True, "permanent": False, "id": member_id}


# =========================================================
# BULK CSV IMPORT (PREVIEW + ATOMIC COMMIT)
# =========================================================


@router.post("/api/admin/members/import/preview", response_model=CsvPreviewResponse)
async def preview_csv_import(
    file: UploadFile = File(...),
    _: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    contents = await file.read()
    if not contents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file is empty.",
        )
    if len(contents) > MAX_CSV_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file exceeds 2 MB limit.",
        )

    try:
        text = contents.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file must be UTF-8 encoded.",
        ) from exc

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV header row is missing.",
        )

    normalized_headers = {h.strip().lower() for h in reader.fieldnames if h}
    missing = REQUIRED_CSV_COLUMNS - normalized_headers
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required CSV columns: {', '.join(sorted(missing))}",
        )

    existing_keys = {
        (m.name.strip().lower(), m.year)
        for m in db.query(Member.name, Member.year).filter(Member.is_active.is_(True)).all()
    }
    seen_in_csv: set[tuple[str, int]] = set()
    parsed_rows: list[CsvPreviewRow] = []

    for idx, raw_row in enumerate(reader, start=1):
        if idx > MAX_CSV_ROWS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"CSV exceeds maximum of {MAX_CSV_ROWS} rows.",
            )

        clean = {
            (k.strip().lower() if k else ""): (v.strip() if v else "")
            for k, v in raw_row.items()
        }
        name = clean.get("name", "")
        year_str = clean.get("year", "")
        domain = clean.get("domain", "")
        batch = clean.get("batch", "")
        description = clean.get("description", "")

        errors: list[str] = []
        if not name:
            errors.append("Missing name")
        if not domain:
            errors.append("Missing domain")

        parsed_year: int | None = None
        try:
            parsed_year = int(year_str)
            if parsed_year not in (2, 3, 4):
                errors.append("Year must be 2, 3, or 4")
        except ValueError:
            errors.append("Year must be an integer (2, 3, or 4)")

        if name and parsed_year in (2, 3, 4):
            key = (name.lower(), parsed_year)
            if key in existing_keys:
                errors.append("Already exists in database for this year")
            if key in seen_in_csv:
                errors.append("Duplicate entry in CSV")
            seen_in_csv.add(key)

        parsed_rows.append(
            CsvPreviewRow(
                row_number=idx,
                name=name,
                year=parsed_year,
                domain=domain,
                batch=batch,
                description=description,
                valid=len(errors) == 0,
                errors=errors,
            )
        )

    valid_count = sum(1 for r in parsed_rows if r.valid)
    return CsvPreviewResponse(
        total_rows=len(parsed_rows),
        valid_count=valid_count,
        invalid_count=len(parsed_rows) - valid_count,
        rows=parsed_rows,
    )


@router.post("/api/admin/members/import", status_code=status.HTTP_201_CREATED)
def commit_csv_import(
    payload: CsvImportRequest,
    admin_username: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if not payload.rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid rows supplied for import.",
        )

    next_orders = {
        2: _next_sort_order(db, 2),
        3: _next_sort_order(db, 3),
        4: _next_sort_order(db, 4),
    }

    created_members: list[Member] = []
    try:
        for item in payload.rows:
            order = next_orders[item.year]
            next_orders[item.year] = order + 1
            member = Member(
                name=item.name.strip(),
                year=item.year,
                domain=item.domain.strip(),
                batch=item.batch.strip(),
                description=item.description.strip(),
                image_url="",
                sort_order=order,
                is_active=True,
            )
            db.add(member)
            created_members.append(member)

        db.flush()
        _log_audit(
            db,
            admin_username=admin_username,
            action="IMPORT_CSV",
            target_id="bulk",
            details=f"Imported {len(created_members)} members via CSV",
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to import CSV rows; transaction rolled back.",
        ) from exc

    return {"imported_count": len(created_members)}


@router.get("/api/admin/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(
    limit: int = Query(default=30, ge=1, le=100),
    _: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return (
        db.query(AuditLog)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(limit)
        .all()
    )
