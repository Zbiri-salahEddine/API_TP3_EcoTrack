from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app.models import Indicator, IndicatorType
from app.schemas import IndicatorCreate, IndicatorResponse, IndicatorUpdate
from app.auth import get_current_user, get_current_admin

router = APIRouter()


@router.get("/", response_model=List[IndicatorResponse])
def get_indicators(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    type: Optional[IndicatorType] = None,
    zone_id: Optional[int] = None,
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    query = db.query(Indicator)
    
    if type:
        query = query.filter(Indicator.type == type)
    if zone_id:
        query = query.filter(Indicator.zone_id == zone_id)
    if from_date:
        query = query.filter(Indicator.timestamp >= from_date)
    if to_date:
        query = query.filter(Indicator.timestamp <= to_date)
    
    query = query.order_by(Indicator.timestamp.desc())
    
    indicators = query.offset(skip).limit(limit).all()
    return indicators


@router.get("/{indicator_id}", response_model=IndicatorResponse)
def get_indicator(
    indicator_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    indicator = db.query(Indicator).filter(Indicator.id == indicator_id).first()
    if not indicator:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Indicator not found"
        )
    return indicator