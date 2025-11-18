# Configuração de Câmeras

Guia completo para configurar e otimizar câmeras no EPI-GUARD.

## Tipos de Câmeras Suportadas

### 1. Webcam USB Local

**Configuração:**
```json
{
  "stream_url": "local:0"
}
```

**Formatos aceitos:**
- `local:0` - Primeira webcam
- `local:1` - Segunda webcam
- `local:2` - Terceira webcam

**Características:**
- ✅ Fácil configuração
- ✅ Baixa latência
- ❌ Alcance limitado (cabo USB)
- ❌ Uma câmera por porta USB

### 2. Câmera IP (RTSP)

**Configuração:**
```json
{
  "stream_url": "rtsp://usuario:senha@192.168.1.100:554/stream1"
}
```

**Formatos aceitos:**
```
rtsp://ip:porta/caminho
rtsp://usuario:senha@ip:porta/caminho
rtsp://192.168.1.100/stream
rtsp://admin:admin123@192.168.1.100:554/Streaming/Channels/101
```

**Características:**
- ✅ Alcance ilimitado (rede)
- ✅ Múltiplas câmeras facilmente
- ✅ Melhor qualidade
- ❌ Requer configuração de rede
- ❌ Maior latência

### 3. Câmera HTTP/MJPEG

**Configuração:**
```json
{
  "stream_url": "http://192.168.1.100:8080/video"
}
```

**Características:**
- ✅ Simples de configurar
- ✅ Compatível com ESP32-CAM
- ❌ Menor qualidade que RTSP
- ❌ Mais uso de banda

## Posicionamento de Câmeras

### Altura Ideal

```
          📷 Câmera
           │ 2-3m
           │
      ═════╧═════
     ║           ║
     ║  👤 👤    ║  Área
     ║           ║  monitorada
     ║           ║
      ═══════════
```

**Recomendações:**
- **Altura:** 2-3 metros do chão
- **Ângulo:** 30-45° para baixo
- **Distância:** 3-10 metros das pessoas

### Ângulos

**✅ Bons ângulos:**
- Frontal (face visível)
- Lateral (3/4)
- Ligeiramente de cima (30-45°)

**❌ Evite:**
- Zenithal (de cima para baixo - 90°)
- De baixo para cima
- Totalmente lateral (90°)

### Cobertura

```
       10m
    ┌────────┐
    │ 📷     │  6m
    │        │
    └────────┘
   Área coberta
```

**Parâmetros:**
- Campo de visão: ~70-90°
- Área útil: ~60m²
- Pessoas simultâneas: 5-10

## Iluminação

### Níveis Recomendados

| Ambiente | Lux | Qualidade |
|----------|-----|-----------|
| Escritório | 300-500 | ⭐⭐⭐⭐⭐ Excelente |
| Indústria | 200-300 | ⭐⭐⭐⭐ Boa |
| Armazém | 100-200 | ⭐⭐⭐ Média |
| Externo (dia) | >1000 | ⭐⭐⭐⭐⭐ Excelente |
| Externo (noite) | <50 | ⭐ Ruim |

### Dicas

**✅ Faça:**
- Use iluminação uniforme
- LED branco (5000-6500K)
- Evite pontos de luz direta
- Use luz natural quando possível

**❌ Evite:**
- Contra-luz
- Sombras fortes
- Luz amarelada
- Reflexos

## Configuração de EPIs

### Seleção de Labels

Cada câmera pode ter EPIs específicos:

```json
{
  "camera_id": 1,
  "selected_labels": ["helmet", "safety-vest", "gloves"]
}
```

### Por Ambiente

**Construção:**
```json
["helmet", "safety-vest", "shoes"]
```

**Laboratório:**
```json
["glasses", "gloves", "face-mask"]
```

**Soldagem:**
```json
["helmet", "face-guard", "gloves", "safety-suit"]
```

**Hospital:**
```json
["face-mask", "gloves", "medical-suit"]
```

## Otimização de Performance

### Resolução

```env
# Alta qualidade (mais lento)
CAMERA_MAX_FRAME_WIDTH=1280

# Balanceado (recomendado)
CAMERA_MAX_FRAME_WIDTH=960

# Performance (mais rápido)
CAMERA_MAX_FRAME_WIDTH=640
```

**Comparação:**

