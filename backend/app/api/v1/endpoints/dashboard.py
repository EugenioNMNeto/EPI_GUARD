from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel

from app.db.session import get_db
from app.db.base import Camera, Alert, User
from app.core.security import get_current_user

router = APIRouter()

class DashboardStats(BaseModel):
    total_cameras: int
    active_cameras: int
    total_alerts: int
    unresolved_alerts: int
    total_users: int

@router.get("/stats", response_model=DashboardStats)
async def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    total_cameras = db.query(func.count(Camera.id)).scalar()
    active_cameras = db.query(func.count(Camera.id)).filter(Camera.is_active == True).scalar()
    total_alerts = db.query(func.count(Alert.id)).scalar()
    unresolved_alerts = db.query(func.count(Alert.id)).filter(Alert.is_resolved == False).scalar()
    total_users = db.query(func.count(User.id)).scalar()
    
    return DashboardStats(
        total_cameras=total_cameras,
        active_cameras=active_cameras,
        total_alerts=total_alerts,
        unresolved_alerts=unresolved_alerts,
        total_users=total_users
    )