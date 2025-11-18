# API - Departamentos

Endpoints para gerenciamento de departamentos (apenas admins).

## Listar Departamentos

```http
GET /api/v1/departments
Authorization: Bearer <token>
```

### Response (200 OK)

```json
[
  {
    "id": 1,
    "nome": "Produção",
    "ativo": true,
    "criado_em": "2025-01-10T10:00:00Z"
  },
  {
    "id": 2,
    "nome": "Almoxarifado",
    "ativo": true,
    "criado_em": "2025-01-12T15:30:00Z"
  }
]
```

## Criar Departamento (Admin)

```http
POST /api/v1/departments
Authorization: Bearer <token>
Content-Type: application/json
```

### Request Body

```json
{
  "nome": "Manutenção",
  "ativo": true
}
```

### Response (201 Created)

```json
{
  "id": 3,
  "nome": "Manutenção",
  "ativo": true,
  "criado_em": "2025-01-16T14:00:00Z"
}
```

## Atualizar Departamento (Admin)

```http
PUT /api/v1/departments/{department_id}
Authorization: Bearer <token>
Content-Type: application/json
```

### Request Body

```json
{
  "nome": "Manutenção Atualizada",
  "ativo": false
}
```

### Response (200 OK)

Retorna o departamento atualizado.

## Deletar Departamento (Admin)

```http
DELETE /api/v1/departments/{department_id}
Authorization: Bearer <token>
```

### Response (200 OK)

```json
{
  "message": "Department deleted successfully"
}
```

## Relacionamentos

### Departamento ↔ Usuários (Many-to-Many)

```sql
-- Um departamento pode ter vários usuários
-- Um usuário pode pertencer a vários departamentos
```

### Departamento → Câmeras (One-to-Many)

```sql
-- Um departamento pode ter várias câmeras
-- Uma câmera pertence a um departamento
```

## Permissões

- **Admin:** CRUD completo
- **User:** Apenas leitura dos departamentos a que pertence

## Próximos Passos

- [Usuários](users.md)
- [Câmeras](cameras.md)
