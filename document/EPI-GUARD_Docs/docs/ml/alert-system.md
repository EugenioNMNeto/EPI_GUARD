# Sistema de Alertas

Como funciona o sistema automático de detecção de violações e envio de alertas.

## Visão Geral

O sistema de alertas do EPI-GUARD detecta quando uma pessoa está sem EPIs obrigatórios e envia notificações via Telegram.

## Fluxo de Detecção

```
1. Frame capturado da câmera
          ↓
2. Inferência YOLO
          ↓
3. Pessoa detectada?
   │
   ├─ Não → Reseta contador
   │
   └─ Sim → Verifica EPIs obrigatórios
               │
               ├─ Todos presentes → Reseta contador
               │
               └─ EPIs faltando → Incrementa contador
                                      │
                                      └─ Contador >= 2?
                                         │
                                         └─ Sim → ALERTA!
```

## Lógica de Violação

### Código

```python
# Detecções da câmera
person_detected = any(d["class"] == "person" for d in detections)
detected_classes = {d["class"] for d in detections}

# EPIs obrigatórios configurados para esta câmera
selected_labels = camera.selected_labels  # Ex: ["helmet", "safety-vest"]

# Verifica violação
if person_detected:
    missing_labels = set(selected_labels) - detected_classes
    
    if missing_labels:
        # Pessoa SEM EPI obrigatório
        alert_consecutive_count += 1
        print(f"[ALERT] Violação detectada: falta {missing_labels}")
        
        # Após 2 detecções consecutivas
        if alert_consecutive_count >= 2:
            # Verifica cooldown (5 minutos)
            now = time.time()
            if now - last_alert_ts >= ALERT_COOLDOWN_SECONDS:
                # ENVIA ALERTA
                send_telegram_alert(camera, missing_labels, frame)
                save_alert_to_db(camera_id, missing_labels)
                last_alert_ts = now
                alert_consecutive_count = 0
    else:
        # Pessoa COM todos os EPIs
        if alert_consecutive_count > 0:
            print("[ALERT] Pessoa agora está com EPIs completos")
            alert_consecutive_count = 0
else:
    # Nenhuma pessoa detectada
    if alert_consecutive_count > 0:
        alert_consecutive_count = 0
```

## Parâmetros Configuráveis

### Detecções Consecutivas

```python
CONSECUTIVE_DETECTIONS_REQUIRED = 2
```

Por que 2 detecções?
- ✅ Reduz falsos positivos
- ✅ Confirma que não é erro momentâneo
- ✅ Dá tempo para pessoa colocar EPI

### Cooldown entre Alertas

```python
ALERT_COOLDOWN_SECONDS = 300  # 5 minutos
```

Por que cooldown?
- ✅ Evita spam de notificações
- ✅ Dá tempo para ação corretiva
- ✅ Não sobrecarrega sistema

### Intervalo de Inferência

```env
CAMERA_INFERENCE_INTERVAL_SECONDS=60
```

- Detecção executada a cada 60 segundos
- Entre detecções: apenas streaming de vídeo
- Economiza CPU/GPU

## Alerta via Telegram

### Mensagem

```
🚨 ALERTA DE SEGURANÇA 🚨

📍 Local: Câmera Produção A1
🏢 Departamento: Linha de Montagem - Setor A
⏰ Horário: 16/01/2025 14:30:45

⚠️ VIOLAÇÃO DETECTADA:
Pessoa detectada sem os seguintes EPIs obrigatórios:
helmet, safety-vest

📊 Detecções consecutivas: 2
```

### Foto da Ocorrência

- Frame onde violação foi detectada
- Enviado junto com a mensagem
- Formato: JPEG base64

### Implementação

```python
def send_telegram_sync(bot_token, chat_id, message, photo_data):
    """Envia alerta com foto para Telegram"""
    url = f"https://api.telegram.org/bot{bot_token}/sendPhoto"
    
    # Converter base64 para bytes
    photo_bytes = base64.b64decode(photo_data)
    
    # Enviar
    files = {'photo': ('frame.jpg', photo_bytes, 'image/jpeg')}
    data = {'chat_id': chat_id, 'caption': message}
    response = requests.post(url, files=files, data=data, timeout=10)
    
    if response.status_code == 200:
        print("[TELEGRAM] ✅ Alerta enviado")
    else:
        print(f"[TELEGRAM] ❌ Erro: {response.text}")
```

