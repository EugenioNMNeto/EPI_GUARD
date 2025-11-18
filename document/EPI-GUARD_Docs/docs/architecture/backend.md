# Arquitetura do Backend

O backend do EPI-GUARD é construído com FastAPI e segue uma arquitetura em camadas bem definida.

## Estrutura de Diretórios

```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py                 # Ponto de entrada da aplicação
│   │
│   ├── api/                    # Camada de API
│   │   ├── __init__.py
│   │   └── v1/                 # Versionamento da API
│   │       ├── __init__.py
│   │       └── endpoints/      # Controllers/Routes
│   │           ├── auth.py     # Autenticação e registro
│   │           ├── users.py    # Gerenciamento de usuários
│   │           ├── cameras.py  # Gerenciamento de câmeras
│   │           ├── alerts.py   # Gerenciamento de alertas
│   │           ├── dashboard.py # Estatísticas
│   │           └── departments.py # Departamentos
│   │
│   ├── core/                   # Configurações e utilitários core
│   │   ├── config.py           # Configurações da aplicação
│   │   └── security.py         # JWT, hash de senhas
│   │
│   ├── db/                     # Camada de dados
│   │   ├── base.py             # Modelos SQLAlchemy
│   │   └── session.py          # Sessão do banco
│   │
│   ├── ml/                     # Machine Learning
│   │   ├── config.yaml         # Config do YOLO
│   │   └── meu_modelo_atualizado.pt  # Modelo treinado
│   │
│   ├── services/               # Lógica de negócio
│   │   └── __init__.py
│   │
│   └── utils/                  # Utilitários
│       └── phone_utils.py      # Formatação de telefone
│
├── alembic/                    # Migrations
│   ├── env.py
│   ├── script.py.mako
│   └── versions/
│
├── scripts/                    # Scripts auxiliares
│   ├── create_test_user.py
│   └── list_users.py
│
├── .env                        # Variáveis de ambiente
├── alembic.ini                 # Config do Alembic
├── requirements.txt            # Dependências
└── run_server.py               # Script de inicialização
```

## Camadas da Aplicação

### 1. Camada de API (Presentation Layer)

Responsável por receber requisições HTTP e retornar respostas.

**Arquivo:** `app/main.py`

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="EPI-GUARD", version="1.0.0")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(users.router, prefix="/api/v1/users", tags=["Users"])
# ... outros routers
```

**Endpoints:** `app/api/v1/endpoints/`

Cada arquivo de endpoint segue este padrão:

```python
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

router = APIRouter()

class ItemCreate(BaseModel):
    name: str
    
class ItemResponse(BaseModel):
    id: int
    name: str

@router.post("/", response_model=ItemResponse)
async def create_item(
    item: ItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Lógica aqui
    return new_item
```

### 2. Camada de Segurança

**Arquivo:** `app/core/security.py`

#### Hash de Senhas

```python
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)
```

#### JWT Tokens

```python
from jose import JWTError, jwt
from datetime import datetime, timedelta

def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=15))
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise credentials_exception
    return user
```

### 3. Camada de Dados (Data Layer)

**Arquivo:** `app/db/base.py`

Modelos SQLAlchemy que representam as tabelas do banco:

```python
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=True)
    phone = Column(String(20), unique=True, index=True, nullable=True)
    hashed_password = Column(String(255))
    is_active = Column(Boolean, default=True)
    role = Column(String(50), default="user")
    created_at = Column(DateTime, default=datetime.utcnow)
```

**Arquivo:** `app/db/session.py`

Gerenciamento de sessões do banco:

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

### 4. Camada de Machine Learning

**Processamento de Vídeo**

```python
import cv2
from ultralytics import YOLO

# Singleton global
_yolo_model = None

def get_model():
    global _yolo_model
    if _yolo_model is None:
        _yolo_model = YOLO("app/ml/meu_modelo_atualizado.pt")
    return _yolo_model

def run_yolo_inference(model, frame, selected_class_ids):
    if selected_class_ids:
        results = model(frame, conf=0.5, classes=selected_class_ids)
    else:
        results = model(frame, conf=0.5)
    
    detections = []
    for box in results[0].boxes:
        detections.append({
            "class": model.names[int(box.cls)],
            "confidence": float(box.conf),
            "bbox": box.xyxy[0].tolist()
        })
    
    return results[0].plot(), detections
```

**WebSocket para Streaming**

```python
@router.websocket("/ws/{camera_id}")
async def websocket_endpoint(websocket: WebSocket, camera_id: int):
    await websocket.accept()
    
    # Carrega configuração da câmera
    camera = db.query(Camera).filter(Camera.id == camera_id).first()
    
    # Abre VideoCapture
    cap = cv2.VideoCapture(camera.stream_url)
    
    # Loop de streaming
    while True:
        success, frame = cap.read()
        if not success:
            break
        
        # Processa frame com YOLO (a cada intervalo)
        if should_run_inference():
            annotated_frame, detections = run_yolo_inference(model, frame, ...)
        
        # Codifica frame para base64
        _, buffer = cv2.imencode('.jpg', frame)
        frame_base64 = base64.b64encode(buffer).decode('utf-8')
        
        # Envia via WebSocket
        await websocket.send_json({
            "camera_id": camera_id,
            "frame": frame_base64,
            "detections": detections
        })
        
        await asyncio.sleep(0.03)
