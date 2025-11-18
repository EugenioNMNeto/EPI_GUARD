# Deployment - Guia de Implantação

Guia completo para deploy do EPI-GUARD em produção.

## Pré-requisitos para Produção

- Servidor Linux (Ubuntu 20.04+ recomendado)
- Python 3.10+
- MySQL 8.0+
- Node.js 16+
- Nginx (para proxy reverso)
- Certificado SSL (Let's Encrypt)
- 4GB+ RAM
- (Opcional) GPU para melhor performance

## Deployment com Docker

### 1. Criar Dockerfile para Backend

```dockerfile
# backend/Dockerfile
FROM python:3.10-slim

WORKDIR /app

# Dependências do sistema
RUN apt-get update && apt-get install -y \
    libgl1-mesa-glx \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Dependências Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Código da aplicação
COPY . .

# Porta
EXPOSE 8000

# Comando
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### 2. Criar Dockerfile para Frontend

```dockerfile
# frontend/Dockerfile
FROM node:16 AS build

WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### 3. Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  db:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: rootpassword
      MYSQL_DATABASE: epiguard
      MYSQL_USER: epiguard
      MYSQL_PASSWORD: epiguard123
    volumes:
      - mysql_data:/var/lib/mysql
    ports:
      - "3306:3306"
    networks:
      - epiguard_network

  backend:
    build: ./backend
    environment:
      DATABASE_URL: mysql+pymysql://epiguard:epiguard123@db:3306/epiguard
      SECRET_KEY: ${SECRET_KEY}
      TELEGRAM_BOT_TOKEN: ${TELEGRAM_BOT_TOKEN}
      TELEGRAM_CHAT_ID: ${TELEGRAM_CHAT_ID}
    depends_on:
      - db
    ports:
      - "8000:8000"
    volumes:
      - ./backend/app/ml:/app/app/ml
    networks:
      - epiguard_network

  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend
    networks:
      - epiguard_network

volumes:
  mysql_data:

networks:
  epiguard_network:
```

### 4. Iniciar com Docker Compose

```bash
# Criar arquivo .env
cp .env.example .env
# Editar .env com suas configurações

# Build e iniciar
docker-compose up -d

# Ver logs
docker-compose logs -f

# Parar
docker-compose down
```

## Deployment Manual

### Backend

#### 1. Preparar Servidor

```bash
# Atualizar sistema
sudo apt update && sudo apt upgrade -y

# Instalar dependências
sudo apt install python3.10 python3.10-venv python3-pip nginx mysql-server -y
```

#### 2. Configurar Aplicação

```bash
# Criar usuário para a aplicação
sudo useradd -m -s /bin/bash epiguard

# Clonar repositório
cd /home/epiguard
sudo -u epiguard git clone https://github.com/EugenioNMNeto/EPI_GUARD.git
cd EPI_GUARD/backend

# Criar ambiente virtual
sudo -u epiguard python3 -m venv .venv
sudo -u epiguard .venv/bin/pip install -r requirements.txt

# Configurar .env
sudo -u epiguard nano .env
```

#### 3. Configurar Systemd

```ini
# /etc/systemd/system/epiguard-backend.service
[Unit]
Description=EPI-GUARD Backend
After=network.target mysql.service

[Service]
Type=simple
User=epiguard
WorkingDirectory=/home/epiguard/EPI_GUARD/backend
Environment="PATH=/home/epiguard/EPI_GUARD/backend/.venv/bin"
ExecStart=/home/epiguard/EPI_GUARD/backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

```bash
# Habilitar e iniciar
sudo systemctl daemon-reload
sudo systemctl enable epiguard-backend
sudo systemctl start epiguard-backend
sudo systemctl status epiguard-backend
```

### Frontend

#### 1. Build

```bash
cd /home/epiguard/EPI_GUARD/frontend

# Configurar .env.production
echo "VITE_API_URL=https://api.epiguard.com.br" > .env.production
echo "VITE_WS_URL=wss://api.epiguard.com.br" >> .env.production

# Build
npm install
npm run build
```

#### 2. Configurar Nginx

```nginx
# /etc/nginx/sites-available/epiguard
server {
    listen 80;
    server_name epiguard.com.br www.epiguard.com.br;

    root /home/epiguard/EPI_GUARD/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /ws {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
    }
}
```

```bash
# Ativar site
sudo ln -s /etc/nginx/sites-available/epiguard /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### 3. Configurar SSL (Let's Encrypt)

```bash
# Instalar Certbot
sudo apt install certbot python3-certbot-nginx -y

# Obter certificado
sudo certbot --nginx -d epiguard.com.br -d www.epiguard.com.br

# Renovação automática
sudo certbot renew --dry-run
```

## Configuração de Banco de Dados

```sql
-- Criar banco
CREATE DATABASE epiguard CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Criar usuário
CREATE USER 'epiguard'@'localhost' IDENTIFIED BY 'senha_forte_aqui';
GRANT ALL PRIVILEGES ON epiguard.* TO 'epiguard'@'localhost';
FLUSH PRIVILEGES;
```

```bash
# Executar migrations
cd /home/epiguard/EPI_GUARD/backend
.venv/bin/alembic upgrade head
```

## Segurança em Produção

### 1. Firewall

```bash
# UFW
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

### 2. Fail2ban

```bash
sudo apt install fail2ban -y

# Configurar
sudo cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

### 3. Variáveis de Ambiente Seguras

```bash
# Nunca commite .env
echo ".env" >> .gitignore

# Use senhas fortes
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

## Monitoramento

### 1. Logs

```bash
# Backend logs
sudo journalctl -u epiguard-backend -f

# Nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### 2. Health Checks

```bash
# Verificar backend
curl http://localhost:8000/health

# Verificar frontend
curl http://localhost
```

### 3. Monitoramento de Recursos

```bash
# Instalar htop
sudo apt install htop -y

# Monitorar
htop
```

## Backup

### Backup Automático do Banco

```bash
# /home/epiguard/backup.sh
#!/bin/bash
BACKUP_DIR="/home/epiguard/backups"
DATE=$(date +%Y%m%d_%H%M%S)
mysqldump -u epiguard -p'senha' epiguard > "$BACKUP_DIR/epiguard_$DATE.sql"
find "$BACKUP_DIR" -name "*.sql" -mtime +7 -delete
```

```bash
# Cron para backup diário
crontab -e
# Adicionar:
0 2 * * * /home/epiguard/backup.sh
```

## Atualização

```bash
# Parar serviços
sudo systemctl stop epiguard-backend

# Atualizar código
cd /home/epiguard/EPI_GUARD
git pull

# Atualizar dependências
cd backend
.venv/bin/pip install -r requirements.txt

# Executar migrations
.venv/bin/alembic upgrade head

# Rebuild frontend
cd ../frontend
npm install
npm run build

# Reiniciar serviços
sudo systemctl start epiguard-backend
sudo systemctl restart nginx
```

## Performance em Produção

### 1. Gunicorn (ao invés de Uvicorn direto)

```bash
pip install gunicorn

# Iniciar com workers
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

### 2. Nginx Cache

```nginx
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=my_cache:10m max_size=1g;

location /api {
    proxy_cache my_cache;
    proxy_cache_valid 200 1m;
    # ...
}
```

### 3. Database Connection Pool

```python
# app/db/session.py
engine = create_engine(
    DATABASE_URL,
    pool_size=20,
    max_overflow=0,
    pool_pre_ping=True
)
```

## Próximos Passos

- [Variáveis de Ambiente](environment-variables.md)
- [Troubleshooting](troubleshooting.md)
- [Segurança](security.md)
