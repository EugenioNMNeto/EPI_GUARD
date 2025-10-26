from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel
from datetime import datetime

from app.db.session import get_db
from app.db.base import Alert
from app.core.security import get_current_user
from app.db.base import User 

router = APIRouter()

class AlertResponse(BaseModel):
    id: int
    camera_id: int
    alert_type: str
    description: str
    timestamp: datetime
    is_resolved: bool

    class Config:
        from_attributes = True

@router.get("/", response_model=List[AlertResponse])
async def get_alerts(
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    alerts = db.query(Alert).offset(skip).limit(limit).all()
    return alerts

@router.post("/")
async def create_alert(
    camera_id: int,
    alert_type: str,
    description: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    alert = Alert(
        camera_id=camera_id,
        alert_type=alert_type,
        description=description
    )
    
    db.add(alert)
    db.commit()
    db.refresh(alert)
    
    return alert

@router.patch("/{alert_id}/resolve")
async def resolve_alert(
    alert_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    alert.is_resolved = True
    db.commit()
    db.refresh(alert)
    
    return alert