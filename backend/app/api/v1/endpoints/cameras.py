from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from pydantic import BaseModel, ConfigDict
from datetime import datetime
import asyncio
import base64

from app.db.session import get_db
from app.db.base import Camera, User
from app.core.security import get_current_user

router = APIRouter()

# --- Lazy singletons para evitar custo no import ---
_yolo_model = None
_available_classes = None


def get_model():
    """Carrega o YOLO somente na primeira chamada."""
    global _yolo_model
    if _yolo_model is None:
        from ultralytics import YOLO  # import pesado só quando precisar
        _yolo_model = YOLO("app/ml/meu_modelo_atualizado.pt")
        print("✅ YOLO carregado (lazy).")
    return _yolo_model


def import_cv2():
    """Importa OpenCV somente quando precisar."""
    import cv2
    return cv2


def get_available_classes() -> List[str]:
    """Retorna a lista de classes do modelo (pode ser fixa ou lida do modelo)."""
    global _available_classes
    if _available_classes is None:
        # Mantém a lista fixa (igual à sua original)
        _available_classes = [
            "person", "ear", "ear-mufs", "face", "face-guard", "face-mask",
            "foot", "tool", "glasses", "gloves", "helmet", "hands", "head",
            "medical-suit", "shoes", "safety-suit", "safety-vest"
        ]
        # Ou para ler do modelo no futuro:
        # names = getattr(get_model().model, "names", None) or getattr(get_model(), "names", None)
        # _available_classes = list(names.values()) if isinstance(names, dict) else (names or [])
        print(f"📋 Classes disponíveis: {_available_classes}")
    return _available_classes


# ---------- Schemas ----------
class CameraCreate(BaseModel):
    name: str
    location: str
    stream_url: str
    department_id: Optional[int] = None
    selected_labels: Optional[List[str]] = None


class CameraUpdate(BaseModel):
    name: Optional[str] = None
    location: Optional[str] = None
    stream_url: Optional[str] = None
    department_id: Optional[int] = None
    is_active: Optional[bool] = None
    selected_labels: Optional[List[str]] = None


class CameraResponse(BaseModel):
    id: int
    name: str
    location: str
    stream_url: str
    department_id: Optional[int] = None
    department: Optional[dict] = None
    is_active: bool
    created_at: datetime
    selected_labels: List[str]

    # Pydantic v2
    model_config = ConfigDict(from_attributes=True)


# ---------- WebSocket ----------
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

        # Mapeia nomes -> IDs (ajuste conforme seu treino/modelo)
        class_name_to_id = {
            "person": 0, "ear": 1, "ear-mufs": 2, "face": 3, "face-guard": 4,
            "face-mask": 5, "foot": 6, "tool": 7, "glasses": 8, "gloves": 9,
            "helmet": 10, "hands": 11, "head": 12, "medical-suit": 13,
            "shoes": 14, "safety-suit": 15, "safety-vest": 16
        }

        selected_class_ids = (
            [class_name_to_id[lbl] for lbl in selected_labels if lbl in class_name_to_id]
            if selected_labels else None
        )
    finally:
        db.close()

    # Webcam local caso venha "0"
    if stream_url == "0":
        stream_url = 0

    # Lazy imports e objetos
    cv2 = import_cv2()
    model = get_model()
    available_classes = get_available_classes()

    cap = cv2.VideoCapture(stream_url)

    try:
        while True:
            success, frame = cap.read()
            if not success:
                break

            detections = []
            annotated_frame = frame

            if model is not None:
                try:
                    if selected_class_ids:
                        results = model(frame, conf=0.5, classes=selected_class_ids)
                    else:
                        results = model(frame, conf=0.5)

                    res0 = results[0]
                    annotated_frame = res0.plot()

                    if getattr(res0, "boxes", None):
                        for box in res0.boxes:
                            class_id = int(box.cls)
                            class_name = (
                                available_classes[class_id]
                                if 0 <= class_id < len(available_classes)
                                else f"class_{class_id}"
                            )
                            detections.append({
                                "class": class_name,
                                "confidence": float(box.conf),
                                "bbox": box.xyxy[0].tolist()
                            })
                except Exception as e:
                    # Se algo der ruim na inferência, loga e segue com frame “cru”
                    print(f"[YOLO] Erro na inferência: {e}")

            # Frame -> base64
            ok, buffer = cv2.imencode(".jpg", annotated_frame)
            if not ok:
                # fallback se a codificação falhar
                ok, buffer = cv2.imencode(".jpg", frame)

            frame_base64 = base64.b64encode(buffer).decode("utf-8")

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
        print(f"[WS] Error processing camera stream: {e}")
    finally:
        try:
            cap.release()
        except Exception:
            pass
        manager.disconnect(websocket)


