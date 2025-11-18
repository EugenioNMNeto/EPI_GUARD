# Visão Geral da Arquitetura

O EPI-GUARD é construído com uma arquitetura moderna de três camadas, separando responsabilidades e facilitando manutenção e escalabilidade.

## Diagrama de Arquitetura

```
┌─────────────────────────────────────────────────────────────┐
│                     CAMADA DE APRESENTAÇÃO                   │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐   │
│  │           Frontend (React + Vite)                    │   │
│  │  • Dashboard • Câmeras • Usuários • Departamentos   │   │
│  │  • WebSocket Client • HTTP Client (Axios)           │   │
│  └─────────────────────────────────────────────────────┘   │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP/REST + WebSocket
┌──────────────────────▼──────────────────────────────────────┐
│                    CAMADA DE APLICAÇÃO                       │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐   │
│  │           Backend (FastAPI)                          │   │
│  │  ┌──────────────┐  ┌──────────────┐                │   │
│  │  │  API REST    │  │  WebSocket   │                │   │
│  │  │  Endpoints   │  │  Streaming   │                │   │
│  │  └──────────────┘  └──────────────┘                │   │
│  │  ┌──────────────┐  ┌──────────────┐                │   │
│  │  │ Autenticação │  │   ML Engine  │                │   │
│  │  │     JWT      │  │     YOLO     │                │   │
│  │  └──────────────┘  └──────────────┘                │   │
│  └─────────────────────────────────────────────────────┘   │
└──────────────┬─────────────────────┬────────────────────────┘
               │                     │
      ┌────────▼────────┐   ┌───────▼────────┐
      │                  │   │                 │
┌─────▼──────────────┐  │   │  ┌──────────┐  │
│  CAMADA DE DADOS   │  │   │  │  Modelo  │  │
│                    │  │   │  │   YOLO   │  │
│  ┌──────────────┐ │  │   │  │   .pt    │  │
│  │    MySQL     │ │  │   │  └──────────┘  │
│  │              │ │  │   │                 │
│  │ • users      │ │  │   │  Câmeras IP/    │
│  │ • cameras    │ │  │   │  USB/RTSP      │
│  │ • alerts     │ │  │   │                 │
│  │ • depts      │ │  │   └─────────────────┘
│  └──────────────┘ │  │
└───────────────────┘  │
                       │
              ┌────────▼────────┐
              │  Telegram API   │
              │    (Alertas)    │
              └─────────────────┘
```

## Componentes Principais

### Frontend (Client-Side)

**Tecnologias:**
- React 18.2 - Biblioteca UI
- Vite 7.1 - Build tool e dev server
- React Router 6 - Navegação SPA
- Axios - HTTP client
- Native WebSocket - Streaming em tempo real

**Responsabilidades:**
- Interface de usuário
- Autenticação e gerenciamento de sessão
- Consumo da API REST
- Recebimento de streams de vídeo via WebSocket
- Exibição de alertas e notificações

### Backend (Server-Side)

**Tecnologias:**
- FastAPI 0.104 - Framework web assíncrono
- Uvicorn - Servidor ASGI
- SQLAlchemy 2.0 - ORM
- Pydantic 2.5 - Validação de dados
- Python-Jose - JWT tokens
- Passlib - Hash de senhas

**Responsabilidades:**
- API RESTful
- Autenticação e autorização
- Processamento de vídeo
- Inferência de IA (YOLO)
- Gerenciamento de câmeras
- Sistema de alertas
- WebSocket para streaming

### Machine Learning

**Tecnologias:**
- Ultralytics YOLO 8.0 - Modelo de detecção
- OpenCV 4.8 - Processamento de vídeo
- PyTorch - Framework ML (backend do YOLO)

**Responsabilidades:**
- Detecção de objetos (EPIs e pessoas)
- Processamento de frames de vídeo
- Otimização de inferência
- Cache de modelo

### Banco de Dados

**Tecnologia:**
- MySQL 8.0+

**Responsabilidades:**
- Persistência de dados
- Gerenciamento transacional
- Relacionamentos entre entidades

## Fluxo de Dados

### Autenticação

```
┌──────────┐                  ┌──────────┐                  ┌──────────┐
│  Client  │                  │  Backend │                  │ Database │
└────┬─────┘                  └────┬─────┘                  └────┬─────┘
     │                             │                              │
     │ POST /api/v1/auth/login     │                              │
     ├────────────────────────────>│                              │
     │ {email, password}           │                              │
     │                             │ SELECT * FROM users          │
     │                             │ WHERE email = ?              │
     │                             ├─────────────────────────────>│
     │                             │                              │
     │                             │<─────────────────────────────┤
     │                             │ User data                    │
     │                             │                              │
     │                             │ verify_password()            │
     │                             │ create_access_token()        │
     │                             │                              │
     │<────────────────────────────┤                              │
     │ {access_token, user_info}   │                              │
     │                             │                              │
```

### Monitoramento de Câmera (WebSocket)

