# API - Alertas

Endpoints para gerenciamento de alertas de violações de EPIs.

## Listar Alertas

```http
GET /api/v1/alerts
Authorization: Bearer <token>
```

### Query Parameters

| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| skip | int | Paginação (default: 0) |
| limit | int | Limite (default: 100) |
| is_resolved | boolean | Filtrar por status |

### Exemplos

```http
# Todos os alertas
GET /api/v1/alerts

# Apenas não resolvidos
GET /api/v1/alerts?is_resolved=false

# Paginação
GET /api/v1/alerts?skip=10&limit=20
```

### Response (200 OK)

```json
[
  {
    "id": 1,
    "camera_id": 5,
    "alert_type": "missing_epi",
    "description": "Pessoa detectada sem: helmet, safety-vest",
    "timestamp": "2025-01-16T14:25:30Z",
    "is_resolved": false
  },
  {
    "id": 2,
    "camera_id": 3,
    "alert_type": "missing_epi",
    "description": "Pessoa detectada sem: gloves",
    "timestamp": "2025-01-16T13:15:00Z",
    "is_resolved": true
  }
]
```

## Resolver Alerta

Marca um alerta como resolvido.

```http
PUT /api/v1/alerts/{alert_id}/resolve
Authorization: Bearer <token>
```

### Response (200 OK)

```json
{
  "id": 1,
  "camera_id": 5,
  "alert_type": "missing_epi",
  "description": "Pessoa detectada sem: helmet, safety-vest",
  "timestamp": "2025-01-16T14:25:30Z",
  "is_resolved": true
}
```

## Tipos de Alertas

| Tipo | Descrição |
|------|-----------|
| missing_epi | Pessoa sem EPI obrigatório |
| system_error | Erro no sistema de detecção |
| camera_offline | Câmera offline |

## Fluxo de Criação de Alertas

Os alertas são criados automaticamente pelo sistema quando:

1. Pessoa é detectada sem EPI obrigatório
2. Detecção ocorre 2 vezes consecutivas
3. Cooldown de 5 minutos foi respeitado

```python
# Sistema detecta violação
person_detected = True
missing_labels = {"helmet", "safety-vest"}

# Incrementa contador
alert_consecutive_count += 1

# Após 2 detecções consecutivas
if alert_consecutive_count >= 2:
    # Verifica cooldown
    if now - last_alert_ts >= 300:  # 5 minutos
        # Cria alerta
        alert = Alert(
            camera_id=camera_id,
            alert_type="missing_epi",
            description=f"Pessoa detectada sem: {', '.join(missing_labels)}"
        )
        db.add(alert)
        
        # Envia Telegram
        send_telegram_alert(camera, missing_labels, frame)
```

## Notificações via Telegram

Quando um alerta é criado, uma notificação é enviada via Telegram:

```
🚨 ALERTA DE SEGURANÇA 🚨

📍 Local: Câmera Produção A1
🏢 Departamento: Linha de Montagem - Setor A
⏰ Horário: 16/01/2025 14:25:30

⚠️ VIOLAÇÃO DETECTADA:
Pessoa detectada sem os seguintes EPIs obrigatórios:
helmet, safety-vest

📊 Detecções consecutivas: 2
```

## Exemplos

### Python

```python
import requests

# Login
response = requests.post(
    'http://localhost:8000/api/v1/auth/login',
    json={'login_identifier': 'admin@epiguard.com', 'password': 'Admin123!'}
)
token = response.json()['access_token']
headers = {'Authorization': f'Bearer {token}'}

# Listar alertas não resolvidos
alerts = requests.get(
    'http://localhost:8000/api/v1/alerts?is_resolved=false',
    headers=headers
).json()

print(f"Alertas não resolvidos: {len(alerts)}")

# Resolver alerta
for alert in alerts:
    response = requests.put(
        f'http://localhost:8000/api/v1/alerts/{alert["id"]}/resolve',
        headers=headers
    )
    print(f"Alerta {alert['id']} resolvido")
```

### JavaScript/React

```javascript
import { useState, useEffect } from 'react'
import api from './api'

function AlertsList() {
  const [alerts, setAlerts] = useState([])

  useEffect(() => {
    loadAlerts()
  }, [])

  const loadAlerts = async () => {
    const response = await api.get('/api/v1/alerts?is_resolved=false')
    setAlerts(response.data)
  }

  const resolveAlert = async (alertId) => {
    await api.put(`/api/v1/alerts/${alertId}/resolve`)
    loadAlerts()  // Recarregar lista
  }

  return (
    <div>
      <h2>Alertas Não Resolvidos: {alerts.length}</h2>
      {alerts.map(alert => (
        <div key={alert.id} className="alert-card">
          <p><strong>Câmera:</strong> {alert.camera_id}</p>
          <p><strong>Descrição:</strong> {alert.description}</p>
          <p><strong>Horário:</strong> {new Date(alert.timestamp).toLocaleString()}</p>
          <button onClick={() => resolveAlert(alert.id)}>
            Resolver
          </button>
        </div>
      ))}
    </div>
  )
}
```

## Próximos Passos

- [Dashboard](dashboard.md)
- [Câmeras](cameras.md)
- [Sistema de Alertas](../ml/alert-system.md)
