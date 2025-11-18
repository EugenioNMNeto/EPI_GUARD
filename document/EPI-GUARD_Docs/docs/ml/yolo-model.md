# Modelo YOLO e Detecção de EPIs

O EPI-GUARD utiliza YOLOv8 (Ultralytics) para detecção em tempo real de EPIs.

## Sobre o Modelo

### Especificações

- **Framework:** Ultralytics YOLOv8
- **Arquivo:** `meu_modelo_atualizado.pt`
- **Classes:** 17 tipos de EPIs + pessoa
- **Confiança mínima:** 50% (configurável)
- **Input:** Frames RGB (640x480 recomendado)
- **Output:** Bounding boxes com classe e confiança

### Classes Detectadas

| ID | Classe | Descrição |
|----|--------|-----------|
| 0 | person | Pessoa detectada |
| 1 | ear | Orelha |
| 2 | ear-muffs | Protetor auricular |
| 3 | face | Face |
| 4 | face-guard | Protetor facial |
| 5 | face-mask | Máscara facial |
| 6 | foot | Pé |
| 7 | tool | Ferramenta |
| 8 | glasses | Óculos de proteção |
| 9 | gloves | Luvas |
| 10 | helmet | Capacete |
| 11 | hands | Mãos |
| 12 | head | Cabeça |
| 13 | medical-suit | Traje médico |
| 14 | shoes | Calçado de segurança |
| 15 | safety-suit | Macacão de segurança |
| 16 | safety-vest | Colete de segurança |

## Arquitetura do Modelo

### Estrutura YOLO

```
Input (640x640x3)
    ↓
Backbone (CSPDarknet)
    ↓
Neck (PANet)
    ↓
Head (Detection)
    ↓
Output (Boxes + Classes + Confidence)
```

### Parâmetros

```python
model = YOLO("meu_modelo_atualizado.pt")

results = model(
    frame,
    conf=0.5,              # Confiança mínima: 50%
    iou=0.45,              # IoU threshold para NMS
    classes=[0, 10, 16],   # Filtrar por classes específicas
    verbose=False          # Sem logs verbosos
)
```

## Pipeline de Inferência

### 1. Carregamento do Modelo

```python
from ultralytics import YOLO

# Singleton global - carrega apenas uma vez
_yolo_model = None

def get_model():
    global _yolo_model
    if _yolo_model is None:
        print("[YOLO] Carregando modelo...")
        _yolo_model = YOLO("app/ml/meu_modelo_atualizado.pt")
        print("[YOLO] Modelo carregado com sucesso")
    return _yolo_model
```

### 2. Warmup

```python
def warmup_model():
    """Pre-aquece o modelo para reduzir latência da primeira inferência"""
    import numpy as np
    model = get_model()
    dummy_frame = np.zeros((480, 640, 3), dtype=np.uint8)
    model(dummy_frame, conf=0.5)
    print("[YOLO] Warmup concluído")
```

### 3. Processamento de Frame

```python
def run_yolo_inference(model, frame, selected_class_ids):
    """
    Executa inferência YOLO
    
    Args:
        model: Modelo YOLO carregado
        frame: Frame numpy array (H, W, 3)
        selected_class_ids: Lista de IDs de classes para filtrar
    
    Returns:
        annotated_frame: Frame com boxes desenhados
        detections: Lista de detecções
    """
    # Inferência
    if selected_class_ids:
        results = model(frame, conf=0.5, classes=selected_class_ids)
    else:
        results = model(frame, conf=0.5)
    
    # Extrair detecções
    res0 = results[0]
    annotated_frame = res0.plot()  # Frame com boxes
    
    detections = []
    boxes = res0.boxes
    if boxes:
        for box in boxes:
            class_id = int(box.cls)
            class_name = model.names[class_id]
            detections.append({
                "class": class_name,
                "confidence": float(box.conf),
                "bbox": box.xyxy[0].tolist()  # [x1, y1, x2, y2]
            })
    
    return annotated_frame, detections
```

## Configuração de EPIs por Câmera

### Seleção de Labels

Cada câmera pode ter EPIs específicos configurados:

```json
{
  "camera_id": 1,
  "selected_labels": ["helmet", "safety-vest", "gloves"]
}
```

### Mapeamento de Labels para IDs

```python
def map_labels_to_ids(labels, name_to_id):
    """
    Converte nomes de classes em IDs
    
    Args:
        labels: ["helmet", "safety-vest"]
        name_to_id: {"helmet": 10, "safety-vest": 16, ...}
    
    Returns:
        [10, 16]
    """
    matched = []
    for label in labels:
        class_id = name_to_id.get(label)
        if class_id is not None:
            matched.append(class_id)
    return matched
```

## Otimizações de Performance