## Salvamento no Banco de Dados

```python
def save_alert_to_db(camera_id, missing_labels):
    """Salva alerta no banco"""
    alert = Alert(
        camera_id=camera_id,
        alert_type="missing_epi",
        description=f"Pessoa detectada sem: {', '.join(missing_labels)}",
        timestamp=datetime.utcnow(),
        is_resolved=False
    )
    db.add(alert)
    db.commit()
```

## Diagrama de Sequência

```
Câmera → Backend → YOLO → Verificação → Alerta → Telegram + DB

1. Câmera captura frame (a cada 60s)
2. Backend processa com YOLO
3. YOLO retorna: person=1, helmet=0
4. Verificação: helmet é obrigatório!
5. Incrementa contador (1/2)
6. Próximo frame (60s depois)
7. YOLO retorna: person=1, helmet=0
8. Incrementa contador (2/2)
9. TRIGGER: Envia alerta!
10. Telegram recebe notificação com foto
11. Alerta salvo no banco de dados
```

## Exemplos de Configuração

### Construção Civil

```json
{
  "camera_id": 1,
  "selected_labels": ["helmet", "safety-vest", "shoes"],
  "location": "Canteiro de Obras"
}
```

**Alerta quando:**
- Pessoa SEM capacete, OU
- Pessoa SEM colete, OU
- Pessoa SEM calçado de segurança

### Laboratório Químico

```json
{
  "camera_id": 2,
  "selected_labels": ["face-guard", "gloves", "safety-suit"],
  "location": "Laboratório"
}
```

**Alerta quando:**
- Pessoa SEM protetor facial, OU
- Pessoa SEM luvas, OU
- Pessoa SEM macacão

### Hospital

```json
{
  "camera_id": 3,
  "selected_labels": ["face-mask", "gloves"],
  "location": "Ala COVID"
}
```

**Alerta quando:**
- Pessoa SEM máscara, OU
- Pessoa SEM luvas

## Monitoramento de Alertas

### Dashboard

```javascript
// Obter estatísticas
const stats = await api.get('/api/v1/dashboard/stats')
console.log(`Alertas não resolvidos: ${stats.unresolved_alerts}`)
```

### Listar Alertas

```javascript
// Apenas não resolvidos
const alerts = await api.get('/api/v1/alerts?is_resolved=false')

alerts.forEach(alert => {
  console.log(`Câmera ${alert.camera_id}: ${alert.description}`)
  console.log(`Horário: ${alert.timestamp}`)
})
```

### Resolver Alerta

```javascript
// Marcar como resolvido
await api.put(`/api/v1/alerts/${alertId}/resolve`)
```

## Boas Práticas

### ✅ Faça

- Configure apenas EPIs realmente obrigatórios
- Use cooldown de 5-10 minutos
- Revise alertas diariamente
- Ajuste confiança conforme necessário
- Mantenha câmeras bem posicionadas

### ❌ Evite

- Muitos EPIs obrigatórios (falsos positivos)
- Cooldown muito curto (spam)
- Ignorar alertas por muito tempo
- Câmeras mal posicionadas
- Iluminação inadequada

## Troubleshooting

### Muitos falsos positivos

**Problema:** Alertas quando pessoa tem EPI.

**Solução:**
- Melhore iluminação
- Ajuste ângulo da câmera
- Use EPIs com cores contrastantes
- Aumente threshold de confiança

### Alertas não enviados

**Problema:** Violações não geram alertas.

**Solução:**
1. Verifique token Telegram
2. Confirme chat_id correto
3. Teste manualmente a API do Telegram
4. Verifique logs do backend

### Delay nos alertas

**Problema:** Alerta demora a chegar.

**Solução:**
- Reduza `CAMERA_INFERENCE_INTERVAL_SECONDS`
- Verifique latência de rede
- Otimize processamento YOLO

## Métricas

### Eficácia do Sistema

| Métrica | Valor | Objetivo |
|---------|-------|----------|
| Precisão | 85% | >80% |
| Recall | 78% | >75% |
| Falsos positivos | 15% | <20% |
| Tempo de resposta | <2min | <5min |
| Disponibilidade | 99.5% | >99% |

## Próximos Passos

- [Modelo YOLO](yolo-model.md)
- [Classes de EPIs](epi-classes.md)
- [Configuração de Câmeras](camera-setup.md)
