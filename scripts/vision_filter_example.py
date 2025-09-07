from ultralytics import YOLO
import cv2
import os

# Base = pasta raiz do projeto (EPI_GUARD)
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, "backend", "app", "ml", "meu_modelo_atualizado.pt")

# Carrega modelo
model = YOLO(MODEL_PATH)

# Classes desejadas
desired = {"person", "glasses", "gloves", "helmet", "safety-suit", "safety-vest", "shoes"}

# Inicializa webcam
cap = cv2.VideoCapture(0)
if not cap.isOpened():
    raise RuntimeError("Não foi possível abrir a webcam.")

try:
    while True:
        ok, frame = cap.read()
        if not ok:
            break

        # Rodando o modelo no frame
        res = model(frame, conf=0.5)[0]
        names = res.names

        # Percorre todas as detecções
        for box in res.boxes:
            cls_id = int(box.cls[0])
            cls_name = names[cls_id]

            if cls_name in desired:
                x1, y1, x2, y2 = map(int, box.xyxy[0])  # coordenadas da caixa
                conf = float(box.conf[0])
                color = (255, 0, 0)  # azul
                cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
                cv2.putText(frame, f"{cls_name} {conf:.2f}", (x1, y1 - 5),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)

        # Mostra resultado
        cv2.imshow("Filtro de rótulos", frame)

        # Pressione ESC para sair
        if cv2.waitKey(1) & 0xFF == 27:
            break
finally:
    cap.release()
    cv2.destroyAllWindows()