### 1. Redimensionamento de Frame

```python
def maybe_resize_frame(frame, max_width=960):
    """Redimensiona frame mantendo aspect ratio"""
    height, width = frame.shape[:2]
    
    if width <= max_width:
        return frame
    
    scale = max_width / width
    new_height = int(height * scale)
    return cv2.resize(frame, (max_width, new_height))
```

### 2. Frame Skip

```python
# Processa apenas 1 a cada N frames
frame_sequence += 1
if frame_sequence % (FRAME_SKIP_CYCLES + 1) != 1:
    await asyncio.sleep(0.005)
    continue
```

### 3. Intervalo de Inferência

```python
# Roda YOLO apenas a cada X segundos
INFERENCE_INTERVAL_SECONDS = 60  # 1 vez por minuto

now = time.time()
if now - last_inference_ts >= INFERENCE_INTERVAL_SECONDS:
    # Executa inferência pesada
    annotated_frame, detections = run_yolo_inference(...)
    last_inference_ts = now
else:
    # Apenas captura e envia frame sem processar
    success, frame = cap.read()
```

### 4. ThreadPool para Inferência

```python
from concurrent.futures import ThreadPoolExecutor

INFERENCE_EXECUTOR = ThreadPoolExecutor(max_workers=4)

# Executa em thread separada
await loop.run_in_executor(
    INFERENCE_EXECUTOR,
    capture_and_process_frame,
    cap, cv2, model, selected_class_ids
)
```

## Métricas de Performance

### Tempo de Inferência

| Hardware | Resolução | Tempo | FPS |
|----------|-----------|-------|-----|
| CPU (i7) | 640x480 | ~300ms | ~3 |
| CPU (i7) | 960x540 | ~450ms | ~2 |
| GPU (RTX 3060) | 640x480 | ~50ms | ~20 |
| GPU (RTX 3060) | 960x540 | ~80ms | ~12 |

### Uso de Recursos

| Recurso | CPU | GPU |
|---------|-----|-----|
| RAM | ~500MB | ~500MB |
| VRAM | - | ~2GB |
| CPU Load | 80-100% | 10-20% |

## Configuração de GPU (CUDA)

### Instalação

```bash
# Instalar PyTorch com CUDA
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu118
```

### Verificação

```python
import torch

print(f"CUDA disponível: {torch.cuda.is_available()}")
print(f"Dispositivo: {torch.cuda.get_device_name(0)}")
```

### Forçar uso de GPU

```python
# YOLO automaticamente usa GPU se disponível
model = YOLO("modelo.pt")
model.to('cuda')  # Força uso da GPU
```

## Ajuste Fino do Modelo

### Treinar com Novo Dataset

```python
from ultralytics import YOLO

# Carregar modelo base
model = YOLO("yolov8n.pt")

# Treinar
results = model.train(
    data="dataset.yaml",
    epochs=100,
    imgsz=640,
    batch=16,
    name="epi_model"
)

# Validar
metrics = model.val()

# Exportar
model.export(format="pt")
```

### Dataset Format (YOLO)

```yaml
# dataset.yaml
path: /path/to/dataset
train: images/train
val: images/val

names:
  0: person
  1: helmet
  2: safety-vest
  # ...
```

## Interpretação de Resultados

### Formato de Detecção

```python
{
  "class": "helmet",
  "confidence": 0.87,  # 87% de confiança
  "bbox": [120, 50, 200, 150]  # [x1, y1, x2, y2]
}
```

### Bounding Box

```
(x1, y1) ●────────┐
         │        │
         │ helmet │
         │        │
         └────────● (x2, y2)
```

### Threshold de Confiança

```python
# Ajustar confiança mínima
LOW_CONF = 0.3   # Mais detecções, mais falsos positivos
MED_CONF = 0.5   # Balanceado (padrão)
HIGH_CONF = 0.7  # Menos detecções, mais precisas
```

## Lógica de Alertas

### Detecção de Violação

```python
# 1. Pessoa detectada?
person_detected = any(d["class"] == "person" for d in detections)

# 2. Quais EPIs foram detectados?
detected_classes = {d["class"] for d in detections}

# 3. Quais EPIs estão faltando?
missing_labels = set(selected_labels) - detected_classes

# 4. Se pessoa sem EPI, incrementa contador
if person_detected and missing_labels:
    alert_consecutive_count += 1
    
    # 5. Após 2 detecções consecutivas, alerta!
    if alert_consecutive_count >= 2:
        send_telegram_alert(camera, missing_labels, frame)
```

## Próximos Passos

- [Classes de EPIs Detalhadas](epi-classes.md)
- [Configuração de Câmeras](camera-setup.md)
- [Sistema de Alertas](alert-system.md)
