# API - Autenticação

Endpoints para registro e autenticação de usuários.

## Registrar Usuário

Cria um novo usuário no sistema.

```http
POST /api/v1/auth/register
```

### Request Body

```json
{
  "name": "João Silva",
  "email": "joao.silva@empresa.com",
  "phone": "(11) 98765-4321",
  "password": "SenhaForte123!",
  "role": "user"
}
```

**Campos:**
- `name` (obrigatório): Nome completo
- `email` (opcional): Email para login
- `phone` (opcional): Telefone para login
- `password` (obrigatório): Senha (máx 72 bytes UTF-8)
- `role` (opcional): "admin" ou "user" (default: "user")

!!! note "Nota"
    Ao menos **email** ou **phone** deve ser fornecido.

### Response (201 Created)

```json
{
  "id": 1,
  "name": "João Silva",
  "email": "joao.silva@empresa.com",
  "phone": "5511987654321",
  "phone_display": "(11) 98765-4321",
  "role": "user",
  "is_active": true
}
```

### Erros

| Código | Mensagem |
|--------|----------|
| 400 | Email ou telefone deve ser fornecido |
| 400 | Senha não pode ter mais de 72 bytes |
| 400 | Email já está em uso |
| 400 | Telefone já está em uso |
| 400 | Formato de telefone inválido |

## Login

Autentica um usuário e retorna token JWT.

```http
POST /api/v1/auth/login
```

### Request Body

```json
{
  "login_identifier": "joao.silva@empresa.com",
  "password": "SenhaForte123!"
}
```

**Campos:**
- `login_identifier`: Email ou telefone
- `password`: Senha

### Formatos Aceitos para login_identifier

**Email:**
```json
{"login_identifier": "usuario@empresa.com"}
```

**Telefone (vários formatos):**
```json
{"login_identifier": "(11) 98765-4321"}
{"login_identifier": "11987654321"}
{"login_identifier": "5511987654321"}
```

### Response (200 OK)

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiZXhwIjoxNzAwMDAwMDAwfQ.xxx",
  "token_type": "bearer",
  "user_id": 1,
  "name": "João Silva",
  "username": "joao.silva@empresa.com",
  "role": "user"
}
```

**Campos:**
- `access_token`: Token JWT para autenticação
- `token_type`: Sempre "bearer"
- `user_id`: ID do usuário
- `name`: Nome do usuário
- `username`: Email ou telefone usado no login
- `role`: Papel do usuário (admin/user)

### Uso do Token

Inclua o token em todas as requisições subsequentes:

```http
GET /api/v1/users/me
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Validade do Token

- **Duração:** 30 minutos (configurável via `ACCESS_TOKEN_EXPIRE_MINUTES`)
- **Renovação:** Faça login novamente para obter novo token

### Erros

| Código | Mensagem |
|--------|----------|
| 401 | Credenciais inválidas |
| 401 | Usuário inativo |
| 500 | Erro interno |

## Exemplos de Uso

### cURL - Registro

```bash
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "João Silva",
    "email": "joao@empresa.com",
    "password": "SenhaForte123!",
    "role": "user"
  }'
```

### cURL - Login

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "login_identifier": "joao@empresa.com",
    "password": "SenhaForte123!"
  }'
```

### Python

```python
import requests

# Registrar
response = requests.post(
    'http://localhost:8000/api/v1/auth/register',
    json={
        'name': 'João Silva',
        'email': 'joao@empresa.com',
        'password': 'SenhaForte123!',
        'role': 'user'
    }
)
user = response.json()

# Login
response = requests.post(
    'http://localhost:8000/api/v1/auth/login',
    json={
        'login_identifier': 'joao@empresa.com',
        'password': 'SenhaForte123!'
    }
)
data = response.json()
token = data['access_token']
```

### JavaScript

```javascript
// Registrar
const registerResponse = await fetch('/api/v1/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'João Silva',
    email: 'joao@empresa.com',
    password: 'SenhaForte123!',
    role: 'user'
  })
})
const user = await registerResponse.json()

// Login
const loginResponse = await fetch('/api/v1/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    login_identifier: 'joao@empresa.com',
    password: 'SenhaForte123!'
  })
})
const { access_token } = await loginResponse.json()

// Armazenar token
localStorage.setItem('token', access_token)
```

## Segurança

### Hash de Senhas

- Algoritmo: **bcrypt**
- Rounds: 12 (padrão)
- Limite: 72 bytes UTF-8

### Tokens JWT

- Algoritmo: **HS256**
- Payload:
  ```json
  {
    "sub": "user_id",
    "exp": timestamp
  }
  ```

### Boas Práticas

✅ **Use HTTPS em produção**  
✅ **Armazene token de forma segura** (HttpOnly cookies ou localStorage)  
✅ **Implemente refresh tokens** para sessions longas  
✅ **Valide expiração do token no frontend**  
✅ **Logout limpa o token** do armazenamento  

## Fluxo de Autenticação

```mermaid
sequenceDiagram
    participant C as Cliente
    participant A as API
    participant D as Database
    
    C->>A: POST /auth/login
    A->>D: Buscar usuário
    D-->>A: User data
    A->>A: Verificar senha
    A->>A: Criar token JWT
    A-->>C: {access_token, user_info}
    
    Note over C: Armazena token
    
    C->>A: GET /users/me (+ token)
    A->>A: Validar token
    A->>D: Buscar usuário pelo ID
    D-->>A: User data
    A-->>C: User info
```

## Próximos Passos

- [Gerenciamento de Usuários](users.md)
- [Câmeras](cameras.md)
