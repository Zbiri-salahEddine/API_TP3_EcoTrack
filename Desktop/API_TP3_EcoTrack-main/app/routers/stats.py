from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app.models import Indicator, Zone, IndicatorType
from app.schemas import StatsAverageResponse, StatsTrendResponse
from app.auth import get_current_user

router = APIRouter()


@router.get("/averages", response_model=List[StatsAverageResponse])
def get_averages(
    type: Optional[IndicatorType] = None,
    zone_id: Optional[int] = None,
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    query = db.query(
        Zone.name.label("zone_name"),
        Indicator.type.label("indicator_type"),
        func.avg(Indicator.value).label("average_value"),
        Indicator.unit,
        func.count(Indicator.id).label("count")
    ).join(Zone, Indicator.zone_id == Zone.id)
    
    if type:
        query = query.filter(Indicator.type == type)
    if zone_id:
        query = query.filter(Indicator.zone_id == zone_id)
    if from_date:
        query = query.filter(Indicator.timestamp >= from_date)
    if to_date:
        query = query.filter(Indicator.timestamp <= to_date)
    
    query = query.group_by(Zone.name, Indicator.type, Indicator.unit)
    
    results = query.all()
    
    return [
        StatsAverageResponse(
            zone_name=r.zone_name,
            indicator_type=r.indicator_type.value,
            average_value=round(r.average_value, 2),
            unit=r.unit,
            count=r.count
        )
        for r in results
    ]


@router.get("/trend", response_model=List[StatsTrendResponse])
def get_trend(
    type: IndicatorType,
    zone_id: Optional[int] = None,
    period: str = Query("monthly", regex="^(daily|weekly|monthly)$"),
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    if period == "daily":
        time_format = func.strftime('%Y-%m-%d', Indicator.timestamp)
    elif period == "weekly":
        time_format = func.strftime('%Y-W%W', Indicator.timestamp)
    else:
        time_format = func.strftime('%Y-%m', Indicator.timestamp)
    
    query = db.query(
        time_format.label("period"),
        func.avg(Indicator.value).label("average_value"),
        Indicator.unit,
        func.count(Indicator.id).label("count")
    ).filter(Indicator.type == type)
    
    if zone_id:
        query = query.filter(Indicator.zone_id == zone_id)
    if from_date:
        query = query.filter(Indicator.timestamp >= from_date)
    if to_date:
        query = query.filter(Indicator.timestamp <= to_date)
    
    query = query.group_by(time_format, Indicator.unit).order_by(time_format)
    
    results = query.all()
    
    return [
        StatsTrendResponse(
            period=r.period,
            average_value=round(r.average_value, 2),
            unit=r.unit,
            count=r.count
        )
        for r in results
    ]