from datetime import datetime
from pydantic import BaseModel, ConfigDict


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_name: str
    slug: str
    description: str
    image_url: str
    event_link: str
    registration_link: str
    venue: str
    event_date: datetime | None
    category: str
    status: str
    is_featured: bool
    created_at: datetime
    updated_at: datetime


class EventStatsOut(BaseModel):
    upcoming: int
    completed: int
    draft: int
    featured: int
    total: int


class EventAdminListResponse(BaseModel):
    events: list[EventOut]
    stats: EventStatsOut
