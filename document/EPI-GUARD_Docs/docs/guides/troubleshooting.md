# Troubleshooting - Solução de Problemas

Guia para resolver problemas comuns do EPI-GUARD.

## Problemas de Instalação

### ModuleNotFoundError: ultralytics

**Problema:**
```
ModuleNotFoundError: No module named 'ultralytics'
```

**Solução:**
```bash
# Certifique-se de que o ambiente virtual está ativo
.venv\Scripts\activate  # Windows
source .venv/bin/activate  # Linux/Mac

# Reinstale as dependências
pip install -r requirements.txt
```

### Erro ao compilar bcrypt

**Problema:**
```
error: Microsoft Visual C++ 14.0 or greater is required
```

**Solução (Windows):**
1. Instale [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
2. Ou use versão wheel pre-compilada:
```bash
pip install --only-binary :all: bcrypt
```

## Problemas de Banco de Dados

### Access denied for user

**Problema:**
```
sqlalchemy.exc.OperationalError: (pymysql.err.OperationalError) (1045, "Access denied for user 'epiguard'@'localhost'")
```

**Solução:**
1. Verifique credenciais no `.env`
2. Recrie o usuário no MySQL:
```sql
DROP USER IF EXISTS 'epiguard'@'localhost';
CREATE USER 'epiguard'@'localhost' IDENTIFIED BY 'nova_senha';
GRANT ALL PRIVILEGES ON epiguard.* TO 'epiguard'@'localhost';
FLUSH PRIVILEGES;
```

### Can't connect to MySQL server

**Problema:**
```
Can't connect to MySQL server on 'localhost'
```

**Solução:**
```bash
# Verificar se MySQL está rodando
# Windows
net start MySQL80

# Linux
sudo systemctl start mysql
sudo systemctl status mysql
```

## Problemas com Câmeras

### Webcam não abre no Windows

**Problema:**
Webcam não abre ou fica travada.

**Solução:**
```python
# Use CAP_DSHOW no Windows
cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)
```

### Stream RTSP não conecta

**Problema:**
```
[WS] Falha ao abrir stream da câmera
```

**Solução:**
1. Teste a URL com VLC primeiro
2. Verifique firewall e portas
3. Confirme credenciais de autenticação
4. Use formato correto:
```
rtsp://usuario:senha@ip:porta/caminho
```

### Performance muito lenta

**Problema:**
FPS baixo, delay alto no streaming.

**Solução:**
```env
# Ajuste no .env
CAMERA_INFERENCE_WORKERS=2
CAMERA_INFERENCE_INTERVAL_SECONDS=120
CAMERA_MAX_FRAME_WIDTH=640
```

## Problemas com YOLO

### Model not found

**Problema:**
```
FileNotFoundError: [Errno 2] No such file or directory: 'app/ml/meu_modelo_atualizado.pt'
```

**Solução:**
1. Certifique-se de que o modelo está em `backend/app/ml/`
2. Verifique o caminho no código
3. Baixe o modelo correto

### CUDA out of memory

**Problema:**
```
torch.cuda.OutOfMemoryError: CUDA out of memory
```

**Solução:**
1. Reduza resolução dos frames
2. Diminua número de workers
3. Use CPU ao invés de GPU:
```python
model.to('cpu')
```

## Problemas de Autenticação

### Token expirado

**Problema:**
```
401 Unauthorized: Token has expired
```

**Solução:**
Faça login novamente:
```javascript
// Frontend
localStorage.removeItem('token')
window.location.href = '/login'
```

### CORS Error

**Problema:**
```
Access to fetch at 'http://localhost:8000/api/v1/...' from origin 'http://localhost:5173' has been blocked by CORS policy
```

**Solução:**
```env
# Adicione a origem no .env
BACKEND_CORS_ORIGINS=["http://localhost:5173","http://localhost:3000"]
```

## Problemas com WebSocket

### WebSocket disconnects

**Problema:**
WebSocket desconecta aleatoriamente.

**Solução:**
1. Verifique firewall
2. Configure keep-alive:
```javascript
const ws = new WebSocket('ws://...')
setInterval(() => {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({type: 'ping'}))
  }
}, 30000)
```

### WebSocket não conecta

**Problema:**
```
WebSocket connection failed
```

**Solução:**
1. Verifique URL (ws:// ou wss://)
2. Teste em outro navegador
3. Verifique proxy/firewall
4. Em produção use WSS (WebSocket Secure)

## Problemas de Telegram

### Bot não envia mensagens

**Problema:**
Alertas não chegam no Telegram.

**Solução:**
1. Verifique token e chat_id
2. Teste manualmente:
```bash
curl "https://api.telegram.org/bot<TOKEN>/sendMessage?chat_id=<CHAT_ID>&text=Teste"
```
3. Certifique-se de que iniciou conversa com o bot

### Invalid bot token

**Problema:**
```
[TELEGRAM] ❌ Erro ao enviar alerta: 401
```

**Solução:**
1. Gere novo token com @BotFather
2. Atualize `.env`
3. Reinicie backend

## Problemas de Performance

### Alto uso de CPU

**Problema:**
CPU em 100% constante.

**Solução:**
```env
# Reduza workers e aumente intervalo
CAMERA_INFERENCE_WORKERS=2
CAMERA_INFERENCE_INTERVAL_SECONDS=180
CAMERA_FRAME_SKIP=2
```

### Alto uso de RAM

**Problema:**
Memória aumentando continuamente.

**Solução:**
1. Reduza resolução:
```env
CAMERA_MAX_FRAME_WIDTH=480
```
2. Reinicie backend periodicamente (cron)
3. Use garbage collector:
```python
import gc
gc.collect()
```

## Problemas em Produção

### 502 Bad Gateway (Nginx)

**Problema:**
Nginx retorna 502.

**Solução:**
```bash
# Verificar se backend está rodando
sudo systemctl status epiguard-backend

# Ver logs
sudo journalctl -u epiguard-backend -n 50

# Reiniciar
sudo systemctl restart epiguard-backend
```

### SSL Certificate errors

**Problema:**
Certificado SSL inválido/expirado.

**Solução:**
```bash
# Renovar Let's Encrypt
sudo certbot renew

# Verificar validade
sudo certbot certificates
```

## Logs e Debugging

### Ativar logs detalhados

```python
# app/main.py
import logging

logging.basicConfig(
    level=logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
```

### Ver logs em produção

```bash
# Backend logs
sudo journalctl -u epiguard-backend -f

# Nginx logs
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log

# MySQL logs
sudo tail -f /var/log/mysql/error.log
```

## Ferramentas de Diagnóstico

### Testar conectividade

```bash
# Testar backend
curl http://localhost:8000/health

# Testar MySQL
mysql -u epiguard -p -e "SELECT 1"

# Testar webcam
python -c "import cv2; cap=cv2.VideoCapture(0); print('OK' if cap.isOpened() else 'FAIL')"
```

### Monitorar recursos

```bash
# CPU e RAM
htop

# Uso de disco
df -h

# Processos Python
ps aux | grep python

# Conexões de rede
netstat -tulpn | grep :8000
```

## Quando Buscar Ajuda

Se o problema persistir:

1. 📖 Revise a [documentação completa](../index.md)
2. 🔍 Busque no [GitHub Issues](https://github.com/EugenioNMNeto/EPI_GUARD/issues)
3. 🐛 Abra nova issue com:
   - Descrição do problema
   - Logs relevantes
   - Versões (Python, MySQL, etc.)
   - Steps to reproduce
4. 📧 Contate suporte: suporte@epiguard.com.br

## Próximos Passos

- [Deployment](deployment.md)
- [Variáveis de Ambiente](environment-variables.md)
- [Segurança](security.md)
