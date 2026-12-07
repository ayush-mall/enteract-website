from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.database import Base, SessionLocal, engine
from app.models import (
    Alumni,
    AlumniSection,
    AuditLog,
    Event,
    GalleryItem,
    GalleryPhoto,
    HallOfFameEntry,
    Member,
    StoredMedia,
)
from app.routes import alumni, auth, events, gallery, hall_of_fame, media, members

UPLOADS_ROOT = Path(__file__).resolve().parent / "uploads"


def _seed_initial_members() -> None:
    """Seed starter showcase members once on an empty database."""
    db = SessionLocal()
    try:
        has_members = db.query(Member.id).first() is not None
        has_logs = db.query(AuditLog.id).first() is not None
        if has_members or has_logs:
            return

        starter_members = [
            Member(
                name="Aarav Sen",
                year=2,
                domain="Nukkad Natak",
                description="Street theatre performer crafting high-energy chorus formations and social awareness pieces.",
                batch="2025-2029",
                image_url="",
                sort_order=1,
                is_active=True,
            ),
            Member(
                name="Alex Morgan",
                year=3,
                domain="Acting",
                description="Stage play lead, monoact performer, and improvisation artist in the Performance Division.",
                batch="2024-2028",
                image_url="",
                sort_order=1,
                is_active=True,
            ),
            Member(
                name="Priya Chatterjee",
                year=4,
                domain="Direction",
                description="Director and dramaturg shaping full-length stage productions and festival showcases.",
                batch="2023-2027",
                image_url="",
                sort_order=1,
                is_active=True,
            ),
        ]
        db.add_all(starter_members)
        db.commit()
    finally:
        db.close()


def _seed_initial_events() -> None:
    """Seed starter showcase events once on an empty events table."""
    db = SessionLocal()
    try:
        has_events = db.query(Event.id).first() is not None
        has_event_logs = (
            db.query(AuditLog.id)
            .filter(AuditLog.target_type == "event")
            .first()
            is not None
        )
        if has_events or has_event_logs:
            return

        now = datetime.now(timezone.utc)
        starter_events = [
            Event(
                event_name="AGAAZ – Nukkad Natak Showcase",
                slug="agaaz-nukkad-natak-showcase",
                description=(
                    "ENTERACT's flagship street theatre production bringing intense ensemble "
                    "rhythm, live dhol beats, and social awareness storytelling to the NIT Durgapur quad."
                ),
                image_url="",
                event_link="https://www.youtube.com/@EnteractClubNITDgp",
                registration_link="",
                venue="Main Academic Quad, NIT Durgapur",
                event_date=now + timedelta(days=14),
                category="Nukkad Natak",
                status="upcoming",
                is_featured=True,
            ),
            Event(
                event_name="Goonj – Festival Stage & Street Production",
                slug="goonj-festival-stage-and-street-production",
                description=(
                    "One of ENTERACT's celebrated productions recognized at national college "
                    "festivals including IIT Patna and ISM Dhanbad."
                ),
                image_url="",
                event_link="https://www.youtube.com/@EnteractClubNITDgp",
                registration_link="",
                venue="IIT Patna · ISM Dhanbad",
                event_date=now - timedelta(days=120),
                category="Stage Play",
                status="completed",
                is_featured=True,
            ),
        ]
        db.add_all(starter_events)
        db.commit()
    finally:
        db.close()


def _seed_initial_hall_of_fame() -> None:
    """Seed one editable example entry for the first Hall of Fame visit."""
    db = SessionLocal()
    try:
        if db.query(HallOfFameEntry.id).first() is not None:
            return
        entry = HallOfFameEntry(
            title="Goonj · Festival Recognition",
            year="Year to be confirmed",
            place="IIT Patna & ISM Dhanbad",
            position="Recognized production",
            description=(
                "A celebrated ENTERACT production recognized at national college "
                "festivals including IIT Patna and ISM Dhanbad."
            ),
            image_url="/images/stage-curtain-hero.jpg",
        )
        db.add(entry)
        db.commit()
    finally:
        db.close()


