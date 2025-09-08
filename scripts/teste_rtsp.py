import cv2

cap = cv2.VideoCapture("rtsp://admin:admin123@192.168.0.121:554/cam/realmonitor?channel=1&subtype=0")
if cap.isOpened():
    print("✅ Câmera conectada!")
    success, frame = cap.read()
    if success:
        print("✅ Frame capturado!")
    cap.release()
else:
    print("❌ Não foi possível conectar")