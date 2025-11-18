# Segurança

Boas práticas de segurança para o sistema EPI-GUARD.

## Autenticação

### Senhas

**✅ Boas práticas:**
- Mínimo 8 caracteres
- Combinação de maiúsculas, minúsculas, números e símbolos
- Senhas únicas por usuário
- Rotação periódica (90 dias)

**❌ Evite:**
- Senhas padrão (`admin`, `123456`)
- Senhas fracas (`senha123`)
- Reutilizar senhas
- Compartilhar credenciais

### JWT Tokens

**Configuração segura:**
```env
# Gere chave forte
SECRET_KEY=$(python -c "import secrets; print(secrets.token_urlsafe(32))")

# Tempo de expiração curto
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

**No Frontend:**
```javascript
// Armazene em localStorage (aceito) ou HttpOnly cookies (mais seguro)
localStorage.setItem('token', access_token)

// Sempre envie via Authorization header
headers: { Authorization: `Bearer ${token}` }

// Limpe ao fazer logout
localStorage.removeItem('token')
```

## Comunicação

### HTTPS/WSS em Produção

**Nginx com SSL:**
```nginx
server {
    listen 443 ssl http2;
    server_name epiguard.com.br;

    ssl_certificate /etc/letsencrypt/live/epiguard.com.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/epiguard.com.br/privkey.pem;
    
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    
    # WebSocket
    location /ws {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}

# Redirecionar HTTP para HTTPS
server {
    listen 80;
    server_name epiguard.com.br;
    return 301 https://$server_name$request_uri;
}
```

### CORS

**Produção:**
```env
# Apenas origens conhecidas
BACKEND_CORS_ORIGINS=["https://epiguard.com.br","https://www.epiguard.com.br"]
```

**❌ NUNCA em produção:**
```env
BACKEND_CORS_ORIGINS=["*"]  # Permite qualquer origem
```

## Banco de Dados

### Permissões Restritas

```sql
-- Usuário da aplicação: apenas necessário
GRANT SELECT, INSERT, UPDATE, DELETE ON epiguard.* TO 'epiguard'@'localhost';

-- Usuário admin: para migrations
GRANT ALL PRIVILEGES ON epiguard.* TO 'epiguard_admin'@'localhost';

-- Remover usuários padrão
DROP USER IF EXISTS ''@'localhost';
DROP USER IF EXISTS 'root'@'%';
```

### Senha Forte

```sql
-- Senha com 16+ caracteres
CREATE USER 'epiguard'@'localhost' IDENTIFIED BY 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6';
```

### Backup Criptografado

```bash
# Backup com compressão e criptografia
mysqldump -u epiguard -p epiguard | gzip | \
openssl enc -aes-256-cbc -salt -out backup.sql.gz.enc

# Restore
openssl enc -aes-256-cbc -d -in backup.sql.gz.enc | \
gunzip | mysql -u epiguard -p epiguard
```

## Servidor

### Firewall

```bash
# UFW (Ubuntu)
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable

# Bloquear SSH de IPs não confiáveis
sudo ufw deny from 203.0.113.0/24 to any port 22
```

### Fail2ban

```bash
# Instalar
sudo apt install fail2ban -y

# Configurar
cat > /etc/fail2ban/jail.local << EOF
[sshd]
enabled = true
port = 22
maxretry = 3
bantime = 3600

[nginx-limit-req]
enabled = true
port = http,https
logpath = /var/log/nginx/error.log
maxretry = 5
EOF

sudo systemctl restart fail2ban
```

### Atualizações

```bash
# Atualizações automáticas de segurança
sudo apt install unattended-upgrades -y
sudo dpkg-reconfigure --priority=low unattended-upgrades
```

## Segredos

### Variáveis de Ambiente

**✅ Correto:**
```bash
# .env (não commitado)
SECRET_KEY=senha_super_secreta_aqui
DATABASE_URL=mysql://user:password@localhost/db
TELEGRAM_BOT_TOKEN=1234567890:ABCdef...
```

**❌ NUNCA:**
```python
# Hardcoded no código
SECRET_KEY = "minha-senha-123"
DATABASE_URL = "mysql://root:root@localhost/db"
```

### .gitignore

```
# .gitignore
.env
.env.*
!.env.example

*.key
*.pem
secrets/
```

### .env.example

```env
# .env.example (commitar este)
DATABASE_URL=mysql+pymysql://usuario:senha@host:porta/database
SECRET_KEY=gere-uma-chave-aqui
TELEGRAM_BOT_TOKEN=seu-token-aqui
TELEGRAM_CHAT_ID=seu-chat-id-aqui
```

## Logs

### Não Logar Dados Sensíveis

**✅ Correto:**
```python
logger.info(f"Login attempt for user: {user.email}")
logger.error(f"Authentication failed for user ID: {user.id}")
```

**❌ NUNCA:**
```python
logger.info(f"Password: {password}")  # ❌
logger.debug(f"Token: {access_token}")  # ❌
logger.info(f"Database URL: {DATABASE_URL}")  # ❌
```

### Rotação de Logs

```bash
# /etc/logrotate.d/epiguard
/var/log/epiguard/*.log {
    daily
    rotate 7
    compress
    delaycompress
    notifempty
    create 0640 epiguard epiguard
}
```

## Validação de Entrada

### SQL Injection

**✅ Use ORM:**
```python
# SQLAlchemy protege automaticamente
user = db.query(User).filter(User.email == email).first()
```

**❌ NUNCA:**
```python
# SQL raw sem sanitização
query = f"SELECT * FROM users WHERE email = '{email}'"
db.execute(query)
```

### XSS

**Frontend:**
```javascript
// ✅ React escapa automaticamente
<div>{user.name}</div>

// ❌ NUNCA use dangerouslySetInnerHTML sem sanitizar
<div dangerouslySetInnerHTML={{__html: user.bio}} />
```

### Rate Limiting

```python
# Implementar rate limiting
from slowapi import Limiter

limiter = Limiter(key_func=get_remote_address)

@app.post("/api/v1/auth/login")
@limiter.limit("5/minute")
async def login(...):
    # ...
```

## Monitoramento

### Alertas de Segurança

```python
# Enviar alerta em eventos críticos
SECURITY_EVENTS = [
    "login_failed_5_times",
    "admin_role_changed",
    "camera_deleted",
    "user_deleted"
]

def send_security_alert(event, details):
    # Email/Telegram para admins
    pass
```

### Auditoria

```python
# Log de ações importantes
class AuditLog(Base):
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer)
    action = Column(String)
    resource = Column(String)
    timestamp = Column(DateTime)
    ip_address = Column(String)

# Usar
log = AuditLog(
    user_id=current_user.id,
    action="camera_deleted",
    resource=f"camera_id:{camera_id}",
    ip_address=request.client.host
)
```

## Checklist de Segurança

### Em Produção

- [ ] HTTPS ativado
- [ ] SECRET_KEY forte e única
- [ ] CORS restrito
- [ ] Firewall configurado
- [ ] Fail2ban ativo
- [ ] Senhas fortes em todos os usuários
- [ ] Backup automático criptografado
- [ ] Logs não contêm dados sensíveis
- [ ] Atualizações automáticas de segurança
- [ ] Monitoramento de falhas de login
- [ ] Auditoria de ações críticas

### Código

- [ ] .env não commitado
- [ ] Sem credenciais hardcoded
- [ ] SQL via ORM (não raw queries)
- [ ] Validação de entrada em todos os endpoints
- [ ] Rate limiting em endpoints públicos
- [ ] Tokens JWT com expiração
- [ ] Sanitização de output (XSS)

## Incidente de Segurança

### Resposta

1. **Isolar:** Desconecte sistema afetado
2. **Investigar:** Analise logs
3. **Conter:** Bloqueie vetor de ataque
4. **Erradicar:** Remova vulnerabilidade
5. **Recuperar:** Restaure de backup seguro
6. **Documentar:** Registre incidente

### Contatos

- 📧 Segurança: security@epiguard.com.br
- 🚨 Emergência: +55 11 9999-9999

## Compliance

### LGPD (Lei Geral de Proteção de Dados)

**Dados coletados:**
- Nome, email, telefone (usuários)
- Imagens de câmeras (temporário)
- Logs de acesso

**Obrigações:**
- Consentimento explícito
- Direito de acesso aos dados
- Direito de exclusão
- Criptografia em trânsito e repouso
- Notificação de vazamentos

## Próximos Passos

- [Deployment](deployment.md)
- [Troubleshooting](troubleshooting.md)
- [Variáveis de Ambiente](environment-variables.md)