def _seed_initial_gallery() -> None:
    """Seed initial showcase collage albums on first run when the gallery table is empty."""
    db = SessionLocal()
    try:
        has_items = db.query(GalleryItem.id).first() is not None
        has_logs = (
            db.query(AuditLog.id)
            .filter(AuditLog.target_type == "gallery")
            .first()
            is not None
        )
        if has_items or has_logs:
            return

        showcase_stage = GalleryItem(
            title="Aarohan — Proscenium Act",
            performance_type="Stage Play",
            venue="SAC Auditorium, NIT Durgapur",
            year="2025",
            description=(
                "Dramatic lighting, ensemble choreography, and classical storytelling framed "
                "from the main proscenium stage."
            ),
            frame_style="baroque-gold",
            collage_layout="grand-triptych",
            sort_order=1,
            photos=[
                GalleryPhoto(
                    image_url="/images/enteract-stage-performance.jpeg",
                    caption="Ensemble block under warm stage wash",
                    sort_order=1,
                ),
                GalleryPhoto(
                    image_url="/images/hall-stage-background.jpg",
                    caption="Velvet curtains before the opening gong",
                    sort_order=2,
                ),
                GalleryPhoto(
                    image_url="/images/stage-curtain-hero.jpg",
                    caption="Curtain call under center spotlight",
                    sort_order=3,
                ),
            ],
        )

        showcase_street = GalleryItem(
            title="Awaz — Evening Street Theatre",
            performance_type="Nukkad Natak",
            venue="Main Academic Quad, NIT Durgapur",
            year="2026",
            description=(
                "Raw voices, semicircle formations, and social narratives performed beneath evening campus lamps."
            ),
            frame_style="midnight-botanical",
            collage_layout="polaroid-scatter",
            sort_order=1,
            photos=[
                GalleryPhoto(
                    image_url="/images/stage-curtain-hero.jpg",
                    caption="Opening chorus cue",
                    sort_order=1,
                ),
                GalleryPhoto(
                    image_url="/images/enteract-stage-performance.jpeg",
                    caption="Ensemble freeze mid-act",
                    sort_order=2,
                ),
            ],
        )

        db.add_all([showcase_stage, showcase_street])
        db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    UPLOADS_ROOT.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    _seed_initial_members()
    _seed_initial_events()
    _seed_initial_hall_of_fame()
    _seed_initial_gallery()
    yield


app = FastAPI(
    title="ENTERACT API",
    description="Backend API for ENTERACT – The Dramatics Club of NIT Durgapur",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://ayush-mall.github.io",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOADS_ROOT.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_ROOT)), name="uploads")


@app.middleware("http")
async def add_uploads_cors_headers(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/uploads/"):
        response.headers.setdefault("Access-Control-Allow-Origin", "*")
        response.headers.setdefault("Vary", "Origin")
    return response

app.include_router(auth.router)
app.include_router(members.router)
app.include_router(events.router)
app.include_router(hall_of_fame.router)
app.include_router(alumni.router)
app.include_router(gallery.router)
app.include_router(media.router)


@app.get("/")
def root():
    return {
        "message": "ENTERACT API is running",
        "status": "success",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.get("/api/home")
def get_home():
    return {
        "club_name": "ENTERACT",
        "subtitle": "The Official Dramatics Club of NIT Durgapur",
        "tagline": "Where stories take the stage.",
        "activities": [
            {
                "title": "Nukkad Natak",
                "description": "High-energy street theatre highlighting pressing social issues across campuses and festivals.",
            },
            {
                "title": "Stage Plays",
                "description": "Full-length theatrical productions blending powerful storytelling, lighting, and live performance.",
            },
            {
                "title": "Monoacts & Mime",
                "description": "Intimate solo performances and expressive silent theatre driven by pure physical craft.",
            },
            {
                "title": "Short & Ad Films",
                "description": "Cinematic visual storytelling from scriptwriting and direction to camera and post-production.",
            },
        ],
    }