```
┌──────────┐              ┌──────────┐              ┌──────────┐
│  Client  │              │  Backend │              │  Camera  │
└────┬─────┘              └────┬─────┘              └────┬─────┘
     │                          │                         │
     │ WS /api/v1/cameras/ws/1  │                         │
     ├─────────────────────────>│                         │
     │                          │ Open VideoCapture       │
     │                          ├────────────────────────>│
     │                          │                         │
     │                          │<────────────────────────┤
     │                          │ Frame                   │
     │                          │                         │
     │                          │ YOLO.predict()          │
     │                          │ (Every 60s)             │
     │                          │                         │
     │<─────────────────────────┤                         │
     │ {frame, detections}      │                         │
     │                          │                         │
     │                          │ (Loop continua)         │
     │<─────────────────────────┤                         │
     │ {frame, detections}      │                         │
     │                          │                         │
```

### Geração de Alerta

```
┌──────────┐         ┌──────────┐         ┌──────────┐         ┌──────────┐
│  Camera  │         │  Backend │         │ Database │         │ Telegram │
│ WebSocket│         │    ML    │         │          │         │   API    │
└────┬─────┘         └────┬─────┘         └────┬─────┘         └────┬─────┘
     │                    │                     │                     │
     │ Frame              │                     │                     │
     ├───────────────────>│                     │                     │
     │                    │ YOLO.predict()      │                     │
     │                    │                     │                     │
     │                    │ Detecta: person=1   │                     │
     │                    │ helmet=0 (faltando!)│                     │
     │                    │                     │                     │
     │                    │ Conta violação (1/2)│                     │
     │                    │                     │                     │
     │ Frame              │                     │                     │
     ├───────────────────>│                     │                     │
     │                    │ YOLO.predict()      │                     │
     │                    │                     │                     │
     │                    │ Detecta: person=1   │                     │
     │                    │ helmet=0 (faltando!)│                     │
     │                    │                     │                     │
     │                    │ Conta violação (2/2)│                     │
     │                    │ TRIGGER ALERT!      │                     │
     │                    │                     │                     │
     │                    │ INSERT INTO alerts  │                     │
     │                    ├────────────────────>│                     │
     │                    │                     │                     │
     │                    │ sendPhoto()         │                     │
     │                    ├─────────────────────────────────────────>│
     │                    │                     │                     │
     │                    │                     │              ┌──────▼─────┐
     │                    │                     │              │ Notificação│
     │                    │                     │              │  ao Admin  │
     │                    │                     │              └────────────┘
```

## Padrões Arquiteturais

### Repository Pattern
Acesso ao banco de dados centralizado através de sessions SQLAlchemy.

### Dependency Injection
FastAPI usa DI para fornecer sessions de banco, autenticação, etc.

### DTO Pattern
Pydantic models servem como Data Transfer Objects para validação.

### Singleton Pattern
Modelo YOLO é carregado uma única vez e reutilizado.

### Observer Pattern
WebSocket observa mudanças nas câmeras e envia atualizações.

## Escalabilidade

### Horizontal Scaling

**Frontend:**
- Deploy estático (CDN)
- Múltiplas réplicas atrás de load balancer

**Backend:**
- Stateless (JWT)
- Múltiplas instâncias com load balancer
- ThreadPoolExecutor para processamento paralelo

**Database:**
- Read replicas
- Connection pooling

### Vertical Scaling

- GPU para inferência YOLO
- Mais CPU cores para workers
- Mais RAM para cache

## Segurança

### Camadas de Segurança

1. **Transport Layer**: HTTPS/WSS em produção
2. **Authentication**: JWT tokens
3. **Authorization**: Role-based access control
4. **Validation**: Pydantic schemas
5. **SQL Injection**: SQLAlchemy ORM
6. **Password**: Bcrypt hashing

### Tokens JWT

```json
{
  "sub": "user_id",
  "exp": 1700000000,
  "iat": 1699996400
}
```

## Performance

### Otimizações Implementadas

- **Lazy Loading**: YOLO só carrega quando necessário
- **Model Warmup**: Pre-aquece na inicialização
- **Frame Skip**: Pula frames para reduzir CPU
- **Resize**: Redimensiona frames antes de inferência
- **ThreadPool**: Processamento paralelo de inferência
- **Buffer Size**: Reduz latência do VideoCapture
- **Cooldown**: Evita spam de alertas

### Métricas Típicas

| Operação | Tempo | Recursos |
|----------|-------|----------|
| Load YOLO Model | ~2s | 500MB RAM |
| Inference (CPU) | ~0.3s | 1 core |
| Inference (GPU) | ~0.05s | 2GB VRAM |
| WebSocket latency | <50ms | - |
| API response | <100ms | - |

## Próximos Passos

Para entender melhor cada componente:

- [Arquitetura do Backend](backend.md)
- [Arquitetura do Frontend](frontend.md)
- [Estrutura do Banco de Dados](database.md)
