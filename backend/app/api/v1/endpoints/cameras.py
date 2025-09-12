from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
import cv2
import asyncio
import base64
from ultralytics import YOLO

from app.db.session import get_db
from app.db.base import Camera, User
from app.core.security import get_current_user

router = APIRouter()

# Carregar o modelo YOLO
try:
    model = YOLO("app/ml/meu_modelo_atualizado.pt")
    print("✅ Modelo YOLO carregado com sucesso!")
    
    # Definir as classes específicas do seu modelo
    available_classes = [
        "person", "ear", "ear-mufs", "face", "face-guard", "face-mask",
        "foot", "tool", "glasses", "gloves", "helmet", "hands", "head",
        "medical-suit", "shoes", "safety-suit", "safety-vest"
    ]
    print(f"📋 Classes disponíveis: {available_classes}")
    
except Exception as e:
    print(f"❌ Erro ao carregar modelo: {e}")
    model = None
    available_classes = []

class CameraCreate(BaseModel):
    name: str
    location: str
    stream_url: str
    selected_labels: Optional[List[str]] = None

class CameraUpdate(BaseModel):
    name: Optional[str] = None
    location: Optional[str] = None
    stream_url: Optional[str] = None
    is_active: Optional[bool] = None
    selected_labels: Optional[List[str]] = None

class CameraResponse(BaseModel):
    id: int
    name: str
    location: str
    stream_url: str
    is_active: bool
    created_at: datetime
    selected_labels: List[str]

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
        selected_labels = camera.selected_labels or []
        
        # Mapear nomes das classes para IDs (baseado no seu YAML)
        class_name_to_id = {
            "person": 0, "ear": 1, "ear-mufs": 2, "face": 3, "face-guard": 4,
            "face-mask": 5, "foot": 6, "tool": 7, "glasses": 8, "gloves": 9,
            "helmet": 10, "hands": 11, "head": 12, "medical-suit": 13,
            "shoes": 14, "safety-suit": 15, "safety-vest": 16
        }
        
        # Se há rótulos selecionados, obter os IDs correspondentes
        if selected_labels:
            selected_class_ids = [class_name_to_id[label] for label in selected_labels if label in class_name_to_id]
        else:
            selected_class_ids = None
            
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
            
            # Fazer detecção com YOLO, filtrando pelas classes selecionadas
            if model is not None:
                # Aplicar filtro de classes se houver rótulos selecionados
                if selected_class_ids:
                    results = model(frame, conf=0.5, classes=selected_class_ids)
                else:
                    results = model(frame, conf=0.5)
                    
                annotated_frame = results[0].plot()
                
                # Contar detecções
                detections = []
                if results[0].boxes:
                    for box in results[0].boxes:
                        class_id = int(box.cls)
                        class_name = available_classes[class_id] if class_id < len(available_classes) else f"class_{class_id}"
                        detections.append({
                            "class": class_name,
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
                "detection_count": len(detections),
                "selected_labels": selected_labels
            })
            
            await asyncio.sleep(0.03)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"Error processing camera stream: {e}")
    finally:
        cap.release()
        manager.disconnect(websocket)

@router.get("/available-labels")
async def get_available_labels():
    """Endpoint para obter todas as classes disponíveis no modelo"""
    return {"available_labels": available_classes}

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
    
    # Validar os rótulos selecionados
    if camera_data.selected_labels:
        invalid_labels = [label for label in camera_data.selected_labels if label not in available_classes]
        if invalid_labels:
            raise HTTPException(
                status_code=400, 
                detail=f"Invalid labels: {invalid_labels}. Available labels: {available_classes}"
            )
    
    camera = Camera(
        name=camera_data.name,
        location=camera_data.location,
        stream_url=camera_data.stream_url,
        selected_labels=camera_data.selected_labels or []
    )
    
    db.add(camera)
    db.commit()
    db.refresh(camera)
    
    return camera

@router.put("/{camera_id}", response_model=CameraResponse)
async def update_camera(
    camera_id: int,
    camera_data: CameraUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
    
    # Atualizar campos se fornecidos
    if camera_data.name is not None:
        existing_camera = db.query(Camera).filter(
            Camera.name == camera_data.name, 
            Camera.id != camera_id
        ).first()
        if existing_camera:
            raise HTTPException(status_code=400, detail="Camera with this name already exists")
        camera.name = camera_data.name
    
    if camera_data.location is not None:
        camera.location = camera_data.location
        
    if camera_data.stream_url is not None:
        camera.stream_url = camera_data.stream_url
        
    if camera_data.is_active is not None:
        camera.is_active = camera_data.is_active
        
    # Validar e atualizar os rótulos selecionados
    if camera_data.selected_labels is not None:
        invalid_labels = [label for label in camera_data.selected_labels if label not in available_classes]
        if invalid_labels:
            raise HTTPException(
                status_code=400, 
                detail=f"Invalid labels: {invalid_labels}. Available labels: {available_classes}"
            )
        camera.selected_labels = camera_data.selected_labels
    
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