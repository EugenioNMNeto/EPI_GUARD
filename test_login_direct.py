#!/usr/bin/env python3
"""Script para testar login diretamente"""

import sys
import os

# Adicionar backend ao Python path
backend_dir = os.path.join(os.path.dirname(__file__), 'backend')
sys.path.insert(0, backend_dir)

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_login():
    print("Testando endpoint de login...")
    
    # Teste 1: Endpoint raiz
    response = client.get("/")
    print(f"GET / - Status: {response.status_code}")
    print(f"Response: {response.json()}")
    
    # Teste 2: Login com dados inválidos
    login_data = {
        "login_identifier": "admin@exemplo.com",
        "password": "admin123"
    }
    
    response = client.post("/api/v1/auth/login", json=login_data)
    print(f"POST /api/v1/auth/login - Status: {response.status_code}")
    print(f"Response: {response.text}")
    
    if response.status_code != 200:
        print("Login falhou. Vamos verificar se há usuários no banco...")
        
        # Importar para verificar usuários
        from app.db.session import get_db
        from app.db.base import User
        
        db = next(get_db())
        users = db.query(User).all()
        print(f"Usuários no banco: {len(users)}")
        
        for user in users:
            print(f"- ID: {user.id}, Nome: {user.name}, Email: {user.email}, Role: {user.role}")

if __name__ == "__main__":
    test_login()