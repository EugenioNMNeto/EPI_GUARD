import asyncio
import websockets
import json
import cv2
import numpy as np
import base64

async def view_camera():
    try:
        async with websockets.connect('ws://localhost:8000/api/v1/cameras/ws/2') as ws:
            print("✅ Conectado à câmera 1!")
            print("Pressione 'q' para sair...")
            
            while True:
                message = await ws.recv()
                data = json.loads(message)
                
                # Decodificar a imagem base64
                img_data = base64.b64decode(data['frame'])
                nparr = np.frombuffer(img_data, np.uint8)
                frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                
                # Mostrar a imagem
                cv2.imshow('EPI Guard - Camera 1', frame)
                
                # Mostrar detecções no console também
                print(f"📷 Detecções: {data['detection_count']}")
                for detection in data['detections']:
                    print(f"   → {detection['class']} ({detection['confidence']:.2f})")
                
                # Sair com a tecla 'q'
                if cv2.waitKey(1) & 0xFF == ord('q'):
                    break
                    
    except Exception as e:
        print(f"❌ Erro: {e}")
    finally:
        cv2.destroyAllWindows()

# Executar
asyncio.run(view_camera())