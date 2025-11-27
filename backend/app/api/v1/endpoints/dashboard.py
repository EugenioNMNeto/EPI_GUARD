from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, cast, Date
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, timedelta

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

class AlertTrend(BaseModel):
    timestamp: str
    total: int
    critical: int

class EpiBreakdown(BaseModel):
    label: str
    missing: int

class RecentAlert(BaseModel):
    id: int
    camera_id: int
    camera_name: Optional[str]
    alert_type: str
    description: str
    timestamp: datetime
    is_resolved: bool

class DashboardData(BaseModel):
    total_cameras: int
    active_cameras: int
    total_alerts_today: int
    critical_alerts_today: int
    unresolved_alerts: int
    last_alert_minutes_ago: Optional[int]
    alert_trend: List[AlertTrend]
    epi_breakdown: List[EpiBreakdown]
    recent_alerts: List[RecentAlert]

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

@router.get("/data", response_model=DashboardData)
async def get_dashboard_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Total de câmeras
    total_cameras = db.query(func.count(Camera.id)).scalar() or 0
    active_cameras = db.query(func.count(Camera.id)).filter(Camera.is_active == True).scalar() or 0
    
    # Alertas de hoje
    today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    today_alerts = db.query(Alert).filter(Alert.timestamp >= today_start).all()
    
    total_alerts_today = len(today_alerts)
    critical_alerts_today = len([a for a in today_alerts if 'critical' in a.alert_type.lower() or 'violation' in a.alert_type.lower()])
    
    # Alertas não resolvidos
    unresolved_alerts = db.query(func.count(Alert.id)).filter(Alert.is_resolved == False).scalar() or 0
    
    # Último alerta (minutos atrás)
    last_alert = db.query(Alert).order_by(Alert.timestamp.desc()).first()
    last_alert_minutes_ago = None
    if last_alert:
        delta = datetime.now() - last_alert.timestamp
        last_alert_minutes_ago = int(delta.total_seconds() / 60)
    
    # Tendência de alertas por hora (últimas 6 horas)
    alert_trend = []
    now = datetime.now()
    for i in range(5, -1, -1):
        hour_start = (now - timedelta(hours=i)).replace(minute=0, second=0, microsecond=0)
        hour_end = hour_start + timedelta(hours=1)
        
        hour_alerts = db.query(Alert).filter(
            and_(
                Alert.timestamp >= hour_start,
                Alert.timestamp < hour_end
            )
        ).all()
        
        total_count = len(hour_alerts)
        critical_count = len([a for a in hour_alerts if 'critical' in a.alert_type.lower() or 'violation' in a.alert_type.lower()])
        
        alert_trend.append(AlertTrend(
            timestamp=hour_start.strftime('%H:00'),
            total=total_count,
            critical=critical_count
        ))
    
    # Breakdown de EPIs faltando (extrai da descrição dos alertas)
    epi_counts = {}
    for alert in today_alerts:
        desc = alert.description.lower()
        # Mapear EPIs comuns
        epi_map = {
            'capacete': 'Capacete',
            'helmet': 'Capacete',
            'colete': 'Colete',
            'vest': 'Colete',
            'luva': 'Luvas',
            'glove': 'Luvas',
            'óculos': 'Óculos',
            'glasses': 'Óculos',
            'bota': 'Botas',
            'shoe': 'Botas',
            'máscara': 'Máscara',
            'mask': 'Máscara'
        }
        
        for key, label in epi_map.items():
            if key in desc:
                epi_counts[label] = epi_counts.get(label, 0) + 1
    
    epi_breakdown = [
        EpiBreakdown(label=label, missing=count)
        for label, count in sorted(epi_counts.items(), key=lambda x: x[1], reverse=True)
    ]
    
    # Se não houver dados, adicionar exemplos padrão
    if not epi_breakdown:
        epi_breakdown = [
            EpiBreakdown(label='Capacete', missing=0),
            EpiBreakdown(label='Colete', missing=0),
            EpiBreakdown(label='Luvas', missing=0),
            EpiBreakdown(label='Óculos', missing=0)
        ]
    
    # Alertas recentes (últimos 10)
    recent_alerts_query = db.query(Alert).order_by(Alert.timestamp.desc()).limit(10).all()
    recent_alerts = []
    
    for alert in recent_alerts_query:
        camera = db.query(Camera).filter(Camera.id == alert.camera_id).first()
        recent_alerts.append(RecentAlert(
            id=alert.id,
            camera_id=alert.camera_id,
            camera_name=camera.name if camera else f"Câmera {alert.camera_id}",
            alert_type=alert.alert_type,
            description=alert.description,
            timestamp=alert.timestamp,
            is_resolved=alert.is_resolved
        ))
    
    return DashboardData(
        total_cameras=total_cameras,
        active_cameras=active_cameras,
        total_alerts_today=total_alerts_today,
        critical_alerts_today=critical_alerts_today,
        unresolved_alerts=unresolved_alerts,
        last_alert_minutes_ago=last_alert_minutes_ago,
        alert_trend=alert_trend,
        epi_breakdown=epi_breakdown,
        recent_alerts=recent_alerts
    )