from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from app.database import Base


class UserRole(str, enum.Enum):
    USER = "user"
    ADMIN = "admin"


class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(SQLEnum(UserRole), default=UserRole.USER)
    is_active = Column(Integer, default=1)  # SQLite n'a pas de Boolean
    created_at = Column(DateTime, default=datetime.utcnow)


class IndicatorType(str, enum.Enum):
    AIR_QUALITY = "air_quality"
    CO2 = "co2"
    ENERGY = "energy"
    WASTE = "waste"


class Source(Base):
    __tablename__ = "sources"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    url = Column(String)
    description = Column(String)
    
    indicators = relationship("Indicator", back_populates="source")


class Zone(Base):
    __tablename__ = "zones"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    postal_code = Column(String, index=True)
    latitude = Column(Float)
    longitude = Column(Float)
    
    indicators = relationship("Indicator", back_populates="zone")


class Indicator(Base):
    __tablename__ = "indicators"
    
    id = Column(Integer, primary_key=True, index=True)
    type = Column(SQLEnum(IndicatorType), nullable=False, index=True)
    value = Column(Float, nullable=False)
    unit = Column(String, nullable=False)
    timestamp = Column(DateTime, nullable=False, index=True)
    extra_data = Column(String)
    
    source_id = Column(Integer, ForeignKey("sources.id"))
    zone_id = Column(Integer, ForeignKey("zones.id"), nullable=False)
    
    source = relationship("Source", back_populates="indicators")
    zone = relationship("Zone", back_populates="indicators")