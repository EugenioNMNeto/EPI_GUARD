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
from app.db.base import Camera, User, Alert
from app.core.security import get_current_user

router = APIRouter()

# --- Lazy singletons para evitar custo no import ---
_yolo_model = None
_available_classes = None


# Thread pool global para processar frames em paralelo sem travar o event loop
MAX_INFERENCE_WORKERS = max(1, int(os.getenv("CAMERA_INFERENCE_WORKERS", os.cpu_count() or 4)))
INFERENCE_EXECUTOR = ThreadPoolExecutor(max_workers=MAX_INFERENCE_WORKERS)
atexit.register(lambda: INFERENCE_EXECUTOR.shutdown(wait=False))

# Cache do modelo para warmup
_model_warmup_done = False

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
INFERENCE_INTERVAL_SECONDS = _read_float_env("CAMERA_INFERENCE_INTERVAL_SECONDS", 30.0)  # Temporariamente 30s para teste
# Minimum sleep to respect target FPS when running inference
MIN_INFERENCE_INTERVAL = (1.0 / TARGET_INFERENCE_FPS) if TARGET_INFERENCE_FPS > 0 else 0.0
FRAME_SKIP_CYCLES = max(0, _read_int_env("CAMERA_FRAME_SKIP", 0))
MAX_FRAME_WIDTH = max(0, _read_int_env("CAMERA_MAX_FRAME_WIDTH", 960))
# Cooldown entre alertas por câmera (segundos) para evitar spam
ALERT_COOLDOWN_SECONDS = _read_float_env("CAMERA_ALERT_COOLDOWN_SECONDS", 60.0)
# Labels padrão que representam EPI (caso a câmera não tenha selected_labels)
DEFAULT_REQUIRED_EPI_LABELS = set([
    "helmet", "helmet-1", "hardhat", "safety-vest", "safety_vest", "face-mask",
    "face_mask", "gloves", "glasses", "safety-suit"
])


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


