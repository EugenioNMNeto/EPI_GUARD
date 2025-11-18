# API - Usuários

Endpoints para gerenciamento de usuários (apenas admins).

## Obter Usuário Atual

Retorna informações do usuário autenticado.

```http
GET /api/v1/users/me
Authorization: Bearer <token>
```

### Response (200 OK)

```json
{
  "id": 1,
  "name": "João Silva",
  "email": "joao@empresa.com",
  "phone": "5511987654321",
  "role": "user",
  "is_active": true,
  "created_at": "2025-01-15T10:00:00Z"
}
```

## Listar Usuários (Admin)

```http
GET /api/v1/users
Authorization: Bearer <token>
```

### Query Parameters

| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| skip | int | Paginação (default: 0) |
| limit | int | Limite (default: 100) |
| search | string | Busca por email ou telefone |

### Exemplo com Busca

```http
GET /api/v1/users?search=joao&limit=10
```

### Response (200 OK)

```json
[
  {
    "id": 1,
    "name": "João Silva",
    "email": "joao@empresa.com",
    "phone": null,
    "role": "user",
    "is_active": true,
    "created_at": "2025-01-15T10:00:00Z"
  },
  {
    "id": 2,
    "name": "Maria Santos",
    "email": null,
    "phone": "5511987654321",
    "role": "admin",
    "is_active": true,
    "created_at": "2025-01-14T15:30:00Z"
  }
]
```

## Criar Usuário (Admin)

```http
POST /api/v1/users
Authorization: Bearer <token>
Content-Type: application/json
```

### Request Body

```json
{
  "name": "João Silva",
  "email": "joao@empresa.com",
  "password": "SenhaForte123!",
  "role": "user",
  "is_active": true
}
```

**Ou com telefone:**

```json
{
  "name": "Maria Santos",
  "phone": "(11) 98765-4321",
  "password": "SenhaForte123!",
  "role": "admin"
}
```

### Campos

- `name` (obrigatório): Nome completo
- `email` (opcional): Email para login
- `phone` (opcional): Telefone para login
- `password` (obrigatório): Senha
- `role` (opcional): "admin" ou "user" (default: "user")
- `is_active` (opcional): true ou false (default: true)

!!! note "Nota"
    Ao menos email ou phone deve ser fornecido.

### Response (201 Created)

```json
{
  "id": 3,
  "name": "João Silva",
  "email": "joao@empresa.com",
  "phone": null,
  "role": "user",
  "is_active": true,
  "created_at": "2025-01-16T14:20:00Z"
}
```

## Atualizar Usuário (Admin)

```http
PUT /api/v1/users/{user_id}
Authorization: Bearer <token>
Content-Type: application/json
```

### Request Body

```json
{
  "name": "João Silva Atualizado",
  "email": "joao.novo@empresa.com",
  "role": "admin",
  "is_active": false
}
```

**Atualizar apenas senha:**

```json
{
  "password": "NovaSenha123!"
}
```

### Regras de Validação

- ❌ Admin não pode rebaixar próprio cargo para user
- ❌ Não pode desativar ou rebaixar último admin ativo
- ✅ Email/telefone devem ser únicos
- ✅ Pode atualizar qualquer campo individualmente

### Response (200 OK)

Retorna o usuário atualizado.

## Deletar Usuário (Admin)

```http
DELETE /api/v1/users/{user_id}
Authorization: Bearer <token>
```

### Regras

- ❌ Admin não pode deletar a si mesmo
- ❌ Não pode deletar último admin ativo
- ✅ Pode deletar outros usuários

### Response (200 OK)

```json
{
  "message": "User 'João Silva' deleted successfully"
}
```

## Erros

| Código | Mensagem |
|--------|----------|
| 400 | Email ou telefone deve ser fornecido |
| 400 | Email already exists |
| 400 | Phone already exists |
| 400 | Cannot change your own role to user |
| 400 | Cannot delete yourself |
| 400 | Cannot delete/deactivate: must have at least one active admin |
| 403 | Not enough permissions |
| 404 | User not found |

## Exemplos

### Python

```python
import requests

# Login como admin
response = requests.post(
    'http://localhost:8000/api/v1/auth/login',
    json={'login_identifier': 'admin@epiguard.com', 'password': 'Admin123!'}
)
token = response.json()['access_token']
headers = {'Authorization': f'Bearer {token}'}

# Criar usuário
new_user = {
    'name': 'Novo Usuário',
    'email': 'novo@empresa.com',
    'password': 'Senha123!',
    'role': 'user'
}
response = requests.post(
    'http://localhost:8000/api/v1/users',
    headers=headers,
    json=new_user
)
user = response.json()

# Listar usuários
users = requests.get(
    'http://localhost:8000/api/v1/users',
    headers=headers
).json()

# Atualizar usuário
update_data = {'is_active': False}
requests.put(
    f'http://localhost:8000/api/v1/users/{user["id"]}',
    headers=headers,
    json=update_data
)

# Deletar usuário
requests.delete(
    f'http://localhost:8000/api/v1/users/{user["id"]}',
    headers=headers
)
```

### JavaScript

```javascript
// Login como admin
const loginResponse = await fetch('/api/v1/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    login_identifier: 'admin@epiguard.com',
    password: 'Admin123!'
  })
})
const { access_token } = await loginResponse.json()
const headers = { Authorization: `Bearer ${access_token}` }

// Criar usuário
const createResponse = await fetch('/api/v1/users', {
  method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Novo Usuário',
    email: 'novo@empresa.com',
    password: 'Senha123!',
    role: 'user'
  })
})
const user = await createResponse.json()

// Listar usuários
const users = await fetch('/api/v1/users', { headers }).then(r => r.json())

// Buscar usuários
const search = await fetch('/api/v1/users?search=novo', { headers }).then(r => r.json())
```

## Próximos Passos

- [Câmeras](cameras.md)
- [Departamentos](departments.md)
- [Dashboard](dashboard.md)
