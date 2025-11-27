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
import requests

from app.db.session import get_db
from app.db.base import Camera, User
from app.core.security import get_current_user

router = APIRouter()

# --- Telegram Alert System ---
def _send_telegram_sync(bot_token: str, chat_id: str, message: str, photo_data: Optional[str] = None):
    """Envia mensagem e/ou foto para o Telegram de forma síncrona com retry."""
    max_retries = 3
    timeout_seconds = 30  # Timeout de 1 minuto para garantir envio
    
    for attempt in range(1, max_retries + 1):
        try:
            if photo_data:
                # Enviar foto com legenda
                url = f"https://api.telegram.org/bot{bot_token}/sendPhoto"
                # Converter base64 para bytes
                photo_bytes = base64.b64decode(photo_data)
                files = {'photo': ('frame.jpg', photo_bytes, 'image/jpeg')}
                data = {'chat_id': chat_id, 'caption': message}
                response = requests.post(url, files=files, data=data, timeout=timeout_seconds)
            else:
                # Enviar apenas mensagem
                url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
                data = {'chat_id': chat_id, 'text': message}
                response = requests.post(url, data=data, timeout=timeout_seconds)
            
            if response.status_code == 200:
                print(f"[TELEGRAM] ✅ Alerta enviado com sucesso (tentativa {attempt}/{max_retries})")
                return
            else:
                print(f"[TELEGRAM] ❌ Erro ao enviar alerta (tentativa {attempt}/{max_retries}): {response.status_code} - {response.text}")
                if attempt < max_retries:
                    time.sleep(2)  # Aguarda 2 segundos antes de tentar novamente
        except requests.exceptions.Timeout:
            print(f"[TELEGRAM] ⏱️ Timeout na tentativa {attempt}/{max_retries}")
            if attempt < max_retries:
                print(f"[TELEGRAM] 🔄 Tentando novamente em 2 segundos...")
                time.sleep(2)
            else:
                print(f"[TELEGRAM] ❌ Todas as tentativas falharam por timeout")
        except Exception as e:
            print(f"[TELEGRAM] ❌ Erro na requisição (tentativa {attempt}/{max_retries}): {e}")
            if attempt < max_retries:
                time.sleep(2)

# --- Lazy singletons para evitar custo no import ---
_yolo_model = None
_available_classes = None


# Thread pool global para processar frames em paralelo sem travar o event loop
MAX_INFERENCE_WORKERS = max(1, int(os.getenv("CAMERA_INFERENCE_WORKERS", os.cpu_count() or 4)))
INFERENCE_EXECUTOR = ThreadPoolExecutor(max_workers=MAX_INFERENCE_WORKERS)
atexit.register(lambda: INFERENCE_EXECUTOR.shutdown(wait=False))

# Cache do modelo para warmup
_model_warmup_done = False

def get_model():
    """Carrega o YOLO somente na primeira chamada."""
    global _yolo_model
    if _yolo_model is None:
        print("[YOLO] Iniciando carregamento do modelo...")
        start_time = time.time()
        try:
            from ultralytics import YOLO  # import pesado só quando precisar
            _yolo_model = YOLO("app/ml/meu_modelo_atualizado.pt")
            load_time = time.time() - start_time
            print(f"✅ YOLO carregado em {load_time:.2f}s")
        except Exception as e:
            print(f"❌ Erro ao carregar YOLO: {e}")
            raise
    return _yolo_model

def warmup_model():
    """Pre-aquece o modelo YOLO na inicialização para reduzir latência da primeira inferência."""
    global _model_warmup_done
    if not _model_warmup_done:
        try:
            print("[YOLO] Executando warmup do modelo...")
            import numpy as np
            model = get_model()
            # Frame dummy para warmup
            dummy_frame = np.zeros((480, 640, 3), dtype=np.uint8)
            model(dummy_frame, conf=0.5)
            _model_warmup_done = True
            print("✅ YOLO warmup concluído")
        except Exception as e:
            print(f"⚠️ Falha no warmup do YOLO: {e}")

# Executar warmup na inicialização do módulo
warmup_model()


def _read_float_env(name: str, default: float) -> float:
    value = os.getenv(name)
    if value is None:
        return float(default)
    try:
        return float(value)
    except (TypeError, ValueError):
        return float(default)


def _read_int_env(name: str, default: int) -> int:
    value = os.getenv(name)
    if value is None:
        return default
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


