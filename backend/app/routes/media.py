from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.media import StoredMedia

router = APIRouter(tags=["Media"])


@router.get("/api/media/{media_id}")
def get_stored_media(media_id: str, db: Session = Depends(get_db)):
    """Serve persisted image binaries directly from PostgreSQL/SQL storage."""
    clean_id = media_id.split(".")[0].strip()
    media = db.query(StoredMedia).filter(StoredMedia.id == clean_id).first()
    if media is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image not found",
        )
    return Response(
        content=media.data,
        media_type=media.mime_type,
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "Access-Control-Allow-Origin": "*",
            "Vary": "Origin",
        },
    )
