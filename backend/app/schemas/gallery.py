from datetime import datetime

from pydantic import BaseModel, ConfigDict


class GalleryPhotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    gallery_item_id: str
    image_url: str
    caption: str
    sort_order: int
    created_at: datetime


class GalleryItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    performance_type: str
    venue: str
    year: str
    description: str
    frame_style: str
    collage_layout: str
    sort_order: int
    created_at: datetime
    updated_at: datetime
    photos: list[GalleryPhotoOut]
