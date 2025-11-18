# Variáveis de Ambiente

Documentação completa de todas as variáveis de ambiente do EPI-GUARD.

## Localização

Crie um arquivo `.env` na pasta `backend/`:

```
EPI_GUARD/
└── backend/
    └── .env   ← Suas configurações aqui
```

## Variáveis Obrigatórias

### DATABASE_URL

Conexão com o banco de dados MySQL.

```env
DATABASE_URL=mysql+pymysql://usuario:senha@host:porta/database
```

**Exemplos:**

```env
# Local
DATABASE_URL=mysql+pymysql://epiguard:senha123@localhost:3306/epiguard

# Remoto
DATABASE_URL=mysql+pymysql://user:pass@db.example.com:3306/epiguard

# Docker
DATABASE_URL=mysql+pymysql://epiguard:senha@db:3306/epiguard
```

### SECRET_KEY

Chave secreta para assinatura de tokens JWT.

```env
SECRET_KEY=sua-chave-super-secreta-aqui
```

**Gerar uma chave:**

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

**Exemplo:**
```env
SECRET_KEY=Xg7Jk2Lm9Pq4Rs5Tv8Wx1Yz3Ab6Cd8Ef0Gh2Ij4Kl6
```

!!! danger "Importante"
    **NUNCA** compartilhe ou comite esta chave no Git!

## Variáveis Opcionais - Segurança

### ALGORITHM

Algoritmo para JWT (padrão: HS256).

```env
ALGORITHM=HS256
```

### ACCESS_TOKEN_EXPIRE_MINUTES

Duração do token de acesso em minutos (padrão: 30).

```env
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

**Valores recomendados:**
- Desenvolvimento: `60` (1 hora)
- Produção: `30` (30 minutos)
- Alta segurança: `15` (15 minutos)

## Variáveis Opcionais - CORS

### BACKEND_CORS_ORIGINS

Origens permitidas para CORS (lista JSON).

```env
BACKEND_CORS_ORIGINS=["http://localhost:3000","http://localhost:5173"]
```

**Produção:**
```env
BACKEND_CORS_ORIGINS=["https://epiguard.com.br","https://www.epiguard.com.br"]
```

## Variáveis Opcionais - Telegram

### TELEGRAM_BOT_TOKEN

Token do bot do Telegram para envio de alertas.

```env
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
```

**Como obter:**
1. Fale com [@BotFather](https://t.me/botfather)
2. Use o comando `/newbot`
3. Copie o token fornecido

### TELEGRAM_CHAT_ID

ID do chat/grupo para receber alertas.

```env
TELEGRAM_CHAT_ID=123456789
```

**Como obter:**
1. Fale com [@userinfobot](https://t.me/userinfobot)
2. O bot enviará seu ID
3. Para grupos: Adicione o bot ao grupo e use o ID do grupo

## Variáveis Opcionais - Câmeras

### CAMERA_INFERENCE_WORKERS

Número de workers para processamento paralelo de inferência.

```env
CAMERA_INFERENCE_WORKERS=4
```

**Valores recomendados:**
- CPU fraca: `2`
- CPU média: `4`
- CPU forte: `8`
- GPU: `4-8`

### CAMERA_TARGET_FPS

FPS alvo para inferência (frames processados por segundo).

```env
CAMERA_TARGET_FPS=0.0166
```

**Exemplos:**
- `1.0` = 1 frame por segundo
- `0.5` = 1 frame a cada 2 segundos
- `0.0166` = 1 frame a cada 60 segundos (padrão)

### CAMERA_INFERENCE_INTERVAL_SECONDS

Intervalo em segundos entre cada inferência YOLO.

```env
CAMERA_INFERENCE_INTERVAL_SECONDS=60
```

**Valores recomendados:**
- Alta frequência: `30` (30 segundos)
- Média frequência: `60` (1 minuto) - padrão
- Baixa frequência: `120` (2 minutos)
- Economia: `300` (5 minutos)

### CAMERA_FRAME_SKIP

Número de frames a pular entre cada frame processado.

```env
CAMERA_FRAME_SKIP=0
```

**Exemplos:**
- `0` = Processa todos os frames (padrão)
- `1` = Pula 1, processa 1
- `2` = Pula 2, processa 1

### CAMERA_MAX_FRAME_WIDTH

Largura máxima do frame em pixels (redimensiona automaticamente).

```env
CAMERA_MAX_FRAME_WIDTH=960
```

**Valores recomendados:**
- Alta qualidade: `1280`
- Média qualidade: `960` (padrão)
- Baixa qualidade: `640`
- Performance: `480`

## Exemplo Completo

### Desenvolvimento

```env
# =============================================================================
# DATABASE
# =============================================================================
DATABASE_URL=mysql+pymysql://epiguard:senha123@localhost:3306/epiguard