```

### 5. Sistema de Alertas

**Detecção de Violações**

```python
# Verifica se pessoa está sem EPI obrigatório
person_detected = any(d["class"] == "person" for d in detections)
detected_classes = {d["class"] for d in detections}

if person_detected:
    missing_labels = set(selected_labels) - detected_classes
    
    if missing_labels:
        alert_consecutive_count += 1
        
        # Após 2 detecções consecutivas, envia alerta
        if alert_consecutive_count >= 2:
            send_telegram_alert(camera, missing_labels, frame_base64)
            save_alert_to_db(camera_id, missing_labels)
```

**Envio de Alertas via Telegram**

```python
import requests

def send_telegram_sync(bot_token, chat_id, message, photo_data):
    url = f"https://api.telegram.org/bot{bot_token}/sendPhoto"
    photo_bytes = base64.b64decode(photo_data)
    files = {'photo': ('frame.jpg', photo_bytes, 'image/jpeg')}
    data = {'chat_id': chat_id, 'caption': message}
    response = requests.post(url, files=files, data=data, timeout=10)
```

## Fluxo de Requisição

### Exemplo: Login de Usuário

```
1. POST /api/v1/auth/login
   ↓
2. auth.py: login_for_access_token()
   ↓
3. Valida credenciais (email/phone + senha)
   ↓
4. db.query(User).filter(...).first()
   ↓
5. verify_password(password, user.hashed_password)
   ↓
6. create_access_token({"sub": user.id})
   ↓
7. Retorna: {access_token, user_info}
```

### Exemplo: Monitorar Câmera

```
1. WebSocket /api/v1/cameras/ws/1
   ↓
2. cameras.py: websocket_endpoint()
   ↓
3. Busca config da câmera no DB
   ↓
4. Abre VideoCapture(stream_url)
   ↓
5. Loop infinito:
   a. Lê frame da câmera
   b. A cada 60s: run_yolo_inference()
   c. Detecta violações
   d. Envia frame + detecções via WS
   e. Se violação: send_telegram_alert()
```

## Otimizações de Performance

### 1. Lazy Loading

```python
# YOLO só é carregado quando necessário
_yolo_model = None

def get_model():
    global _yolo_model
    if _yolo_model is None:
        _yolo_model = YOLO("app/ml/meu_modelo_atualizado.pt")
    return _yolo_model
```

### 2. ThreadPool para Inferência

```python
from concurrent.futures import ThreadPoolExecutor

INFERENCE_EXECUTOR = ThreadPoolExecutor(max_workers=4)

# Executa em thread separada para não bloquear event loop
await loop.run_in_executor(
    INFERENCE_EXECUTOR,
    capture_and_process_frame,
    cap, cv2, model, ...
)
```

### 3. Frame Skip e Resize

```python
# Pula frames para reduzir carga
if frame_sequence % (FRAME_SKIP_CYCLES + 1) != 1:
    continue

# Redimensiona para reduzir tempo de inferência
if width > MAX_FRAME_WIDTH:
    scale = MAX_FRAME_WIDTH / width
    frame = cv2.resize(frame, (MAX_FRAME_WIDTH, int(height * scale)))
```

### 4. Cooldown de Alertas

```python
ALERT_COOLDOWN_SECONDS = 300  # 5 minutos

if now - last_alert_ts >= ALERT_COOLDOWN_SECONDS:
    send_telegram_alert(...)
    last_alert_ts = now
```

## Configurações

**Arquivo:** `app/core/config.py`

```python
import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    PROJECT_NAME: str = "EPIGuard"
    VERSION: str = "1.0.0"
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL")
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # CORS
    BACKEND_CORS_ORIGINS: list = [
        "http://localhost:3000",
        "http://localhost:5173"
    ]

settings = Settings()
```

## Migrations (Alembic)

### Criar nova migration

```bash
alembic revision --autogenerate -m "descrição"
```

### Aplicar migrations

```bash
alembic upgrade head
```

### Reverter migration

```bash
alembic downgrade -1
```

## Testes

### Estrutura de Testes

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
```

## Dependências Principais

```
fastapi==0.104.1          # Framework web
uvicorn[standard]==0.24.0 # Servidor ASGI
sqlalchemy==2.0.23        # ORM
pydantic>=2.5.0           # Validação de dados
python-jose[cryptography] # JWT
passlib[bcrypt]           # Hash de senhas
ultralytics==8.0.0        # YOLO
opencv-python==4.8.1      # Processamento de vídeo
pymysql==1.1.0            # Conector MySQL
alembic==1.12.1           # Migrations
python-dotenv==1.0.0      # Variáveis de ambiente
requests==2.31.0          # HTTP client (Telegram)
```

## Boas Práticas Implementadas

✅ **Separation of Concerns**: Camadas bem definidas  
✅ **Dependency Injection**: FastAPI's Depends  
✅ **Type Hints**: Todo código é tipado  
✅ **Async/Await**: Operações assíncronas onde apropriado  
✅ **Environment Variables**: Configuração via .env  
✅ **Database Migrations**: Versionamento do schema  
✅ **Password Hashing**: Senhas nunca em plain text  
✅ **JWT Tokens**: Autenticação stateless  
✅ **CORS**: Configuração adequada para frontend  
✅ **Error Handling**: HTTPException com status codes apropriados  
✅ **Logging**: Logs de operações importantes  

## Próximos Passos

- [Arquitetura do Frontend](frontend.md)
- [Estrutura do Banco de Dados](database.md)
- [Documentação da API](../api/overview.md)
