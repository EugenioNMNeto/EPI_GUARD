# EPI_GUARD — Projeto Integrador
Detecção de **EPIs (Equipamentos de Proteção Individual)** em tempo real usando **YOLO (Ultralytics)** e **OpenCV** com captura por **webcam**.

---

## ⚙️ Requisitos
- **Python 3.10+** (recomendado 3.10–3.12)
- **pip** atualizado
- (Opcional) **GPU NVIDIA** com CUDA (PyTorch com CUDA) para acelerar a inferência

### Instalação
```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux/Mac
# source .venv/bin/activate

pip install -r requirements.txt
```

> Se ocorrer `ModuleNotFoundError: ultralytics`, garanta que a **venv está ativa** e que você instalou a partir do `requirements.txt` correto.

---

## ▶️ Execução
```bash
python .\scripts\vision_filter_example.py
```
- Pressione **ESC** para encerrar a janela e liberar a câmera.
- Em Windows, se a câmera não abrir, teste `cv2.VideoCapture(0, cv2.CAP_DSHOW)` no script.

---

## 🎯 Parâmetros úteis de inferência
- **Confiança mínima (threshold)**: ajuste `conf` (ex.: `0.25` a `0.70`) na chamada do modelo.
- **Filtrar rótulos (classes)**:
  1. **Por IDs** (se souber os índices): `model.predict(..., classes=[0,3], ...)`
  2. **Por nomes** (sem IDs): verifique `result.names` e mantenha apenas os boxes cujos nomes estão em um conjunto desejado.

Exemplo por nomes:
```python
from ultralytics import YOLO
import cv2

model = YOLO("meu_modelo_atualizado.pt")
desired = {"capacete", "colete"}  # edite com os rótulos do seu dataset

cap = cv2.VideoCapture(0)
while True:
    ok, frame = cap.read()
    if not ok:
        break
    res = model(frame, conf=0.5)[0]
    names = res.names
    filtered = [b for b in res.boxes if names[int(b.cls[0])] in desired]
    annotated = res.plot()  # para desenhar só 'filtered', use cv2.rectangle manualmente
    cv2.imshow("Filtro de rótulos", annotated)
    if cv2.waitKey(1) & 0xFF == 27:
        break
cap.release()
cv2.destroyAllWindows()
```

---

## 🧰 Solução de Problemas
- **Webcam ocupada**: feche outros apps que usam a câmera.
- **Baixo FPS**: reduza a resolução do frame, use CUDA se disponível, ajuste `conf`/NMS.
- **Modelo não detecta bem**: confirme classes (`result.names`), ajuste `conf`, reavalie dataset/treino.

---

## 🗂️ Prévias (somente para conferência)

### Topo de `requirements.txt` (até 30 linhas)
```
fastapi==0.104.1
uvicorn[standard]==0.24.0
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
sqlalchemy==2.0.23
pydantic>=2.5.0
python-multipart==0.0.6
ultralytics==8.0.0
opencv-python==4.8.1.78
python-dotenv==1.0.0
aiofiles==23.2.1
jinja2==3.1.2
numpy<2
```

---

## 🚀 Próximos Passos Sugeridos
- [ ] Suporte a múltiplas câmeras (RTSP) com reconexão.
- [ ] Logs de detecção (CSV/Parquet) e snapshots dos frames.
- [ ] API FastAPI para `/status` e `/detections`.
- [ ] Dockerfile e docker-compose para deploy.
- [ ] Painel web com métricas e alertas.

## Rodar Api
```
Para rodar a api basta estar no caminha .\EPI_GUARD\backend

E rodar o comando uvicorn app.main:app --reload no terminal
```

## 📊 Métricas do Modelo

Para visualizar as métricas detalhadas do modelo YOLO:

### Ver Documentação de Métricas
```bash
cd .\document\EPI-GUARD_Docs\
mkdocs serve -a localhost:8001
```
Acesse: http://localhost:8001 e navegue até **Detecção de EPIs > Métricas e Performance**

### Extrair Métricas do Modelo
```bash
cd .\backend\
python .\scripts\extract_model_metrics.py
```

Este script irá exibir:
- Tamanho e arquitetura do modelo
- Total de parâmetros
- Classes detectadas
- Performance de inferência (CPU/GPU)
- Configurações padrão