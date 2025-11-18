# API Reference - Visão Geral

A API do EPI-GUARD é RESTful e segue os padrões modernos de desenvolvimento web.

## Base URL

```
http://localhost:8000
```

Em produção:
```
https://api.epiguard.com.br
```

## Autenticação

Todas as rotas (exceto `/auth/login` e `/auth/register`) requerem autenticação via JWT.

### Formato do Token

```http
Authorization: Bearer <access_token>
```

### Obter Token

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "login_identifier": "admin@epiguard.com",
  "password": "Admin123!"
}
```

**Resposta:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user_id": 1,
  "name": "Administrador",
  "username": "admin@epiguard.com",
  "role": "admin"
}
```

## Endpoints Disponíveis

### Autenticação
- `POST /api/v1/auth/register` - Registrar novo usuário
- `POST /api/v1/auth/login` - Fazer login

### Usuários
- `GET /api/v1/users/me` - Dados do usuário atual
- `GET /api/v1/users` - Listar usuários (admin)
- `POST /api/v1/users` - Criar usuário (admin)
- `PUT /api/v1/users/{id}` - Atualizar usuário (admin)
- `DELETE /api/v1/users/{id}` - Deletar usuário (admin)

### Câmeras
- `GET /api/v1/cameras` - Listar câmeras
- `GET /api/v1/cameras/{id}` - Detalhes de uma câmera
- `GET /api/v1/cameras/available-labels` - Labels disponíveis
- `POST /api/v1/cameras` - Criar câmera (admin)
- `PUT /api/v1/cameras/{id}` - Atualizar câmera (admin)
- `DELETE /api/v1/cameras/{id}` - Deletar câmera (admin)
- `WS /api/v1/cameras/ws/{id}` - WebSocket streaming

### Alertas
- `GET /api/v1/alerts` - Listar alertas
- `PUT /api/v1/alerts/{id}/resolve` - Resolver alerta

### Dashboard
- `GET /api/v1/dashboard/stats` - Estatísticas gerais

### Departamentos
- `GET /api/v1/departments` - Listar departamentos
- `POST /api/v1/departments` - Criar departamento (admin)
- `PUT /api/v1/departments/{id}` - Atualizar departamento (admin)
- `DELETE /api/v1/departments/{id}` - Deletar departamento (admin)

## Códigos de Status HTTP

| Código | Significado |
|--------|-------------|
| 200 | OK - Requisição bem-sucedida |
| 201 | Created - Recurso criado com sucesso |
| 400 | Bad Request - Dados inválidos |
| 401 | Unauthorized - Não autenticado |
| 403 | Forbidden - Sem permissão |
| 404 | Not Found - Recurso não encontrado |
| 500 | Internal Server Error - Erro no servidor |

## Paginação

Endpoints de listagem suportam paginação:

```http
GET /api/v1/users?skip=0&limit=10
```

**Parâmetros:**
- `skip`: Número de itens a pular (default: 0)
- `limit`: Número máximo de itens (default: 100)

## Filtros

Alguns endpoints suportam busca:

```http
GET /api/v1/users?search=joao
```

## Documentação Interativa

Acesse a documentação interativa (Swagger UI):

```
http://localhost:8000/docs
```

Ou ReDoc:

```
http://localhost:8000/redoc
```

## Rate Limiting

Atualmente não há rate limiting implementado, mas recomenda-se:
- Máximo 100 requisições por minuto por IP
- Máximo 1000 requisições por hora por usuário

## Versionamento

A API é versionada através do path: `/api/v1/...`

Versões futuras serão `/api/v2/...` mantendo retrocompatibilidade.

## Exemplos de Uso

### cURL

```bash
# Login
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"login_identifier":"admin@epiguard.com","password":"Admin123!"}'

# Listar câmeras
curl -X GET http://localhost:8000/api/v1/cameras \
  -H "Authorization: Bearer <token>"
```

### Python (requests)

```python
import requests

# Login
response = requests.post(
    'http://localhost:8000/api/v1/auth/login',
    json={
        'login_identifier': 'admin@epiguard.com',
        'password': 'Admin123!'
    }
)
token = response.json()['access_token']

# Listar câmeras
headers = {'Authorization': f'Bearer {token}'}
cameras = requests.get(
    'http://localhost:8000/api/v1/cameras',
    headers=headers
).json()
```

### JavaScript (Axios)

```javascript
import axios from 'axios'

// Login
const { data } = await axios.post('/api/v1/auth/login', {
  login_identifier: 'admin@epiguard.com',
  password: 'Admin123!'
})

const token = data.access_token

// Listar câmeras
const cameras = await axios.get('/api/v1/cameras', {
  headers: { Authorization: `Bearer ${token}` }
})
```

## Tratamento de Erros

Todas as respostas de erro seguem este formato:

```json
{
  "detail": "Descrição do erro"
}
```

**Exemplo:**
```json
{
  "detail": "Email já está em uso"
}
```

## WebSocket

Para streaming de câmeras, use WebSocket:

```javascript
const ws = new WebSocket('ws://localhost:8000/api/v1/cameras/ws/1')

ws.onmessage = (event) => {
  const data = JSON.parse(event.data)
  console.log('Frame:', data.frame)
  console.log('Detecções:', data.detections)
}
```

## Próximos Passos

Explore a documentação detalhada de cada endpoint:

- [Autenticação](authentication.md)
- [Usuários](users.md)
- [Câmeras](cameras.md)
- [Alertas](alerts.md)
- [Dashboard](dashboard.md)
- [Departamentos](departments.md)
