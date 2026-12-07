from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class AdminLoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=100)
    password: str = Field(..., min_length=1, max_length=200)


class AdminSessionOut(BaseModel):
    authenticated: bool
    username: str
    access_token: str = ""


class MemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    image_url: str
    year: int
    domain: str
    description: str
    batch: str
    sort_order: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class MemberStatsOut(BaseModel):
    year_2: int
    year_3: int
    year_4: int
    archived: int
    total_active: int


class MemberAdminListResponse(BaseModel):
    members: list[MemberOut]
    stats: MemberStatsOut


class CsvPreviewRow(BaseModel):
    row_number: int
    name: str
    year: int | None
    domain: str
    batch: str
    description: str
    valid: bool
    errors: list[str]


class CsvPreviewResponse(BaseModel):
    total_rows: int
    valid_count: int
    invalid_count: int
    rows: list[CsvPreviewRow]


class CsvImportRowItem(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    year: int = Field(..., ge=2, le=4)
    domain: str = Field(..., min_length=1, max_length=100)
    batch: str = Field(default="", max_length=32)
    description: str = Field(default="", max_length=1000)


class CsvImportRequest(BaseModel):
    rows: list[CsvImportRowItem]


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    admin_username: str
    action: str
    target_type: str
    target_id: str
    details: str
    created_at: datetime
