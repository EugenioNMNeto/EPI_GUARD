# Configuração do Ambiente de Desenvolvimento

Guia para desenvolvedores que desejam contribuir com o projeto.

## Pré-requisitos

- Python 3.10+
- Node.js 16+
- MySQL 8.0+
- Git
- VS Code ou editor de sua preferência

## Setup Inicial

### 1. Fork e Clone

```bash
# Fork no GitHub
# Depois clone seu fork
git clone https://github.com/SEU-USUARIO/EPI_GUARD.git
cd EPI_GUARD

# Adicione o repositório original como upstream
git remote add upstream https://github.com/EugenioNMNeto/EPI_GUARD.git
```

### 2. Backend

```bash
cd backend

# Criar ambiente virtual
python -m venv .venv

# Ativar ambiente virtual
# Windows
.venv\Scripts\activate
# Linux/Mac
source .venv/bin/activate

# Instalar dependências
pip install -r requirements.txt

# Instalar dependências de desenvolvimento
pip install pytest pytest-cov black flake8 mypy
```

### 3. Frontend

```bash
cd frontend

# Instalar dependências
npm install

# Instalar dependências de desenvolvimento
npm install --save-dev @types/react @types/react-dom eslint prettier
```

### 4. Banco de Dados

```sql
CREATE DATABASE epiguard_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'epiguard_dev'@'localhost' IDENTIFIED BY 'dev123';
GRANT ALL PRIVILEGES ON epiguard_dev.* TO 'epiguard_dev'@'localhost';
FLUSH PRIVILEGES;
```

### 5. Configuração

```bash
cd backend
cp .env.example .env
# Edite .env com suas configurações de desenvolvimento
```

`.env` para desenvolvimento:
```env
DATABASE_URL=mysql+pymysql://epiguard_dev:dev123@localhost:3306/epiguard_dev
SECRET_KEY=dev-secret-key-not-for-production
ACCESS_TOKEN_EXPIRE_MINUTES=60
BACKEND_CORS_ORIGINS=["http://localhost:5173"]
```

### 6. Migrations

```bash
cd backend
alembic upgrade head
```

## Estrutura de Branches

- `main` - Branch principal (produção)
- `develop` - Branch de desenvolvimento
- `feature/nome` - Features novas
- `fix/nome` - Correções de bugs
- `docs/nome` - Documentação

### Workflow

```bash
# Sempre comece do develop atualizado
git checkout develop
git pull upstream develop

# Crie uma branch para sua feature
git checkout -b feature/minha-feature

# Faça suas alterações
# ...

# Commit
git add .
git commit -m "feat: adiciona funcionalidade X"

# Push para seu fork
git push origin feature/minha-feature

# Abra um Pull Request no GitHub
```

## Convenções de Código

### Python (Backend)

#### Formatação com Black

```bash
# Formatar código
black app/

# Verificar sem modificar
black --check app/
```

#### Linting com Flake8

```bash
# Verificar código
flake8 app/ --max-line-length=88 --extend-ignore=E203
```

#### Type Checking com MyPy

```bash
# Verificar tipos
mypy app/
```

#### Padrões

- Use type hints em todas as funções
- Docstrings em funções públicas
- Nomes de variáveis descritivos
- Máximo 88 caracteres por linha (Black)

**Exemplo:**

```python
from typing import List, Optional
from pydantic import BaseModel

class UserCreate(BaseModel):
    """Schema para criação de usuário."""
    name: str
    email: Optional[str] = None
    password: str

def create_user(user_data: UserCreate, db: Session) -> User:
    """
    Cria um novo usuário no banco de dados.
    
    Args:
        user_data: Dados do usuário
        db: Sessão do banco de dados
    
    Returns:
        User: Usuário criado
    """
    hashed_password = get_password_hash(user_data.password)
    new_user = User(
        name=user_data.name,
        email=user_data.email,
        hashed_password=hashed_password
    )
    db.add(new_user)
    db.commit()
    return new_user
```

### JavaScript/React (Frontend)

#### Formatação com Prettier

```bash
# Formatar código
npx prettier --write src/

# Verificar sem modificar
npx prettier --check src/
```

#### Linting com ESLint

```bash
# Verificar código
npx eslint src/
```

#### Padrões

- Componentes funcionais com hooks
- Props tipadas quando possível
- Nomes de componentes em PascalCase
- Nomes de arquivos em PascalCase para componentes

**Exemplo:**

