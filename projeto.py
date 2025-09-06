from ultralytics import YOLO
import cv2

# Carregar modelo treinado
model = YOLO("meu_modelo_atualizado.pt")

# Abrir webcam
cap = cv2.VideoCapture(0)

while True:
    ret, frame = cap.read()
    if not ret:
        break

    # Fazer predição
    results = model(frame, conf=0.5)

    # Mostrar resultados com bounding boxes
    annotated_frame = results[0].plot()
    cv2.imshow("Detecção em tempo real", annotated_frame)

    # Se pressionar ESC (código 27), encerra
    if cv2.waitKey(1) & 0xFF == 27:
        break

# Liberar recursos
cap.release()
cv2.destroyAllWindows()

