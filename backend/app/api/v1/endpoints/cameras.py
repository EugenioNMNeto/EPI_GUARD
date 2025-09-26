from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional, Tuple
from pydantic import BaseModel, ConfigDict
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor
import os
import asyncio
import base64
import time
import atexit

from app.db.session import get_db
from app.db.base import Camera, User
from app.core.security import get_current_user

router = APIRouter()

# --- Lazy singletons para evitar custo no import ---
_yolo_model = None
_available_classes = None


# Thread pool global para processar frames em paralelo sem travar o event loop
MAX_INFERENCE_WORKERS = max(1, int(os.getenv("CAMERA_INFERENCE_WORKERS", os.cpu_count() or 4)))
INFERENCE_EXECUTOR = ThreadPoolExecutor(max_workers=MAX_INFERENCE_WORKERS)
atexit.register(lambda: INFERENCE_EXECUTOR.shutdown(wait=False))


def capture_and_process_frame(cap, cv2, model, selected_class_ids, available_classes):
    success, frame = cap.read()
    if not success or frame is None:
        return False, None, []

    annotated_frame, detections = run_yolo_inference(
        model,
        frame,
        selected_class_ids,
        available_classes
    )

    ok, buffer = cv2.imencode(".jpg", annotated_frame)
    if not ok:
        ok, buffer = cv2.imencode(".jpg", frame)
    if not ok or buffer is None:
        raise RuntimeError("Falha ao codificar frame da câmera para JPEG")

    frame_base64 = base64.b64encode(buffer).decode("utf-8")
    return True, frame_base64, detections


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


def run_yolo_inference(model, frame, selected_class_ids, available_classes) -> Tuple[object, list]:
    """Executa a inferência do YOLO em outra thread para não bloquear o loop principal."""
    detections = []
    annotated_frame = frame

    if model is None:
        return annotated_frame, detections

    try:
        if selected_class_ids:
            results = model(frame, conf=0.5, classes=selected_class_ids)
        else:
            results = model(frame, conf=0.5)

        res0 = results[0]
        annotated_frame = res0.plot()

        boxes = getattr(res0, "boxes", None)
        if boxes:
            for box in boxes:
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
    except Exception as exc:  # noqa: BLE001
        print(f"[YOLO] Erro na inferência: {exc}")
        annotated_frame = frame
        detections = []

    return annotated_frame, detections


def get_available_classes() -> List[str]:
    """Retorna a lista de classes disponíveis diretamente do modelo."""
    global _available_classes
    if _available_classes is None:
        model = get_model()
        names = (
            getattr(getattr(model, "model", None), "names", None)
            or getattr(model, "names", None)
        )

        if isinstance(names, dict):
            _available_classes = [names[idx] for idx in sorted(names.keys())]
        elif isinstance(names, (list, tuple)):
            _available_classes = list(names)
        else:
            # Fallback para lista conhecida caso o modelo não exponha os nomes
            _available_classes = [
                "person", "ear", "ear-mufs", "face", "face-guard", "face-mask",
                "foot", "tool", "glasses", "gloves", "helmet", "hands", "head",
                "medical-suit", "shoes", "safety-suit", "safety-vest"
            ]

        print(f"📋 Classes disponíveis: {_available_classes}")

    return _available_classes


def map_labels_to_ids(labels: List[str], name_to_id: dict[str, int]) -> List[int]:
    """Converte nomes de classes em IDs do modelo, emitindo log para labels desconhecidos."""
    if not labels:
        return []

    matched: List[int] = []
    missing: List[str] = []
    for label in labels:
        class_id = name_to_id.get(label)
        if class_id is None:
            missing.append(label)
            continue
        matched.append(class_id)

    if missing:
        print(f"[YOLO] Labels não reconhecidos pelo modelo: {missing}")

    return matched


def resolve_stream_source(stream_url_raw: Optional[str]):
    """Normaliza a origem do stream, suportando câmeras locais com prefixos personalizados."""
    metadata: dict[str, Optional[str]] = {}

    if not stream_url_raw:
        return None, metadata

    normalized = stream_url_raw.strip()

    if normalized.startswith("local:"):
        metadata["type"] = "local"
        remainder = normalized.split(":", 1)[1]
        index_part, device_part = (remainder.split("|", 1) + [None])[:2]
        try:
            index_value = int(index_part)
        except (TypeError, ValueError):
            index_value = 0
        metadata["device_id"] = device_part
        return index_value, metadata

    if normalized.startswith("device:"):
        metadata["type"] = "legacy-device"
        device_part = normalized.split(":", 1)[1] or None
        metadata["device_id"] = device_part
        digits = "".join(ch for ch in device_part or "" if ch.isdigit())
        if digits:
            try:
                return int(digits), metadata
            except ValueError:
                pass
        print("[YOLO] Prefixo device: detectado; usando webcam padrão (0).")
        return 0, metadata

    if normalized.isdigit():
        metadata["type"] = "legacy-index"
        return int(normalized), metadata

    metadata["type"] = "network"
    return normalized, metadata