# =============================================================================
# SECURITY
# =============================================================================
SECRET_KEY=dev-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60

# =============================================================================
# CORS
# =============================================================================
BACKEND_CORS_ORIGINS=["http://localhost:3000","http://localhost:5173","http://localhost:5174"]

# =============================================================================
# TELEGRAM (Optional)
# =============================================================================
# TELEGRAM_BOT_TOKEN=
# TELEGRAM_CHAT_ID=

# =============================================================================
# CAMERA SETTINGS
# =============================================================================
CAMERA_INFERENCE_WORKERS=4
CAMERA_TARGET_FPS=0.0166
CAMERA_INFERENCE_INTERVAL_SECONDS=60
CAMERA_FRAME_SKIP=0
CAMERA_MAX_FRAME_WIDTH=960
```

### Produção

```env
# =============================================================================
# DATABASE
# =============================================================================
DATABASE_URL=mysql+pymysql://epiguard:SenhaForte123!@epiguard.mysql.db.com:3306/epiguard

# =============================================================================
# SECURITY
# =============================================================================
SECRET_KEY=Xg7Jk2Lm9Pq4Rs5Tv8Wx1Yz3Ab6Cd8Ef0Gh2Ij4Kl6Mn8Op0Qr2St4
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# =============================================================================
# CORS
# =============================================================================
BACKEND_CORS_ORIGINS=["https://epiguard.com.br","https://www.epiguard.com.br"]

# =============================================================================
# TELEGRAM
# =============================================================================
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=-1001234567890

# =============================================================================
# CAMERA SETTINGS
# =============================================================================
CAMERA_INFERENCE_WORKERS=8
CAMERA_TARGET_FPS=0.0166
CAMERA_INFERENCE_INTERVAL_SECONDS=60
CAMERA_FRAME_SKIP=0
CAMERA_MAX_FRAME_WIDTH=960
```

## Validação

### Verificar Configurações

```python
# backend/check_config.py
from app.core.config import settings

print(f"PROJECT_NAME: {settings.PROJECT_NAME}")
print(f"DATABASE_URL: {settings.DATABASE_URL}")
print(f"SECRET_KEY: {'*' * 20} (oculto)")
print(f"CORS_ORIGINS: {settings.BACKEND_CORS_ORIGINS}")
```

```bash
cd backend
python check_config.py
```

### Teste de Conexão com Banco

```bash
python -c "
from app.db.session import SessionLocal
db = SessionLocal()
print('✓ Conexão com banco OK')
db.close()
"
```

## Segurança

### ✅ Boas Práticas

- Use senhas fortes e únicas
- Gere SECRET_KEY aleatoriamente
- Nunca comite .env no Git
- Use .env.example como template
- Rotacione SECRET_KEY periodicamente
- Use HTTPS em produção
- Limite CORS_ORIGINS às origens necessárias

### ❌ Evite

- Senhas fracas ou padrão
- SECRET_KEY simples ou previsível
- Compartilhar .env publicamente
- Usar mesma SECRET_KEY em múltiplos ambientes
- CORS aberto (`["*"]`) em produção

## Template (.env.example)

Crie um `.env.example` para documentar variáveis necessárias:

```env
# Database
DATABASE_URL=mysql+pymysql://usuario:senha@host:porta/database

# Security
SECRET_KEY=gere-uma-chave-aqui
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# CORS
BACKEND_CORS_ORIGINS=["http://localhost:5173"]

# Telegram (Optional)
#TELEGRAM_BOT_TOKEN=
#TELEGRAM_CHAT_ID=

# Camera Settings (Optional)
#CAMERA_INFERENCE_WORKERS=4
#CAMERA_INFERENCE_INTERVAL_SECONDS=60
#CAMERA_MAX_FRAME_WIDTH=960
```

## Troubleshooting

### Erro: "No module named 'dotenv'"

```bash
pip install python-dotenv
```

### Erro: "DATABASE_URL not found"

Certifique-se de que:
1. Arquivo `.env` existe em `backend/`
2. Variável está corretamente definida
3. Não há espaços extras

### Variáveis não carregam

```python
# Verifique se load_dotenv() é chamado
from dotenv import load_dotenv
load_dotenv()
```

## Próximos Passos

- [Deployment](deployment.md)
- [Troubleshooting](troubleshooting.md)
- [Segurança](security.md)
