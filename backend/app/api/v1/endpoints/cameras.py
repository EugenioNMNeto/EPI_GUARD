from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel
from datetime import datetime
import cv2
import asyncio
import base64
from ultralytics import YOLO

from app.db.session import get_db
from app.db.base import Camera, User  # Importar do seu base.py
from app.core.security import get_current_user

router = APIRouter()

# Carregar o modelo YOLO
try:
    model = YOLO("app/ml/meu_modelo_atualizado.pt")
    print("✅ Modelo YOLO carregado com sucesso!")
except Exception as e:
    print(f"❌ Erro ao carregar modelo: {e}")
    model = None

class CameraCreate(BaseModel):
    name: str
    location: str
    stream_url: str

class CameraResponse(BaseModel):
    id: int
    name: str
    location: str
    stream_url: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

# Gerenciador de conexões WebSocket
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

manager = ConnectionManager()

@router.websocket("/ws/{camera_id}")
async def websocket_endpoint(websocket: WebSocket, camera_id: int):
    await manager.connect(websocket)
    
    # Buscar a câmera no banco
    from app.db.session import SessionLocal
    db = SessionLocal()
    try:
        camera = db.query(Camera).filter(Camera.id == camera_id).first()
        if not camera:
            await websocket.close(code=1008, reason="Camera not found")
            return
        stream_url = camera.stream_url
    finally:
        db.close()
    
    # Se stream_url for "0", usar webcam
    if stream_url == "0":
        stream_url = 0
    
    cap = cv2.VideoCapture(stream_url)
    
    try:
        while True:
            success, frame = cap.read()
            if not success:
                break
            
            # Fazer detecção com YOLO
            if model is not None:
                results = model(frame, conf=0.5)
                annotated_frame = results[0].plot()
                
                # Contar detecções
                detections = []
                if results[0].boxes:
                    for box in results[0].boxes:
                        detections.append({
                            "class": model.names[int(box.cls)],
                            "confidence": float(box.conf),
                            "bbox": box.xyxy[0].tolist()
                        })
            else:
                annotated_frame = frame
                detections = []
            
            # Converter frame para base64
            _, buffer = cv2.imencode('.jpg', annotated_frame)
            frame_base64 = base64.b64encode(buffer).decode('utf-8')
            
            # Enviar para o frontend
            await websocket.send_json({
                "camera_id": camera_id,
                "frame": frame_base64,
                "detections": detections,
                "detection_count": len(detections)
            })
            
            await asyncio.sleep(0.03)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"Error processing camera stream: {e}")
    finally:
        cap.release()
        manager.disconnect(websocket)

@router.get("/", response_model=List[CameraResponse])
async def get_cameras(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return db.query(Camera).all()

@router.post("/", response_model=CameraResponse)
async def add_camera(
    camera_data: CameraCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Verificar se já existe câmera com mesmo nome
    existing_camera = db.query(Camera).filter(Camera.name == camera_data.name).first()
    if existing_camera:
        raise HTTPException(status_code=400, detail="Camera with this name already exists")
    
    camera = Camera(
        name=camera_data.name,
        location=camera_data.location,
        stream_url=camera_data.stream_url
    )
    
    db.add(camera)
    db.commit()
    db.refresh(camera)
    
    return camera

@router.delete("/{camera_id}")
async def delete_camera(
    camera_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
    
    db.delete(camera)
    db.commit()
    
    return {"message": "Camera deleted successfully"}