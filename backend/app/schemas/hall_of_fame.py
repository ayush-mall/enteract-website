from datetime import datetime

from pydantic import BaseModel, ConfigDict


class HallOfFameEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    year: str
    place: str
    position: str
    description: str
    image_url: str
    created_at: datetime
    updated_at: datetime