# Changed to 1/30 FPS (every 30 seconds) for efficiency - process photos at intervals instead of continuous AI
TARGET_INFERENCE_FPS = max(0.0, _read_float_env("CAMERA_TARGET_FPS", 1.0/60.0))
# Inference interval (seconds) - default 60s (one inference per minute)
INFERENCE_INTERVAL_SECONDS = _read_float_env("CAMERA_INFERENCE_INTERVAL_SECONDS", 60.0)
# Minimum sleep to respect target FPS when running inference
MIN_INFERENCE_INTERVAL = (1.0 / TARGET_INFERENCE_FPS) if TARGET_INFERENCE_FPS > 0 else 0.0
FRAME_SKIP_CYCLES = max(0, _read_int_env("CAMERA_FRAME_SKIP", 0))
MAX_FRAME_WIDTH = max(0, _read_int_env("CAMERA_MAX_FRAME_WIDTH", 960))


def maybe_resize_frame(frame, cv2_module):
    if frame is None or not MAX_FRAME_WIDTH:
        return frame

    height, width = frame.shape[:2]
    if width <= MAX_FRAME_WIDTH:
        return frame

    scale = MAX_FRAME_WIDTH / float(width)
    resized_height = max(1, int(height * scale))
    return cv2_module.resize(frame, (MAX_FRAME_WIDTH, resized_height))


def capture_and_process_frame(cap, cv2, model, selected_class_ids, available_classes):
    success, frame = cap.read()
    if not success or frame is None:
        return False, None, []

    frame = maybe_resize_frame(frame, cv2)
    # Run inference but keep the original (non-annotated) frame for UI
    annotated_frame, detections = run_yolo_inference(
        model,
        frame,
        selected_class_ids,
        available_classes
    )

    # Encode the original frame (not the annotated one) so the UI shows the raw camera image
    ok, buffer = cv2.imencode(".jpg", frame)
    if not ok or buffer is None:
        # fallback to annotated frame if original can't be encoded
        ok, buffer = cv2.imencode(".jpg", annotated_frame)
    if not ok or buffer is None:
        raise RuntimeError("Falha ao codificar frame da câmera para JPEG")

    frame_base64 = base64.b64encode(buffer).decode("utf-8")
    return True, frame_base64, detections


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
        inference_start = time.time()
        if selected_class_ids:
            results = model(frame, conf=0.5, classes=selected_class_ids)
        else:
            results = model(frame, conf=0.5)
        
        inference_time = time.time() - inference_start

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
        
        if len(detections) > 0 or inference_time > 0.5:  # Log apenas quando há detecções ou demora muito
            print(f"[YOLO] Inferência: {inference_time:.3f}s, {len(detections)} detecções")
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


def _configure_capture_buffer(cv2_module, capture):
    if capture is None:
        return capture
    try:
        if hasattr(cv2_module, "CAP_PROP_BUFFERSIZE"):
            capture.set(cv2_module.CAP_PROP_BUFFERSIZE, 1)
    except Exception:
        pass
    return capture


