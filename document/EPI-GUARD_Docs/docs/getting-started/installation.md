# Instalação

Este guia irá ajudá-lo a instalar e configurar o EPI-GUARD em seu ambiente.

## Pré-requisitos

Antes de começar, certifique-se de ter os seguintes requisitos instalados:

### Requisitos Obrigatórios

- **Python 3.10+** (recomendado 3.10-3.12)
- **Node.js 16+** e npm
- **MySQL 8.0+**
- **Git**

### Requisitos Opcionais

- **GPU NVIDIA com CUDA**: Para melhor performance na detecção (recomendado)
- **Docker**: Para deployment em containers

## Verificando os Pré-requisitos

```bash
# Verificar Python
python --version
# Deve retornar: Python 3.10.x ou superior

# Verificar Node.js
node --version
# Deve retornar: v16.x.x ou superior

# Verificar MySQL
mysql --version
# Deve retornar: mysql Ver 8.0.x

# Verificar Git
git --version
```

## Instalação do Backend

### 1. Clone o Repositório

```bash
git clone https://github.com/EugenioNMNeto/EPI_GUARD.git
cd EPI_GUARD
```

### 2. Crie o Ambiente Virtual Python

```bash
cd backend
python -m venv .venv
```

### 3. Ative o Ambiente Virtual

=== "Windows (PowerShell)"
    ```powershell
    .venv\Scripts\activate
    ```

=== "Windows (CMD)"
    ```cmd
    .venv\Scripts\activate.bat
    ```

=== "Linux/Mac"
    ```bash
    source .venv/bin/activate
    ```

!!! tip "Dica"
    Você saberá que o ambiente está ativado quando ver `(.venv)` no início da linha de comando.

### 4. Instale as Dependências

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

!!! warning "Atenção"
    A instalação pode demorar alguns minutos, especialmente para baixar o PyTorch e YOLO.

### 5. Verifique a Instalação

```bash
python -c "from ultralytics import YOLO; import cv2; print('✓ Dependências OK')"
```

## Instalação do Frontend

### 1. Navegue até o Diretório Frontend

```bash
cd ../frontend
```

### 2. Instale as Dependências

```bash
npm install
```

!!! info "Informação"
    Se encontrar erros, tente limpar o cache: `npm cache clean --force`

### 3. Verifique a Instalação

```bash
npm list react react-dom
```

## Configuração do Banco de Dados

### 1. Crie o Banco de Dados MySQL

```sql
CREATE DATABASE epiguard CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'epiguard'@'localhost' IDENTIFIED BY 'sua_senha_segura';
GRANT ALL PRIVILEGES ON epiguard.* TO 'epiguard'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Configure a String de Conexão

Crie um arquivo `.env` na pasta `backend`:

```env
# Database
DATABASE_URL=mysql+pymysql://epiguard:sua_senha_segura@localhost/epiguard

# Security
SECRET_KEY=gere-uma-chave-secreta-forte-aqui
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# CORS (ajuste conforme necessário)
BACKEND_CORS_ORIGINS=["http://localhost:3000", "http://localhost:5173"]

# Telegram (opcional - para alertas)
TELEGRAM_BOT_TOKEN=seu_token_aqui
TELEGRAM_CHAT_ID=seu_chat_id_aqui

# Camera Settings (opcional)
CAMERA_INFERENCE_WORKERS=4
CAMERA_TARGET_FPS=0.0166
CAMERA_INFERENCE_INTERVAL_SECONDS=60
CAMERA_MAX_FRAME_WIDTH=960
```

!!! tip "Gerar SECRET_KEY"
    ```bash
    python -c "import secrets; print(secrets.token_urlsafe(32))"
    ```

### 3. Execute as Migrations

```bash
cd backend
alembic upgrade head
```

## Instalação do Modelo YOLO

O modelo YOLO deve estar localizado em `backend/app/ml/meu_modelo_atualizado.pt`.

!!! note "Nota"
    Se você não tem o modelo treinado, entre em contato com a equipe para obtê-lo.

## Verificação Final

### 1. Teste o Backend

```bash
cd backend
uvicorn app.main:app --reload
```

Acesse: `http://localhost:8000/health`

Você deve ver: `{"status": "healthy"}`

### 2. Teste o Frontend

```bash
cd frontend
npm run dev
```

Acesse: `http://localhost:5173`

Você deve ver a tela de login do EPI-GUARD.

## Próximos Passos

Agora que o sistema está instalado:

1. [Configure o sistema](configuration.md) com suas preferências
2. [Crie seu primeiro usuário](first-use.md) e comece a usar
3. Explore a [documentação da API](../api/overview.md)

## Problemas Comuns

### Erro: ModuleNotFoundError: ultralytics

**Solução**: Certifique-se de que o ambiente virtual está ativado e execute:
```bash
pip install ultralytics
```

### Erro ao abrir webcam no Windows

**Solução**: O OpenCV pode precisar do backend DirectShow:
```python
cv2.VideoCapture(0, cv2.CAP_DSHOW)
```

### Erro de conexão com MySQL

**Solução**: Verifique se:
- O MySQL está rodando
- As credenciais no `.env` estão corretas
- O banco de dados foi criado

### GPU não está sendo usada

**Solução**: Instale PyTorch com suporte CUDA:
```bash
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu118
```

## Suporte

Se encontrar problemas não listados aqui:

- Consulte o [Guia de Troubleshooting](../guides/troubleshooting.md)
- Abra uma [issue no GitHub](https://github.com/EugenioNMNeto/EPI_GUARD/issues)
