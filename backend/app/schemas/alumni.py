from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AlumniOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    section_id: str
    name: str
    batch: str
    linkedin_url: str
    image_url: str
    description: str
    created_at: datetime
    updated_at: datetime


class AlumniSectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    sort_order: int
    created_at: datetime
    alumni: list[AlumniOut]
