# Estrutura do Banco de Dados

O EPI-GUARD utiliza MySQL 8.0+ como banco de dados relacional.

## Diagrama ER

```
┌─────────────────┐       ┌──────────────────┐       ┌─────────────────┐
│     users       │       │ user_department  │       │  departments    │
├─────────────────┤       ├──────────────────┤       ├─────────────────┤
│ id (PK)         │───┐   │ user_id (FK)     │   ┌───│ id (PK)         │
│ name            │   └───│ department_id(FK)│───┘   │ nome            │
│ email (UK)      │       └──────────────────┘       │ ativo           │
│ phone (UK)      │                                  │ criado_em       │
│ hashed_password │                                  └────────┬────────┘
│ is_active       │                                           │
│ role            │                                           │
│ created_at      │                                           │
└─────────────────┘                                           │
                                                              │
┌─────────────────┐                                           │
│    cameras      │                                           │
├─────────────────┤                                           │
│ id (PK)         │───────────────────────────────────────────┘
│ name            │           department_id (FK)
│ location        │
│ stream_url      │
│ department_id   │
│ is_active       │
│ created_at      │
│ selected_labels │ (JSON)
└─────────────────┘
         │
         │ (referência não física)
         │
┌────────▼────────┐
│     alerts      │
├─────────────────┤
│ id (PK)         │
│ camera_id       │
│ alert_type      │
│ description     │
│ timestamp       │
│ is_resolved     │
└─────────────────┘
```

## Tabelas

### users

Armazena informações dos usuários do sistema.

| Coluna | Tipo | Constraints | Descrição |
|--------|------|-------------|-----------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Identificador único |
| name | VARCHAR(100) | NOT NULL | Nome do usuário |
| email | VARCHAR(255) | UNIQUE, INDEX, NULLABLE | Email para login |
| phone | VARCHAR(20) | UNIQUE, INDEX, NULLABLE | Telefone para login |
| hashed_password | VARCHAR(255) | NOT NULL | Senha com hash bcrypt |
| is_active | BOOLEAN | DEFAULT TRUE | Status do usuário |
| role | VARCHAR(50) | DEFAULT 'user' | Papel (admin/user) |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data de criação |

**Constraints:**
- `CHECK (email IS NOT NULL OR phone IS NOT NULL)`: Ao menos um deve ser preenchido

**Indexes:**
- `idx_users_email` em `email`
- `idx_users_phone` em `phone`
- `idx_users_role` em `role`

### departments

Organiza câmeras e usuários por departamentos.

| Coluna | Tipo | Constraints | Descrição |
|--------|------|-------------|-----------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Identificador único |
| nome | VARCHAR(100) | NOT NULL, INDEX | Nome do departamento |
| ativo | BOOLEAN | DEFAULT TRUE | Status do departamento |
| criado_em | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data de criação |

**Indexes:**
- `idx_departments_nome` em `nome`

### user_department

Tabela associativa many-to-many entre users e departments.

| Coluna | Tipo | Constraints | Descrição |
|--------|------|-------------|-----------|
| user_id | INT | PRIMARY KEY, FOREIGN KEY | ID do usuário |
| department_id | INT | PRIMARY KEY, FOREIGN KEY | ID do departamento |

**Foreign Keys:**
- `fk_user_department_user`: `user_id` → `users(id)` ON DELETE CASCADE
- `fk_user_department_dept`: `department_id` → `departments(id)` ON DELETE CASCADE

### cameras

Armazena configurações das câmeras de monitoramento.

| Coluna | Tipo | Constraints | Descrição |
|--------|------|-------------|-----------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Identificador único |
| name | VARCHAR(100) | NOT NULL, INDEX | Nome da câmera |
| location | VARCHAR(200) | NOT NULL | Localização física |
| stream_url | VARCHAR(500) | NOT NULL | URL/índice do stream |
| department_id | INT | FOREIGN KEY, NULLABLE | Departamento associado |
| is_active | BOOLEAN | DEFAULT TRUE | Status da câmera |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data de criação |
| selected_labels | JSON | DEFAULT '[]' | EPIs obrigatórios |

**Foreign Keys:**
- `fk_cameras_department`: `department_id` → `departments(id)` ON DELETE SET NULL

**Indexes:**
- `idx_cameras_name` em `name`
- `idx_cameras_department` em `department_id`

**Exemplo selected_labels:**
```json
["helmet", "safety-vest", "gloves"]
```

### alerts

Registra alertas de violações de EPIs.

| Coluna | Tipo | Constraints | Descrição |
|--------|------|-------------|-----------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | Identificador único |
| camera_id | INT | NOT NULL, INDEX | ID da câmera |
| alert_type | VARCHAR(100) | NOT NULL | Tipo de alerta |
| description | VARCHAR(500) | NOT NULL | Descrição do alerta |
| timestamp | DATETIME | DEFAULT CURRENT_TIMESTAMP | Data/hora do alerta |
| is_resolved | BOOLEAN | DEFAULT FALSE | Status de resolução |

