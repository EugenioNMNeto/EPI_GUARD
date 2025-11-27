"""
Script para extrair métricas detalhadas do modelo YOLO treinado.
Este script analisa o modelo e gera um relatório completo de performance.
"""

import sys
import os
from pathlib import Path

# Adicionar o diretório backend ao path
backend_dir = Path(__file__).parent.parent
sys.path.insert(0, str(backend_dir))

try:
    from ultralytics import YOLO
    import torch
    import numpy as np
    from datetime import datetime
except ImportError as e:
    print(f"❌ Erro ao importar dependências: {e}")
    print("Execute: pip install ultralytics torch numpy")
    sys.exit(1)


def format_bytes(bytes_value):
    """Converte bytes para formato legível."""
    for unit in ['B', 'KB', 'MB', 'GB']:
        if bytes_value < 1024.0:
            return f"{bytes_value:.2f} {unit}"
        bytes_value /= 1024.0
    return f"{bytes_value:.2f} TB"


def extract_model_info():
    """Extrai informações detalhadas do modelo YOLO."""
    
    print("=" * 80)
    print("EXTRAÇÃO DE MÉTRICAS DO MODELO YOLO - EPI-GUARD")
    print("=" * 80)
    print()
    
    # Caminho do modelo
    model_path = backend_dir / "app" / "ml" / "meu_modelo_atualizado.pt"
    
    if not model_path.exists():
        print(f"❌ Modelo não encontrado em: {model_path}")
        return
    
    print(f"📁 Carregando modelo de: {model_path}")
    print()
    
    # Carregar o modelo
    try:
        model = YOLO(str(model_path))
        print("✅ Modelo carregado com sucesso!")
        print()
    except Exception as e:
        print(f"❌ Erro ao carregar modelo: {e}")
        return
    
    # Informações básicas do arquivo
    file_size = model_path.stat().st_size
    print("=" * 80)
    print("INFORMAÇÕES DO ARQUIVO")
    print("=" * 80)
    print(f"Tamanho do arquivo: {format_bytes(file_size)}")
    print(f"Caminho completo: {model_path}")
    print()
    
    # Informações do modelo
    print("=" * 80)
    print("ARQUITETURA DO MODELO")
    print("=" * 80)
    
    # Tentar acessar informações do modelo
    try:
        if hasattr(model, 'model'):
            model_obj = model.model
            print(f"Tipo de modelo: {type(model_obj).__name__}")
            
            # Contar parâmetros
            try:
                total_params = sum(p.numel() for p in model_obj.parameters())
                trainable_params = sum(p.numel() for p in model_obj.parameters() if p.requires_grad)
                print(f"Total de parâmetros: {total_params:,}")
                print(f"Parâmetros treináveis: {trainable_params:,}")
                print(f"Parâmetros congelados: {total_params - trainable_params:,}")
            except Exception as e:
                print(f"Não foi possível contar parâmetros: {e}")
        
        # Informações sobre device
        print(f"\nDispositivo atual: {model.device}")
        if torch.cuda.is_available():
            print(f"CUDA disponível: ✅ Sim")
            print(f"GPU: {torch.cuda.get_device_name(0)}")
            print(f"Memória GPU total: {format_bytes(torch.cuda.get_device_properties(0).total_memory)}")
        else:
            print(f"CUDA disponível: ❌ Não (usando CPU)")
    
    except Exception as e:
        print(f"Erro ao obter informações do modelo: {e}")
    
    print()
    
    # Classes detectadas
    print("=" * 80)
    print("CLASSES DETECTADAS")
    print("=" * 80)
    
    try:
        # Tentar obter nomes das classes
        names = None
        if hasattr(model, 'names'):
            names = model.names
        elif hasattr(model, 'model') and hasattr(model.model, 'names'):
            names = model.model.names
        
        if names:
            if isinstance(names, dict):
                print(f"Total de classes: {len(names)}\n")
                print(f"{'ID':<4} {'Nome da Classe':<20}")
                print("-" * 30)
                for idx in sorted(names.keys()):
                    print(f"{idx:<4} {names[idx]:<20}")
            elif isinstance(names, (list, tuple)):
                print(f"Total de classes: {len(names)}\n")
                print(f"{'ID':<4} {'Nome da Classe':<20}")
                print("-" * 30)
                for idx, name in enumerate(names):
                    print(f"{idx:<4} {name:<20}")
        else:
            print("⚠️ Não foi possível extrair os nomes das classes do modelo")
    
    except Exception as e:
        print(f"Erro ao obter classes: {e}")
    
    print()
    
    # Configurações de inferência
    print("=" * 80)
    print("CONFIGURAÇÕES PADRÃO DE INFERÊNCIA")
    print("=" * 80)
    
    default_conf = 0.5
    default_iou = 0.45
    default_max_det = 300
    
    print(f"Confiança mínima (conf): {default_conf} (50%)")
    print(f"IoU threshold (NMS): {default_iou} (45%)")
    print(f"Máximo de detecções: {default_max_det}")
    print()
    
    # Teste de inferência rápido
    print("=" * 80)
    print("TESTE DE PERFORMANCE (INFERÊNCIA)")
    print("=" * 80)
    
    try:
        # Criar imagem dummy
        dummy_img = np.zeros((640, 640, 3), dtype=np.uint8)
        
        print("Executando 3 inferências de teste...")
        times = []
        
        for i in range(3):
            import time
            start = time.time()
            results = model(dummy_img, conf=default_conf, verbose=False)
            elapsed = time.time() - start
            times.append(elapsed)
            print(f"  Teste {i+1}: {elapsed*1000:.2f}ms")
        
        avg_time = np.mean(times)
        print(f"\nTempo médio de inferência: {avg_time*1000:.2f}ms")
        print(f"FPS estimado: {1/avg_time:.2f}")
        
    except Exception as e:
        print(f"Erro no teste de inferência: {e}")
    
    print()
    
    # Informações adicionais
    print("=" * 80)
    print("INFORMAÇÕES ADICIONAIS")
    print("=" * 80)
    
    # Tentar obter metadata do treinamento se disponível
    try:
        if hasattr(model, 'ckpt') and model.ckpt:
            ckpt = model.ckpt
            if 'epoch' in ckpt:
                print(f"Última época de treinamento: {ckpt['epoch']}")
            if 'train_args' in ckpt:
                print(f"Argumentos de treinamento: {ckpt['train_args']}")
    except:
        pass
    
    print(f"\nData da análise: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}")
    
    print()
    print("=" * 80)
    print("ANÁLISE CONCLUÍDA")
    print("=" * 80)
    print()
    print("💡 Dicas:")
    print("  - Para melhorar performance, use GPU com CUDA")
    print("  - Ajuste 'conf' entre 0.3-0.7 dependendo do caso de uso")
    print("  - Reduza resolução de entrada para processar mais FPS")
    print()


if __name__ == "__main__":
    try:
        extract_model_info()
    except KeyboardInterrupt:
        print("\n\n⚠️ Análise interrompida pelo usuário")
    except Exception as e:
        print(f"\n\n❌ Erro durante a análise: {e}")
        import traceback
        traceback.print_exc()
