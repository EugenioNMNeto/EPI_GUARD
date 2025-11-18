# API - Dashboard

Endpoint para estatísticas gerais do sistema.

## Obter Estatísticas

Retorna métricas agregadas do sistema.

```http
GET /api/v1/dashboard/stats
Authorization: Bearer <token>
```

### Response (200 OK)

```json
{
  "total_cameras": 12,
  "active_cameras": 10,
  "total_alerts": 156,
  "unresolved_alerts": 8,
  "total_users": 25
}
```

### Campos

| Campo | Tipo | Descrição |
|-------|------|-----------|
| total_cameras | int | Total de câmeras cadastradas |
| active_cameras | int | Câmeras ativas no momento |
| total_alerts | int | Total de alertas gerados |
| unresolved_alerts | int | Alertas não resolvidos |
| total_users | int | Total de usuários cadastrados |

## Permissões

- **Admin:** Vê estatísticas de todo o sistema
- **User:** Vê apenas estatísticas de seus departamentos

## Exemplo de Uso

### Python

```python
import requests

# Login
response = requests.post(
    'http://localhost:8000/api/v1/auth/login',
    json={'login_identifier': 'admin@epiguard.com', 'password': 'Admin123!'}
)
token = response.json()['access_token']

# Obter estatísticas
headers = {'Authorization': f'Bearer {token}'}
stats = requests.get(
    'http://localhost:8000/api/v1/dashboard/stats',
    headers=headers
).json()

print(f"Câmeras: {stats['active_cameras']}/{stats['total_cameras']}")
print(f"Alertas não resolvidos: {stats['unresolved_alerts']}")
```

### JavaScript/React

```javascript
import { useState, useEffect } from 'react'
import api from './api'

function Dashboard() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    async function loadStats() {
      const response = await api.get('/api/v1/dashboard/stats')
      setStats(response.data)
    }
    loadStats()
  }, [])

  if (!stats) return <div>Carregando...</div>

  return (
    <div className="dashboard">
      <div className="stat-card">
        <h3>Câmeras</h3>
        <p>{stats.active_cameras} / {stats.total_cameras}</p>
      </div>
      <div className="stat-card">
        <h3>Alertas Não Resolvidos</h3>
        <p>{stats.unresolved_alerts}</p>
      </div>
      <div className="stat-card">
        <h3>Total de Alertas</h3>
        <p>{stats.total_alerts}</p>
      </div>
      <div className="stat-card">
        <h3>Usuários</h3>
        <p>{stats.total_users}</p>
      </div>
    </div>
  )
}
```

## Próximos Passos

- [Alertas](alerts.md)
- [Câmeras](cameras.md)
- [Departamentos](departments.md)
