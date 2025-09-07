from ultralytics import YOLO
import cv2

model = YOLO(r".\\EPI_GUARD\\backend\\app\\ml\\meu_modelo_atualizado.pt")  # seu .pt
desired = {"person", "glasses","gloves","helmet","safety-suit","safety-vest","shoes"}

cap = cv2.VideoCapture(0)
if not cap.isOpened():
    raise RuntimeError("Não foi possível abrir a webcam.")

try:
    while True:
        ok, frame = cap.read()
        if not ok:
            break

        res = model(frame, conf=0.5)[0]
        names = res.names

        for box in res.boxes:
            cls_id = int(box.cls[0])
            cls_name = names[cls_id]
            if cls_name in desired:
                x1, y1, x2, y2 = map(int, box.xyxy[0])  # coordenadas da caixa
                conf = float(box.conf[0])
                color = (255, 0, 0)  # azul, por exemplo
                cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
                cv2.putText(frame, f"{cls_name} {conf:.2f}", (x1, y1 - 5),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)

        cv2.imshow("Filtro de rótulos", frame)

        if cv2.waitKey(1) & 0xFF == 27:  # ESC
            break
finally:
    cap.release()
    cv2.destroyAllWindows()