# ---------- REST ----------
@router.get("/available-labels")
async def get_available_labels():
    """Endpoint para obter todas as classes disponíveis no modelo"""
    return {"available_labels": get_available_classes()}


@router.get("/", response_model=List[CameraResponse])
async def get_cameras(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    cameras = db.query(Camera).options(joinedload(Camera.department)).all()
    
    # Prepare response with department info
    result = []
    for camera in cameras:
        camera_dict = {
            "id": camera.id,
            "name": camera.name,
            "location": camera.location,
            "stream_url": camera.stream_url,
            "department_id": camera.department_id,
            "department": {
                "id": camera.department.id,
                "nome": camera.department.nome
            } if camera.department else None,
            "is_active": camera.is_active,
            "created_at": camera.created_at,
            "selected_labels": camera.selected_labels or []
        }
        result.append(camera_dict)
    
    return result


@router.get("/{camera_id}", response_model=CameraResponse)
async def get_camera(
    camera_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    camera = db.query(Camera).options(joinedload(Camera.department)).filter(Camera.id == camera_id).first()
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
    
    return {
        "id": camera.id,
        "name": camera.name,
        "location": camera.location,
        "stream_url": camera.stream_url,
        "department_id": camera.department_id,
        "department": {
            "id": camera.department.id,
            "nome": camera.department.nome
        } if camera.department else None,
        "is_active": camera.is_active,
        "created_at": camera.created_at,
        "selected_labels": camera.selected_labels or []
    }


@router.post("/", response_model=CameraResponse)
async def add_camera(
    camera_data: CameraCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")

    # nome único
    if db.query(Camera).filter(Camera.name == camera_data.name).first():
        raise HTTPException(status_code=400, detail="Camera with this name already exists")

    # validar labels
    labels_ok = set(get_available_classes())
    if camera_data.selected_labels:
        invalid = [lbl for lbl in camera_data.selected_labels if lbl not in labels_ok]
        if invalid:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid labels: {invalid}. Available labels: {sorted(labels_ok)}"
            )

    camera = Camera(
        name=camera_data.name,
        location=camera_data.location,
        stream_url=camera_data.stream_url,
        department_id=camera_data.department_id,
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

    # nome único (se alterar)
    if camera_data.name is not None:
        exists = db.query(Camera).filter(
            Camera.name == camera_data.name,
            Camera.id != camera_id
        ).first()
        if exists:
            raise HTTPException(status_code=400, detail="Camera with this name already exists")
        camera.name = camera_data.name

    if camera_data.location is not None:
        camera.location = camera_data.location

    if camera_data.stream_url is not None:
        camera.stream_url = camera_data.stream_url

    if camera_data.department_id is not None:
        camera.department_id = camera_data.department_id

    if camera_data.is_active is not None:
        camera.is_active = camera_data.is_active

    # validar/atualizar labels
    if camera_data.selected_labels is not None:
        labels_ok = set(get_available_classes())
        invalid = [lbl for lbl in camera_data.selected_labels if lbl not in labels_ok]
        if invalid:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid labels: {invalid}. Available labels: {sorted(labels_ok)}"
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