| Resolução | FPS (CPU) | FPS (GPU) | Qualidade |
|-----------|-----------|-----------|-----------|
| 1280x720 | ~2 | ~15 | ⭐⭐⭐⭐⭐ |
| 960x540 | ~3 | ~20 | ⭐⭐⭐⭐ |
| 640x480 | ~5 | ~30 | ⭐⭐⭐ |

### Intervalo de Inferência

```env
# Alta frequência (mais alertas, mais CPU)
CAMERA_INFERENCE_INTERVAL_SECONDS=30

# Balanceado (recomendado)
CAMERA_INFERENCE_INTERVAL_SECONDS=60

# Economia (menos CPU)
CAMERA_INFERENCE_INTERVAL_SECONDS=120
```

### Frame Skip

```env
# Processa todos os frames
CAMERA_FRAME_SKIP=0

# Pula 1, processa 1 (50% menos CPU)
CAMERA_FRAME_SKIP=1

# Pula 2, processa 1 (66% menos CPU)
CAMERA_FRAME_SKIP=2
```

## Configuração de Rede

### RTSP

**Porta padrão:** 554

**Firewall:**
```bash
# Permitir RTSP
sudo ufw allow 554/tcp
```

**Teste de conectividade:**
```bash
# Testar com ffmpeg
ffmpeg -i "rtsp://usuario:senha@ip:porta/stream" -frames:v 1 test.jpg

# Testar com VLC
vlc rtsp://usuario:senha@ip:porta/stream
```

### HTTP

**Porta comum:** 8080, 8081

**Teste:**
```bash
curl http://192.168.1.100:8080/video
```

## Múltiplas Câmeras

### Balanceamento de Carga

```env
# Aumente workers para múltiplas câmeras
CAMERA_INFERENCE_WORKERS=8

# Distribua processamento
# Câmera 1: inferência a cada 60s
# Câmera 2: inferência a cada 65s (offset)
# Câmera 3: inferência a cada 70s (offset)
```

### Priorização

```python
# Câmeras críticas: menor intervalo
critical_cameras = [1, 2, 3]
if camera_id in critical_cameras:
    inference_interval = 30  # 30s
else:
    inference_interval = 120  # 2min
```

## Troubleshooting

### Câmera não conecta

**RTSP:**
1. Teste URL no VLC
2. Verifique credenciais
3. Confirme porta/firewall
4. Teste ping no IP

**USB:**
1. Reconecte cabo
2. Teste índice: 0, 1, 2
3. Use CAP_DSHOW (Windows)
4. Feche outros apps usando câmera

### Imagem congelada

**Solução:**
```python
# Configure buffer size
cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

# Reconecte periodicamente
if frames_without_update > 100:
    cap.release()
    cap = cv2.VideoCapture(stream_url)
```

### Baixo FPS

**Causas:**
- Resolução muito alta
- CPU/GPU sobrecarregado
- Latência de rede
- Muitas câmeras simultâneas

**Soluções:**
1. Reduza resolução
2. Aumente intervalo de inferência
3. Use GPU
4. Distribua câmeras em servidores

## Checklist de Configuração

### Antes de Adicionar Câmera

- [ ] Teste stream em VLC/ffmpeg
- [ ] Verifique iluminação no local
- [ ] Confirme ângulo e altura adequados
- [ ] Liste EPIs obrigatórios
- [ ] Defina departamento responsável

### Após Adicionar

- [ ] Teste visualização no frontend
- [ ] Verifique qualidade da detecção
- [ ] Ajuste threshold se necessário
- [ ] Configure alertas do Telegram
- [ ] Monitore performance (CPU/RAM)

## Manutenção

### Diária
- [ ] Verificar status de todas as câmeras
- [ ] Revisar alertas gerados

### Semanal
- [ ] Limpar lentes físicas
- [ ] Verificar iluminação
- [ ] Ajustar EPIs obrigatórios se necessário

### Mensal
- [ ] Revisar posicionamento
- [ ] Analisar taxa de falsos positivos
- [ ] Atualizar firmware das câmeras IP
- [ ] Backup de configurações

## Próximos Passos

- [Modelo YOLO](yolo-model.md)
- [Sistema de Alertas](alert-system.md)
- [Troubleshooting](../guides/troubleshooting.md)
