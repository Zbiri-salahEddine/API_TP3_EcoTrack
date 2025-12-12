from pydantic import BaseModel, EmailStr, Field, ConfigDict
from datetime import datetime
from typing import Optional
from enum import Enum


class UserRole(str, Enum):
    USER = "user"
    ADMIN = "admin"


class IndicatorType(str, Enum):
    AIR_QUALITY = "air_quality"
    CO2 = "co2"
    ENERGY = "energy"
    WASTE = "waste"


class UserBase(BaseModel):
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    role: UserRole = UserRole.USER


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class UserResponse(UserBase):
    id: int
    role: UserRole
    is_active: bool
    created_at: datetime
    
    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None


class SourceBase(BaseModel):
    name: str
    url: Optional[str] = None
    description: Optional[str] = None


class SourceCreate(SourceBase):
    pass


class SourceResponse(SourceBase):
    id: int
    
    model_config = ConfigDict(from_attributes=True)


class ZoneBase(BaseModel):
    name: str
    postal_code: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class ZoneCreate(ZoneBase):
    pass


class ZoneResponse(ZoneBase):
    id: int
    
    model_config = ConfigDict(from_attributes=True)


class IndicatorBase(BaseModel):
    type: IndicatorType
    value: float
    unit: str
    timestamp: datetime
    extra_data: Optional[str] = None
    zone_id: int
    source_id: Optional[int] = None
    
    model_config = ConfigDict(populate_by_name=True)


class IndicatorCreate(IndicatorBase):
    pass


class IndicatorUpdate(BaseModel):
    type: Optional[IndicatorType] = None
    value: Optional[float] = None
    unit: Optional[str] = None
    timestamp: Optional[datetime] = None
    extra_data: Optional[str] = None
    
    model_config = ConfigDict(populate_by_name=True)


class IndicatorResponse(IndicatorBase):
    id: int
    source: Optional[SourceResponse] = None
    zone: ZoneResponse
    
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class StatsAverageResponse(BaseModel):
    zone_name: str
    indicator_type: str
    average_value: float
    unit: str
    count: int


class StatsTrendResponse(BaseModel):
    period: str
    average_value: float
    unit: str
    count: int