def _send_telegram_sync(message: str, image_base64: str = None):
    """Envia uma mensagem para o bot do Telegram de forma síncrona (chamada em executor)."""
    try:
        import os
        import requests
        import base64
        import tempfile

        token = os.getenv("TELEGRAM_BOT_TOKEN")
        chat_id = os.getenv("TELEGRAM_CHAT_ID")
        if not token or not chat_id:
            print("[Telegram] TELEGRAM_BOT_TOKEN ou TELEGRAM_CHAT_ID não configurados; pulando envio de alerta")
            return

        url = f"https://api.telegram.org/bot{token}/sendMessage"
        payload = {
            "chat_id": chat_id,
            "text": message,
            "parse_mode": "Markdown"
        }

        # Se houver imagem, enviar foto junto
        if image_base64:
            try:
                # Decodificar base64 para bytes
                image_data = base64.b64decode(image_base64.split(',')[1] if ',' in image_base64 else image_base64)
                
                # Criar arquivo temporário
                with tempfile.NamedTemporaryFile(suffix='.jpg', delete=False) as temp_file:
                    temp_file.write(image_data)
                    temp_file_path = temp_file.name
                
                # Enviar foto
                photo_url = f"https://api.telegram.org/bot{token}/sendPhoto"
                with open(temp_file_path, 'rb') as photo_file:
                    files = {'photo': photo_file}
                    data = {
                        'chat_id': chat_id,
                        'caption': message,
                        'parse_mode': 'Markdown'
                    }
                    resp = requests.post(photo_url, files=files, data=data, timeout=10)
                
                # Limpar arquivo temporário
                import os
                os.unlink(temp_file_path)
                
                if not resp.ok:
                    print(f"[Telegram] Falha ao enviar foto: {resp.status_code} - {resp.text}")
                    # Fallback: enviar apenas mensagem
                    resp = requests.post(url, json=payload, timeout=10)
            except Exception as img_e:
                print(f"[Telegram] Erro ao enviar foto: {img_e}; enviando apenas mensagem")
                resp = requests.post(url, json=payload, timeout=10)
        else:
            resp = requests.post(url, json=payload, timeout=10)

        if not resp.ok:
            print(f"[Telegram] Falha ao enviar mensagem: {resp.status_code} - {resp.text}")
    except Exception as e:
        print(f"[Telegram] Erro ao enviar mensagem: {e}")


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
    # Timestamp do último alerta enviado por essa conexão (evita spam por câmera)
    last_alert_sent_ts = 0.0
    # Contador de inferências pesadas consecutivas onde foi observado pessoa sem EPI
    consecutive_no_epi = 0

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
                    # ---- nova lógica: alertar SOMENTE se houver pessoa sem EPI em 2 inferências pesadas consecutivas ----
                    try:
                        # Verificar se a câmera tem selected_labels configurados
                        if not selected_labels:
                            print(f"[ALERT] Câmera {camera_id} não tem selected_labels configurados; pulando verificação de EPI")
                        else:
                            # Garantir que "person" está nos selected_labels
                            if "person" not in selected_labels:
                                print(f"[ALERT] Câmera {camera_id} não tem 'person' nos selected_labels; pulando verificação")
                            else:
                                # Labels de EPI são todos os selected_labels exceto "person"
                                epi_labels = [label for label in selected_labels if label != "person"]

                                det_names = [str(d.get('class', '')).lower() for d in detections]
                                print(f"[DEBUG] Detecções na câmera {camera_id}: {det_names}")
                                print(f"[DEBUG] Selected labels: {selected_labels}")
                                print(f"[DEBUG] EPI labels a verificar: {epi_labels}")

                                # detectar presença de pessoa
                                detected_person = any('person' in name for name in det_names)
                                print(f"[DEBUG] Pessoa detectada: {detected_person}")

                                # detectar presença de TODOS os EPI requeridos
                                detected_all_epi = all(any(epi.lower() in name for name in det_names) for epi in epi_labels) if epi_labels else True
                                print(f"[DEBUG] Todos EPI detectados: {detected_all_epi}")

                                if detected_person and not detected_all_epi:
                                    consecutive_no_epi += 1
                                    print(f"[YOLO] Pessoa sem EPI detectada na câmera {camera_id} (consec_no_epi={consecutive_no_epi})")
                                else:
                                    if consecutive_no_epi:
                                        print(f"[YOLO] Todos EPI detectados ou sem pessoa — reset contador para câmera {camera_id}")
                                    consecutive_no_epi = 0

                                # Se atingiu 2 inferências pesadas consecutivas sem EPI -> gerar alerta (respeitando cooldown)
                                if consecutive_no_epi >= 2:
                                    now_alert = time.time()
                                    if (now_alert - last_alert_sent_ts) >= ALERT_COOLDOWN_SECONDS:
                                        # salvar alerta no banco (descrição com as últimas detecções)
                                        try:
                                            from app.db.session import SessionLocal
                                            with SessionLocal() as alert_db:
                                                alert_desc = "; ".join([
                                                    f"{d.get('class','?')} ({d.get('confidence',0):.2f})" for d in detections
                                                ])[:490]
                                                alert_obj = Alert(camera_id=camera_id, alert_type="no_epi", description=alert_desc)
                                                alert_db.add(alert_obj)
                                                alert_db.commit()
                                                alert_db.refresh(alert_obj)
                                        except Exception as db_e:
                                            print(f"[ALERT] Falha ao salvar alerta no DB: {db_e}")

                                        # montar mensagem melhorada com horário e enviar com foto
                                        try:
                                            cam_name = getattr(camera, 'name', str(camera_id)) if camera is not None else str(camera_id)
                                            alert_time = datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')
                                            message = f"🚨 *Alerta de Ausência de EPI*\n\n📍 **Câmera:** {cam_name} (ID: {camera_id})\n⏰ **Horário:** {alert_time}\n👤 **Detecções:** {alert_desc}\n\nPessoa detectada sem equipamento de proteção individual obrigatório."
                                            
                                            # Enviar com a imagem do frame atual
                                            loop.run_in_executor(INFERENCE_EXECUTOR, _send_telegram_sync, message, frame_base64)
                                        except Exception as send_e:
                                            print(f"[ALERT] Erro ao agendar envio Telegram: {send_e}")

                                        last_alert_sent_ts = now_alert
                                        # Após enviar alerta, resetamos contador para evitar repetição imediata
                                        consecutive_no_epi = 0
                    except Exception as e:
                        print(f"[ALERT] Erro ao processar lógica de ausência de EPI: {e}")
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
