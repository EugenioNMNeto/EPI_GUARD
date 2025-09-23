#!/usr/bin/env python3
"""Script para iniciar o servidor FastAPI"""

import sys
import os
import logging

# Configurar logging para debug
logging.basicConfig(level=logging.DEBUG)

# Adicionar o diretório backend ao PYTHONPATH
current_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.dirname(current_dir)
sys.path.insert(0, current_dir)
sys.path.insert(0, project_root)

print(f"Current dir: {current_dir}")
print(f"Project root: {project_root}")
print(f"Python path: {sys.path[:3]}")

import uvicorn

if __name__ == "__main__":
    # Mudar para o diretório correto
    os.chdir(project_root)
    
    uvicorn.run(
        "backend.app.main:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        reload_dirs=[current_dir],
        log_level="debug"
    )