def open_video_capture(cv2, source):
    """Abre o VideoCapture com heurísticas para diferentes tipos de fonte."""
    if source is None:
        return None

    if isinstance(source, str):
        lower = source.lower()
        if lower.startswith("rtsp") or lower.startswith("http"):
            cap = cv2.VideoCapture(source, cv2.CAP_FFMPEG)
            if cap is not None and cap.isOpened():
                return cap
        return cv2.VideoCapture(source)

    if isinstance(source, int):
        # Preferir CAP_DSHOW no Windows para webcams locais
        cap = cv2.VideoCapture(source, cv2.CAP_DSHOW)
        if cap is not None and cap.isOpened():
            return cap
        return cv2.VideoCapture(source)

    return cv2.VideoCapture(source)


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

        stream_url_raw = camera.stream_url
        selected_labels = list(camera.selected_labels or [])
    finally:
        db.close()

    # Normaliza a origem do stream para suportar webcams locais e URLs remotas
    stream_source, _stream_metadata = resolve_stream_source(stream_url_raw)

    # Lazy imports e objetos
    cv2 = import_cv2()
    model = get_model()
    available_classes = get_available_classes()
    class_name_to_id = {name: idx for idx, name in enumerate(available_classes)}

    selected_class_ids_list = map_labels_to_ids(selected_labels, class_name_to_id)
    selected_class_ids = selected_class_ids_list if selected_class_ids_list else None

    cap = open_video_capture(cv2, stream_source)
    if cap is None or not cap.isOpened():
        await websocket.send_json({
            "camera_id": camera_id,
            "frame": None,
            "detections": [],
            "detection_count": 0,
            "selected_labels": selected_labels,
            "error": "Falha ao abrir o stream da câmera. Verifique a conexão."
        })
        return
    loop = asyncio.get_running_loop()
    CONFIG_REFRESH_SECONDS = 3
    next_config_refresh = time.time() + CONFIG_REFRESH_SECONDS
    consecutive_read_failures = 0

    try:
        while True:
            # Verifica se houve atualização recente na configuração da câmera
            now = time.time()
            if now >= next_config_refresh:
                with SessionLocal() as refresh_db:
                    updated_camera = refresh_db.query(Camera).filter(Camera.id == camera_id).first()
                    if not updated_camera:
                        await websocket.close(code=1008, reason="Camera not found")
                        break

                    if updated_camera.stream_url != stream_url_raw:
                        stream_url_raw = updated_camera.stream_url
                        stream_source, _stream_metadata = resolve_stream_source(stream_url_raw)
                        cap.release()
                        cap = open_video_capture(cv2, stream_source)
                        if cap is None or not cap.isOpened():
                            await websocket.send_json({
                                "camera_id": camera_id,
                                "frame": None,
                                "detections": [],
                                "detection_count": 0,
                                "selected_labels": selected_labels,
                                "error": "Não foi possível atualizar o stream da câmera."
                            })
                            break
                        print(f"[YOLO] Stream da câmera {camera_id} atualizado para: {stream_url_raw}")

                    if (updated_camera.selected_labels or []) != selected_labels:
                        selected_labels = list(updated_camera.selected_labels or [])
                        selected_class_ids_list = map_labels_to_ids(selected_labels, class_name_to_id)
                        selected_class_ids = selected_class_ids_list if selected_class_ids_list else None
                        print(f"[YOLO] Filtros da câmera {camera_id} atualizados: {selected_labels}")

                next_config_refresh = now + CONFIG_REFRESH_SECONDS

            success, frame_base64, detections = await loop.run_in_executor(
                INFERENCE_EXECUTOR,
                capture_and_process_frame,
                cap,
                cv2,
                model,
                selected_class_ids,
                available_classes
            )
            if not success:
                consecutive_read_failures += 1
                if consecutive_read_failures > 5:
                    await websocket.send_json({
                        "camera_id": camera_id,
                        "frame": None,
                        "detections": [],
                        "detection_count": 0,
                        "selected_labels": selected_labels,
                        "error": "Stream da câmera temporariamente indisponível."
                    })
                    break
                await asyncio.sleep(0.1)
                continue

            consecutive_read_failures = 0

            await websocket.send_json({
                "camera_id": camera_id,
                "frame": frame_base64,
                "detections": detections,
                "detection_count": len(detections),
                "selected_labels": selected_labels,
                "error": None
            })

            await asyncio.sleep(0.03)

    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"[WS] Error processing camera stream: {e}")
        try:
            await websocket.send_json({
                "camera_id": camera_id,
                "frame": None,
                "detections": [],
                "detection_count": 0,
                "selected_labels": selected_labels,
                "error": "Erro interno ao processar o stream da câmera."
            })
        except Exception:
            pass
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