**Indexes:**
- `idx_alerts_camera` em `camera_id`
- `idx_alerts_timestamp` em `timestamp`
- `idx_alerts_resolved` em `is_resolved`

## Relacionamentos

### User ←→ Department (Many-to-Many)

```sql
-- Um usuário pode pertencer a vários departamentos
-- Um departamento pode ter vários usuários

SELECT u.name, d.nome 
FROM users u
JOIN user_department ud ON u.id = ud.user_id
JOIN departments d ON d.id = ud.department_id
WHERE u.id = 1;
```

### Department → Camera (One-to-Many)

```sql
-- Um departamento pode ter várias câmeras
-- Uma câmera pertence a um departamento

SELECT d.nome, c.name, c.location
FROM departments d
LEFT JOIN cameras c ON c.department_id = d.id
WHERE d.id = 1;
```

### Camera → Alert (One-to-Many - Soft)

```sql
-- Uma câmera gera vários alertas
-- Não há FK física para manter histórico mesmo após deleção

SELECT c.name, a.alert_type, a.timestamp
FROM cameras c
LEFT JOIN alerts a ON a.camera_id = c.id
WHERE c.id = 1
ORDER BY a.timestamp DESC;
```

## Queries Comuns

### Buscar usuários com seus departamentos

```sql
SELECT 
    u.id,
    u.name,
    u.email,
    u.role,
    GROUP_CONCAT(d.nome) as departamentos
FROM users u
LEFT JOIN user_department ud ON u.id = ud.user_id
LEFT JOIN departments d ON d.id = ud.department_id
GROUP BY u.id;
```

### Câmeras ativas por departamento

```sql
SELECT 
    d.nome as departamento,
    COUNT(c.id) as total_cameras,
    SUM(CASE WHEN c.is_active THEN 1 ELSE 0 END) as cameras_ativas
FROM departments d
LEFT JOIN cameras c ON c.department_id = d.id
GROUP BY d.id;
```

### Alertas não resolvidos das últimas 24h

```sql
SELECT 
    c.name as camera,
    c.location,
    a.alert_type,
    a.description,
    a.timestamp
FROM alerts a
JOIN cameras c ON c.id = a.camera_id
WHERE 
    a.is_resolved = FALSE 
    AND a.timestamp >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
ORDER BY a.timestamp DESC;
```

### Estatísticas do Dashboard

```sql
SELECT 
    (SELECT COUNT(*) FROM cameras) as total_cameras,
    (SELECT COUNT(*) FROM cameras WHERE is_active = TRUE) as active_cameras,
    (SELECT COUNT(*) FROM alerts) as total_alerts,
    (SELECT COUNT(*) FROM alerts WHERE is_resolved = FALSE) as unresolved_alerts,
    (SELECT COUNT(*) FROM users) as total_users;
```

## Migrations

### Histórico de Migrations (Alembic)

```bash
# Lista de migrations aplicadas
923e852e3e89 - add_name_field_to_users
3562953c7703 - update_user_model_for_login_by_email_or_
4987aec610d0 - update_user_model_for_email_and_phone_
fae0288cf561 - remove_username_column
```

### Exemplo de Migration

```python
# alembic/versions/xxx_add_selected_labels_to_cameras.py
def upgrade():
    op.add_column('cameras', sa.Column('selected_labels', 
        sa.JSON(), nullable=True))
    op.execute("UPDATE cameras SET selected_labels = '[]'")

def downgrade():
    op.drop_column('cameras', 'selected_labels')
```

## Backup e Restore

### Backup

```bash
mysqldump -u epiguard -p epiguard > backup_$(date +%Y%m%d).sql
```

### Restore

```bash
mysql -u epiguard -p epiguard < backup_20250116.sql
```

## Otimizações

### Índices Recomendados

```sql
-- Já implementados
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_cameras_department ON cameras(department_id);
CREATE INDEX idx_alerts_camera ON alerts(camera_id);
CREATE INDEX idx_alerts_timestamp ON alerts(timestamp);
```

### Performance Tips

- Use `EXPLAIN` para analisar queries lentas
- Limite resultados com `LIMIT`
- Use `JOIN` ao invés de subqueries quando possível
- Mantenha índices atualizados

## Segurança

### Permissões do Usuário

```sql
-- Usuário da aplicação tem permissões limitadas
GRANT SELECT, INSERT, UPDATE, DELETE ON epiguard.* TO 'epiguard'@'localhost';

-- Admin tem todas as permissões
GRANT ALL PRIVILEGES ON epiguard.* TO 'epiguard_admin'@'localhost';
```

### Boas Práticas

- ✅ Senhas nunca armazenadas em plain text (bcrypt)
- ✅ Use prepared statements (SQLAlchemy ORM)
- ✅ Validação de entrada (Pydantic)
- ✅ Backup regular automático
- ✅ Monitoramento de queries lentas

## Próximos Passos

- [Documentação da API](../api/overview.md)
- [Desenvolvimento](../development/setup.md)
