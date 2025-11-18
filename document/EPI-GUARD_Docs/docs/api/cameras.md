# API - Câmeras

Endpoints para gerenciamento e monitoramento de câmeras.

## Listar Câmeras

Lista todas as câmeras acessíveis ao usuário.

```http
GET /api/v1/cameras
Authorization: Bearer <token>
```

### Query Parameters

| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| skip | int | Itens a pular (paginação) |
| limit | int | Máximo de itens |

### Response (200 OK)

```json
[
  {
    "id": 1,
    "name": "Câmera Produção A1",
    "location": "Linha de Montagem - Setor A",
    "stream_url": "local:0",
    "department_id": 1,
    "department": {
      "id": 1,
      "nome": "Produção"
    },
    "is_active": true,
    "created_at": "2025-01-15T10:30:00Z",
    "selected_labels": ["helmet", "safety-vest"]
  }
]
```

## Obter Câmera Específica

```http
GET /api/v1/cameras/{camera_id}
Authorization: Bearer <token>
```

### Response (200 OK)

```json
{
  "id": 1,
  "name": "Câmera Produção A1",
  "location": "Linha de Montagem - Setor A",
  "stream_url": "local:0",
  "department_id": 1,
  "department": {
    "id": 1,
    "nome": "Produção"
  },
  "is_active": true,
  "created_at": "2025-01-15T10:30:00Z",
  "selected_labels": ["helmet", "safety-vest"]
}
```

## Criar Câmera (Admin)

```http
POST /api/v1/cameras
Authorization: Bearer <token>
Content-Type: application/json
```

### Request Body

```json
{
  "name": "Câmera Produção A1",
  "location": "Linha de Montagem - Setor A",
  "stream_url": "local:0",
  "department_id": 1,
  "selected_labels": ["helmet", "safety-vest"]
}
```

### Formatos de stream_url

**Webcam local:**
```json
{"stream_url": "local:0"}
{"stream_url": "local:1"}
```

**RTSP:**
```json
{"stream_url": "rtsp://usuario:senha@192.168.1.100:554/stream1"}
```

**HTTP:**
```json
{"stream_url": "http://192.168.1.100:8080/video"}
```

### Response (201 Created)

```json
{
  "id": 1,
  "name": "Câmera Produção A1",
  "location": "Linha de Montagem - Setor A",
  "stream_url": "local:0",
  "department_id": 1,
  "is_active": true,
  "created_at": "2025-01-15T10:30:00Z",
  "selected_labels": ["helmet", "safety-vest"]
}
```

## Atualizar Câmera (Admin)

```http
PUT /api/v1/cameras/{camera_id}
Authorization: Bearer <token>
Content-Type: application/json
```

### Request Body

```json
{
  "name": "Câmera Produção A1 - Atualizada",
  "is_active": false,
  "selected_labels": ["helmet", "safety-vest", "gloves"]
}
```

### Response (200 OK)

Retorna a câmera atualizada.

## Deletar Câmera (Admin)

```http
DELETE /api/v1/cameras/{camera_id}
Authorization: Bearer <token>
```

### Response (200 OK)

```json
{
  "message": "Camera deleted successfully"
}
```

## Obter Labels Disponíveis

```http
GET /api/v1/cameras/available-labels
Authorization: Bearer <token>
```

### Response (200 OK)

```json
{
  "available_labels": [
    "person",
    "ear",
    "ear-muffs",
    "face",
    "face-guard",
    "face-mask",
    "foot",
    "tool",
    "glasses",
    "gloves",
    "helmet",
    "hands",
    "head",
    "medical-suit",
    "shoes",
    "safety-suit",
    "safety-vest"
  ]
}
```

## WebSocket - Streaming de Vídeo

```
WS /api/v1/cameras/ws/{camera_id}
```

### Conexão

```javascript
const ws = new WebSocket('ws://localhost:8000/api/v1/cameras/ws/1')

ws.onopen = () => {
  console.log('Conectado à câmera')
}

ws.onmessage = (event) => {
  const data = JSON.parse(event.data)
  console.log('Frame recebido:', data)
}

ws.onerror = (error) => {
  console.error('Erro:', error)
}

ws.onclose = () => {
  console.log('Desconectado')
}
```

### Mensagens Recebidas

```json
{
  "camera_id": 1,
  "frame": "base64_encoded_jpeg...",
  "detections": [
    {
      "class": "person",
      "confidence": 0.95,
      "bbox": [120, 50, 200, 150]
    },
    {
      "class": "helmet",
      "confidence": 0.87,
      "bbox": [130, 55, 180, 100]
    }
  ],
  "detection_count": 2,
  "last_inference_at": "2025-01-15T10:35:00Z",
  "selected_labels": ["helmet", "safety-vest"],
  "error": null
}
```

### Exibir Frame

```javascript
ws.onmessage = (event) => {
  const data = JSON.parse(event.data)
  
  if (data.frame) {
    const img = document.getElementById('camera-feed')
    img.src = `data:image/jpeg;base64,${data.frame}`
  }
  
  if (data.detections) {
    console.log(`Detecções: ${data.detection_count}`)
    data.detections.forEach(det => {
      console.log(`${det.class}: ${(det.confidence * 100).toFixed(1)}%`)
    })
  }
}
```

## Exemplos Completos

### Python

```python
import requests
import websocket
import json

# Autenticar
response = requests.post(
    'http://localhost:8000/api/v1/auth/login',
    json={'login_identifier': 'admin@epiguard.com', 'password': 'Admin123!'}
)
token = response.json()['access_token']

# Criar câmera
headers = {'Authorization': f'Bearer {token}'}
camera_data = {
    'name': 'Câmera Teste',
    'location': 'Sala 1',
    'stream_url': 'local:0',
    'department_id': 1,
    'selected_labels': ['helmet', 'safety-vest']
}
response = requests.post(
    'http://localhost:8000/api/v1/cameras',
    headers=headers,
    json=camera_data
)
camera = response.json()

# WebSocket
def on_message(ws, message):
    data = json.loads(message)
    print(f"Detecções: {data['detection_count']}")

ws = websocket.WebSocketApp(
    f"ws://localhost:8000/api/v1/cameras/ws/{camera['id']}",
    on_message=on_message
)
ws.run_forever()
```

### JavaScript/React

```javascript
import { useState, useEffect } from 'react'
import api from './api'

function CameraMonitor({ cameraId }) {
  const [frame, setFrame] = useState(null)
  const [detections, setDetections] = useState([])

  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:8000/api/v1/cameras/ws/${cameraId}`)
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      setFrame(data.frame)
      setDetections(data.detections || [])
    }
    
    return () => ws.close()
  }, [cameraId])

  return (
    <div>
      {frame && (
        <img 
          src={`data:image/jpeg;base64,${frame}`}
          alt="Camera feed"
        />
      )}
      <div>
        <h3>Detecções: {detections.length}</h3>
        {detections.map((det, i) => (
          <div key={i}>
            {det.class}: {(det.confidence * 100).toFixed(1)}%
          </div>
        ))}
      </div>
    </div>
  )
}
```

## Erros

| Código | Mensagem |
|--------|----------|
| 400 | Camera with this name already exists |
| 400 | Invalid labels: [...] |
| 403 | Not enough permissions |
| 404 | Camera not found |
| 403 | Camera not available for this user |

## Permissões

- **Admin:** Acesso total a todas as câmeras
- **User:** Acesso apenas às câmeras de seus departamentos

## Próximos Passos

- [Alertas](alerts.md)
- [Dashboard](dashboard.md)
- [Departamentos](departments.md)
