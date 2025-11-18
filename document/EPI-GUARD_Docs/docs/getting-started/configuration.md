# Configuração Inicial

Após a instalação, você precisa configurar o EPI-GUARD para seu ambiente específico.

## Variáveis de Ambiente

O EPI-GUARD utiliza variáveis de ambiente para configuração. Crie um arquivo `.env` na pasta `backend/`:

### Configurações Essenciais

```env
# =============================================================================
# DATABASE
# =============================================================================
DATABASE_URL=mysql+pymysql://usuario:senha@host:porta/database

# =============================================================================
# SECURITY
# =============================================================================
SECRET_KEY=sua-chave-secreta-super-forte-aqui
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# =============================================================================
# CORS - Origens permitidas
# =============================================================================
BACKEND_CORS_ORIGINS=["http://localhost:3000","http://localhost:5173"]
```

### Configurações de Câmeras (Opcional)

```env
# =============================================================================
# CAMERA SETTINGS
# =============================================================================

# Número de workers para processamento paralelo de inferência
# Padrão: número de CPUs disponíveis
CAMERA_INFERENCE_WORKERS=4

# FPS alvo para inferência (frames processados por segundo)
# 0.0166 = 1 frame a cada 60 segundos
CAMERA_TARGET_FPS=0.0166

# Intervalo em segundos entre cada inferência YOLO
# 60 = uma detecção por minuto
CAMERA_INFERENCE_INTERVAL_SECONDS=60

# Pular frames para reduzir processamento
# 0 = processa todos os frames
CAMERA_FRAME_SKIP=0

# Largura máxima do frame (redimensiona automaticamente)
# 960 pixels é um bom equilíbrio entre qualidade e performance
CAMERA_MAX_FRAME_WIDTH=960
```

### Configurações do Telegram (Opcional)

Para receber alertas via Telegram:

```env
# =============================================================================
# TELEGRAM ALERTS
# =============================================================================
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=123456789
```

