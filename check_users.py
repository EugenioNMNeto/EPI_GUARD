#!/usr/bin/env python3
"""Script para verificar usuários no banco"""

import sys
import os

# Adicionar backend ao Python path
backend_dir = os.path.join(os.path.dirname(__file__), 'backend')
sys.path.insert(0, backend_dir)

def check_users():
    try:
        from app.db.session import get_db
        from app.db.base import User
        
        print("Conectando ao banco de dados...")
        db = next(get_db())
        
        users = db.query(User).all()
        print(f"Total de usuários no banco: {len(users)}")
        
        for user in users:
            print(f"- ID: {user.id}")
            print(f"  Nome: {user.name}")
            print(f"  Email: {user.email}")
            print(f"  Telefone: {user.phone}")
            print(f"  Role: {user.role}")
            print(f"  Ativo: {user.is_active}")
            print(f"  Senha hash: {user.hashed_password[:20]}...")
            print()
        
        if len(users) == 0:
            print("Nenhum usuário encontrado. Vamos criar um usuário admin:")
            
            from app.core.security import get_password_hash
            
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
            
    except Exception as e:
        print(f"Erro: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    check_users()