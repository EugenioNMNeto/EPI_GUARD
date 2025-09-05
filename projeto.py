from ultralytics import YOLO

# Carregar modelo treinado
model = YOLO("meu_modelo_atualizado.pt")

# Usar webcam (0 = webcam padrão)
model.predict(
    source=0,    # webcam
    show=True,   # abre janela com as detecções em tempo real
    conf=0.5     # confiança mínima (pode ajustar)
)
