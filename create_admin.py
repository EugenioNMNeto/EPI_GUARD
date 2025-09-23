#!/usr/bin/env python3
"""Script para criar usuário admin"""

import sys
import os

# Adicionar backend ao Python path
backend_dir = os.path.join(os.path.dirname(__file__), 'backend')
sys.path.insert(0, backend_dir)

def create_admin():
    try:
        from app.db.session import get_db
        from app.db.base import User
        from app.core.security import get_password_hash
        
        print("Criando usuário admin...")
        db = next(get_db())
        
        # Verificar se já existe admin
        existing_admin = db.query(User).filter(User.email == "admin@exemplo.com").first()
        if existing_admin:
            print("Admin já existe!")
            return
        
        admin_user = User(
            name="Administrador",
            email="admin@exemplo.com",
            hashed_password=get_password_hash("admin123"),
            role="admin",
            is_active=True
        )
        
        db.add(admin_user)
        db.commit()
        db.refresh(admin_user)
        
        print(f"Usuário admin criado com ID: {admin_user.id}")
        print(f"Email: {admin_user.email}")
        print(f"Senha: admin123")
            
    except Exception as e:
        print(f"Erro: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    create_admin()