!!! tip "Como obter credenciais do Telegram"
    1. **Bot Token**: Fale com [@BotFather](https://t.me/botfather) no Telegram
    2. **Chat ID**: Fale com [@userinfobot](https://t.me/userinfobot) para obter seu ID

## Configuração do Banco de Dados

### Criação do Banco

```sql
-- Conecte ao MySQL como root
mysql -u root -p

-- Crie o banco de dados
CREATE DATABASE epiguard 
  CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

-- Crie o usuário
CREATE USER 'epiguard'@'localhost' IDENTIFIED BY 'SenhaForte123!';

-- Conceda permissões
GRANT ALL PRIVILEGES ON epiguard.* TO 'epiguard'@'localhost';

-- Aplique as mudanças
FLUSH PRIVILEGES;

-- Verifique
SHOW DATABASES;
```

### Execute as Migrations

```bash
cd backend
alembic upgrade head
```

Você deve ver algo como:
```
INFO  [alembic.runtime.migration] Running upgrade  -> 3562953c7703, update user model
INFO  [alembic.runtime.migration] Running upgrade 3562953c7703 -> 4987aec610d0, update user model for email
...
```

## Estrutura de Diretórios

Certifique-se de que sua estrutura está assim:

```
EPI_GUARD/
├── backend/
│   ├── .env                    # ← Suas configurações aqui
│   ├── .venv/                  # Ambiente virtual Python
│   ├── alembic/                # Migrations
│   ├── app/
│   │   ├── api/                # Endpoints REST
│   │   ├── core/               # Config e segurança
│   │   ├── db/                 # Modelos e sessão
│   │   ├── ml/
│   │   │   └── meu_modelo_atualizado.pt  # ← Modelo YOLO aqui
│   │   └── main.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   └── package.json
└── document/
    └── EPI-GUARD_Docs/
```

## Configuração do Frontend

### Arquivo de Configuração da API

Edite `frontend/src/api/api.js` se necessário:

```javascript
// URL base da API
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// URL WebSocket
const WS_BASE_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8000';
```

Para produção, crie `frontend/.env.production`:

```env
VITE_API_URL=https://api.epiguard.com.br
VITE_WS_URL=wss://api.epiguard.com.br
```

## Criando o Primeiro Usuário Admin

### Opção 1: Via Script Python

```bash
cd backend
python scripts/create_test_user.py
```

### Opção 2: Via API

```bash
curl -X POST "http://localhost:8000/api/v1/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Administrador",
    "email": "admin@epiguard.com",
    "password": "Admin123!",
    "role": "admin"
  }'
```

### Opção 3: Direto no Banco de Dados

```python
# Em um console Python com ambiente virtual ativo
from app.db.session import SessionLocal
from app.db.base import User
from app.core.security import get_password_hash

db = SessionLocal()

admin = User(
    name="Administrador",
    email="admin@epiguard.com",
    hashed_password=get_password_hash("Admin123!"),
    role="admin",
    is_active=True
)

db.add(admin)
db.commit()
db.close()
print("✓ Admin criado com sucesso!")
```

## Configuração de Performance

### Para Ambientes com GPU

Se você tem GPU NVIDIA com CUDA:

```bash
# Instale PyTorch com suporte CUDA
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu118

# Verifique se CUDA está disponível
python -c "import torch; print('CUDA disponível:', torch.cuda.is_available())"
```

### Para Ambientes sem GPU

Ajuste as configurações no `.env`:

```env
# Reduza workers para não sobrecarregar CPU
CAMERA_INFERENCE_WORKERS=2

# Aumente intervalo entre inferências
CAMERA_INFERENCE_INTERVAL_SECONDS=120

# Reduza resolução máxima
CAMERA_MAX_FRAME_WIDTH=640
```

## Testando a Configuração

### 1. Teste o Backend

```bash
cd backend
uvicorn app.main:app --reload
```

Acesse: `http://localhost:8000/docs` para ver a documentação interativa da API.

### 2. Teste o Frontend

```bash
cd frontend
npm run dev
```

Acesse: `http://localhost:5173`

### 3. Teste a Detecção YOLO

```bash
cd backend
python -c "
from app.ml import *
from ultralytics import YOLO
import numpy as np

model = YOLO('app/ml/meu_modelo_atualizado.pt')
dummy_frame = np.zeros((480, 640, 3), dtype=np.uint8)
results = model(dummy_frame, conf=0.5)
print('✓ Modelo YOLO carregado e funcionando!')
print(f'Classes disponíveis: {model.names}')
"
```

### 4. Teste Conexão com Banco

```bash
cd backend
python -c "
from app.db.session import SessionLocal
from app.db.base import User

db = SessionLocal()
count = db.query(User).count()
print(f'✓ Conexão OK! Usuários no banco: {count}')
db.close()
"
```

## Configurações Avançadas

### Múltiplas Instâncias

Para rodar múltiplas instâncias do backend (load balancing):

```bash
# Instância 1
uvicorn app.main:app --host 0.0.0.0 --port 8000

# Instância 2
uvicorn app.main:app --host 0.0.0.0 --port 8001
```

### Logs Personalizados

Crie `logging.conf`:

```ini
[loggers]
keys=root,uvicorn

[handlers]
keys=console,file

[formatters]
keys=default

[logger_root]
level=INFO
handlers=console,file

[logger_uvicorn]
level=INFO
handlers=console
qualname=uvicorn
propagate=0

[handler_console]
class=StreamHandler
level=INFO
formatter=default
args=(sys.stdout,)

[handler_file]
class=FileHandler
level=INFO
formatter=default
args=('app.log', 'a')

[formatter_default]
format=%(asctime)s - %(name)s - %(levelname)s - %(message)s
```

## Próximos Passos

Agora que o sistema está configurado:

1. [Faça o primeiro uso](first-use.md) do sistema
2. Configure [câmeras e departamentos](../ml/camera-setup.md)
3. Explore as [funcionalidades avançadas](../guides/deployment.md)

## Troubleshooting

### Erro: "Access denied for user"

Verifique as credenciais no `.env` e permissões do MySQL.

### Erro: "Module not found"

Certifique-se de que o ambiente virtual está ativado:
```bash
which python  # Linux/Mac
where python  # Windows
# Deve apontar para .venv/
```

### Performance Lenta

1. Reduza `CAMERA_INFERENCE_WORKERS`
2. Aumente `CAMERA_INFERENCE_INTERVAL_SECONDS`
3. Reduza `CAMERA_MAX_FRAME_WIDTH`
4. Use GPU se disponível