```javascript
/**
 * Componente de card de câmera
 */
export default function CameraCard({ camera, onView }) {
  const [isActive, setIsActive] = useState(camera.is_active)

  const handleToggle = async () => {
    try {
      await api.put(`/cameras/${camera.id}`, {
        is_active: !isActive
      })
      setIsActive(!isActive)
    } catch (error) {
      console.error('Erro ao atualizar câmera:', error)
    }
  }

  return (
    <div className="camera-card">
      <h3>{camera.name}</h3>
      <p>{camera.location}</p>
      <button onClick={onView}>Visualizar</button>
      <button onClick={handleToggle}>
        {isActive ? 'Desativar' : 'Ativar'}
      </button>
    </div>
  )
}
```

## Testes

### Backend (Pytest)

```bash
cd backend

# Executar todos os testes
pytest

# Com cobertura
pytest --cov=app --cov-report=html

# Teste específico
pytest tests/test_auth.py

# Ver cobertura
open htmlcov/index.html
```

**Exemplo de teste:**

```python
# tests/test_auth.py
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_login_success():
    response = client.post("/api/v1/auth/login", json={
        "login_identifier": "test@example.com",
        "password": "Test123!"
    })
    assert response.status_code == 200
    assert "access_token" in response.json()

def test_login_invalid_credentials():
    response = client.post("/api/v1/auth/login", json={
        "login_identifier": "test@example.com",
        "password": "wrong"
    })
    assert response.status_code == 401
```

### Frontend (Jest - se configurado)

```bash
cd frontend

# Executar testes
npm test

# Com cobertura
npm test -- --coverage
```

## Debugging

### VS Code Launch Configurations

`.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Python: FastAPI",
      "type": "python",
      "request": "launch",
      "module": "uvicorn",
      "args": [
        "app.main:app",
        "--reload",
        "--port",
        "8000"
      ],
      "jinja": true,
      "justMyCode": false,
      "cwd": "${workspaceFolder}/backend"
    },
    {
      "name": "Python: Current File",
      "type": "python",
      "request": "launch",
      "program": "${file}",
      "console": "integratedTerminal",
      "cwd": "${workspaceFolder}/backend"
    }
  ]
}
```

### Logs de Debug

```python
import logging

logger = logging.getLogger(__name__)
logger.setLevel(logging.DEBUG)

# Usar
logger.debug("Debug message")
logger.info("Info message")
logger.warning("Warning message")
logger.error("Error message")
```

## Migrations

### Criar nova migration

```bash
cd backend

# Auto-gerar migration baseada em mudanças nos models
alembic revision --autogenerate -m "descrição da mudança"

# Migration manual
alembic revision -m "descrição"
```

### Aplicar migrations

```bash
# Aplicar todas pendentes
alembic upgrade head

# Aplicar específica
alembic upgrade +1

# Reverter última
alembic downgrade -1
```

### Ver histórico

```bash
alembic history
alembic current
```

## Pre-commit Hooks

### Setup

```bash
pip install pre-commit

# Criar .pre-commit-config.yaml
cat > .pre-commit-config.yaml << EOF
repos:
  - repo: https://github.com/psf/black
    rev: 23.3.0
    hooks:
      - id: black
        language_version: python3.10

  - repo: https://github.com/pycqa/flake8
    rev: 6.0.0
    hooks:
      - id: flake8
        args: [--max-line-length=88, --extend-ignore=E203]

  - repo: https://github.com/pre-commit/mirrors-prettier
    rev: v3.0.0
    hooks:
      - id: prettier
        files: \.(js|jsx|ts|tsx|css|md|json)$
EOF

# Instalar hooks
pre-commit install
```

## Convenções de Commit

Seguimos [Conventional Commits](https://www.conventionalcommits.org/):

```
<tipo>(<escopo>): <descrição>

[corpo opcional]

[rodapé opcional]
```

**Tipos:**
- `feat`: Nova funcionalidade
- `fix`: Correção de bug
- `docs`: Documentação
- `style`: Formatação
- `refactor`: Refatoração
- `test`: Testes
- `chore`: Manutenção

**Exemplos:**

```bash
git commit -m "feat(cameras): adiciona suporte para RTSP"
git commit -m "fix(auth): corrige validação de telefone"
git commit -m "docs: atualiza guia de instalação"
```

## Próximos Passos

- [Contribuindo](contributing.md)
- [Testes](testing.md)
- [Migrations](migrations.md)