def open_video_capture(cv2, source):
    """Abre o VideoCapture com heurísticas para diferentes tipos de fonte."""
    if source is None:
        return None

    if isinstance(source, str):
        lower = source.lower()
        if lower.startswith("rtsp") or lower.startswith("http"):
            cap = cv2.VideoCapture(source, cv2.CAP_FFMPEG)
            if cap is not None and cap.isOpened():
                return _configure_capture_buffer(cv2, cap)
        return _configure_capture_buffer(cv2, cv2.VideoCapture(source))

    if isinstance(source, int):
        # Preferir CAP_DSHOW no Windows para webcams locais
        cap = cv2.VideoCapture(source, cv2.CAP_DSHOW)
        if cap is not None and cap.isOpened():
            return _configure_capture_buffer(cv2, cap)
        return _configure_capture_buffer(cv2, cv2.VideoCapture(source))

    return _configure_capture_buffer(cv2, cv2.VideoCapture(source))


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
    try:
        await manager.connect(websocket)
        print(f"[WS] Cliente conectado na câmera {camera_id}")
    except Exception as e:
        print(f"[WS] Erro ao aceitar conexão: {e}")
        return

    # Buscar a câmera no banco
    from app.db.session import SessionLocal
    db = SessionLocal()
    try:
        camera = db.query(Camera).filter(Camera.id == camera_id).first()
        if not camera:
            print(f"[WS] Câmera {camera_id} não encontrada no banco")
            await websocket.close(code=1008, reason="Camera not found")
            return

        stream_url_raw = camera.stream_url
        selected_labels = list(camera.selected_labels or [])
        print(f"[WS] Câmera {camera_id} configurada: {stream_url_raw}, labels: {selected_labels}")
    except Exception as e:
        print(f"[WS] Erro ao buscar câmera {camera_id}: {e}")
        await websocket.close(code=1011, reason="Database error")
        return
    finally:
        db.close()

    # Normaliza a origem do stream para suportar webcams locais e URLs remotas
    stream_source, _stream_metadata = resolve_stream_source(stream_url_raw)
    print(f"[WS] Stream source para câmera {camera_id}: {stream_source}")

    # Lazy imports e objetos
    try:
        cv2 = import_cv2()
        model = get_model()
        available_classes = get_available_classes()
        class_name_to_id = {name: idx for idx, name in enumerate(available_classes)}
        print(f"[WS] YOLO inicializado para câmera {camera_id}")
    except Exception as e:
        print(f"[WS] Erro ao inicializar YOLO: {e}")
        await websocket.send_json({
            "camera_id": camera_id,
            "frame": None,
            "detections": [],
            "detection_count": 0,
            "selected_labels": selected_labels,
            "error": "Erro ao inicializar o modelo de IA."
        })
        return

    selected_class_ids_list = map_labels_to_ids(selected_labels, class_name_to_id)
    selected_class_ids = selected_class_ids_list if selected_class_ids_list else None

    cap = open_video_capture(cv2, stream_source)
    if cap is None or not cap.isOpened():
        print(f"[WS] Falha ao abrir stream da câmera {camera_id}: {stream_source}")
        await websocket.send_json({
            "camera_id": camera_id,
            "frame": None,
            "detections": [],
            "detection_count": 0,
            "selected_labels": selected_labels,
            "error": "Falha ao abrir o stream da câmera. Verifique a conexão."
        })
        return
    
    print(f"[WS] Stream da câmera {camera_id} aberto com sucesso")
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
    frame_sequence = 0
    last_inference_ts = 0.0
    
    # --- Alert System Variables ---
    alert_consecutive_count = 0
    last_alert_ts = 0.0
    ALERT_COOLDOWN_SECONDS = 300  # 5 minutos entre alertas da mesma câmera
    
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

            frame_sequence += 1
            if FRAME_SKIP_CYCLES and (frame_sequence % (FRAME_SKIP_CYCLES + 1)) != 1:
                await asyncio.sleep(0.005)
                continue

            now_ts = time.time()
            elapsed_since_last = now_ts - last_inference_ts

            # Decide whether to run heavy inference or a lightweight capture
            if elapsed_since_last >= INFERENCE_INTERVAL_SECONDS:
                # Run expensive inference in executor
                if MIN_INFERENCE_INTERVAL > 0:
                    # ensure we respect the min inference FPS spacing
                    wait = max(0.0, MIN_INFERENCE_INTERVAL - (time.time() - last_inference_ts))
                    if wait > 0:
                        await asyncio.sleep(wait)

                success, frame_base64, detections = await loop.run_in_executor(
                    INFERENCE_EXECUTOR,
                    capture_and_process_frame,
                    cap,
                    cv2,
                    model,
                    selected_class_ids,
                    available_classes
                )
                if success:
                    last_inference_ts = time.time()
            else:
                # Lightweight: just read a frame and send it without running the model
                try:
                    success, frame = cap.read()
                except Exception:
                    success = False
                    frame = None

                if not success or frame is None:
                    consecutive_read_failures += 1
                    print(f"[WS] Falha na captura leve da câmera {camera_id} (tentativa {consecutive_read_failures})")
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
                frame = maybe_resize_frame(frame, cv2)
                ok, buffer = cv2.imencode('.jpg', frame)
                if ok and buffer is not None:
                    frame_base64 = base64.b64encode(buffer).decode('utf-8')
                else:
                    frame_base64 = None
                detections = []
            if not success:
                consecutive_read_failures += 1
                print(f"[WS] Falha na captura da câmera {camera_id} (tentativa {consecutive_read_failures})")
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

            # --- ALERT LOGIC: Check for violations ---
            if detections and selected_labels:
                # Check if person detected without required EPI
                person_detected = any(d["class"] == "person" for d in detections)
                detected_classes = {d["class"] for d in detections}
                
                if person_detected:
                    # Check if all required labels are present
                    missing_labels = set(selected_labels) - detected_classes
                    
                    if missing_labels:
                        alert_consecutive_count += 1
                        print(f"[ALERT] 🚨 Detecção {alert_consecutive_count}/2 - Pessoa sem EPI: {missing_labels}")
                        
                        # Send alert after 2 consecutive detections
                        if alert_consecutive_count >= 2:
                            now = time.time()
                            if now - last_alert_ts >= ALERT_COOLDOWN_SECONDS:
                                # Send Telegram alert
                                alert_message = f"""🚨 ALERTA DE SEGURANÇA 🚨

📍 Local: {camera.name}
🏢 Departamento: {camera.location}
⏰ Horário: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}

⚠️ VIOLAÇÃO DETECTADA:
Pessoa detectada sem os seguintes EPIs obrigatórios:
{', '.join(missing_labels)}

📊 Detecções consecutivas: {alert_consecutive_count}
"""
                                
                                # Save alert to database
                                try:
                                    with SessionLocal() as alert_db:
                                        from app.db.base import Alert
                                        new_alert = Alert(
                                            camera_id=camera_id,
                                            alert_type="EPI_VIOLATION",
                                            description=f"Pessoa detectada sem EPIs obrigatórios: {', '.join(missing_labels)}",
                                            timestamp=datetime.now(),
                                            is_resolved=False
                                        )
                                        alert_db.add(new_alert)
                                        alert_db.commit()
                                        print(f"[ALERT] 💾 Alerta salvo no banco de dados (ID: {new_alert.id})")
                                except Exception as db_err:
                                    print(f"[ALERT] ❌ Erro ao salvar alerta no banco: {db_err}")
                                
                                # Get Telegram config from environment
                                bot_token = os.getenv("TELEGRAM_BOT_TOKEN")
                                chat_id = os.getenv("TELEGRAM_CHAT_ID")
                                
                                if bot_token and chat_id and frame_base64:
                                    print(f"[ALERT] 📤 Enviando alerta para Telegram...")
                                    await loop.run_in_executor(
                                        INFERENCE_EXECUTOR,
                                        _send_telegram_sync,
                                        bot_token,
                                        chat_id,
                                        alert_message,
                                        frame_base64
                                    )
                                    last_alert_ts = now
                                    alert_consecutive_count = 0  # Reset counter after alert
                                else:
                                    print(f"[ALERT] ⚠️ Configuração do Telegram incompleta ou sem frame")
                            else:
                                print(f"[ALERT] ⏳ Cooldown ativo, próximo alerta em {int(ALERT_COOLDOWN_SECONDS - (now - last_alert_ts))}s")
                    else:
                        # Person has all required EPI, reset counter
                        if alert_consecutive_count > 0:
                            print(f"[ALERT] ✅ Pessoa com EPI completo detectada, contador resetado")
                            alert_consecutive_count = 0
                else:
                    # No person detected, reset counter
                    if alert_consecutive_count > 0:
                        print(f"[ALERT] 👤 Nenhuma pessoa detectada, contador resetado")
                        alert_consecutive_count = 0

            await websocket.send_json({
                "camera_id": camera_id,
                "frame": frame_base64,
                "detections": detections,
                "detection_count": len(detections),
                "last_inference_at": (datetime.utcfromtimestamp(last_inference_ts).isoformat() + 'Z') if last_inference_ts else None,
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
    query = db.query(Camera).options(joinedload(Camera.department))

    if current_user.role != "admin":
        user_with_departments = (
            db.query(User)
            .options(joinedload(User.departamentos))
            .filter(User.id == current_user.id)
            .first()
        )
        user_departments = [dept.id for dept in user_with_departments.departamentos] if user_with_departments else []
        if not user_departments:
            return []
        query = query.filter(Camera.department_id.in_(user_departments))

    cameras = query.all()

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

    if current_user.role != "admin":
        user_with_departments = (
            db.query(User)
            .options(joinedload(User.departamentos))
            .filter(User.id == current_user.id)
            .first()
        )
        user_departments = {dept.id for dept in user_with_departments.departamentos} if user_with_departments else set()
        if not user_departments or camera.department_id not in user_departments:
            raise HTTPException(status_code=403, detail="Camera not available for this user")
    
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
