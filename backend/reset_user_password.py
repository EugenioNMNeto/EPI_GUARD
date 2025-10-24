"""
Script para resetar senha de usuário no banco de dados
"""
import sys
import os

# Adicionar o diretório backend ao path
backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_dir)

from sqlalchemy.orm import Session
from app.db.session import SessionLocal
from app.db.base import User
from app.core.security import get_password_hash
from sqlalchemy import func

def reset_password(identifier: str, new_password: str):
    """
    Reseta a senha de um usuário
    identifier pode ser email ou telefone
    """
    db: Session = SessionLocal()
    try:
        user = None
        
        # Tentar buscar por email
        if "@" in identifier:
            user = db.query(User).filter(func.lower(User.email) == identifier.lower()).first()
        else:
            # Tentar buscar por telefone
            user = db.query(User).filter(User.phone == identifier).first()
        
        if not user:
            print(f"❌ Usuário não encontrado: {identifier}")
            return False
        
        # Atualizar senha
        user.hashed_password = get_password_hash(new_password)
        db.commit()
        
        print(f"✅ Senha resetada com sucesso para o usuário: {user.email or user.phone}")
        print(f"   Nome: {user.name}")
        print(f"   ID: {user.id}")
        return True
        
    except Exception as e:
        print(f"❌ Erro ao resetar senha: {str(e)}")
        db.rollback()
        return False
    finally:
        db.close()

def list_users():
    """Lista todos os usuários do banco"""
    db: Session = SessionLocal()
    try:
        users = db.query(User).all()
        
        if not users:
            print("❌ Nenhum usuário encontrado no banco")
            return
        
        print(f"\n📋 Usuários no banco ({len(users)} total):")
        print("-" * 80)
        for user in users:
            identifier = user.email or user.phone or "N/A"
            print(f"ID: {user.id:3d} | Nome: {user.name:20s} | Login: {identifier:30s} | Role: {user.role}")
        print("-" * 80)
        
    except Exception as e:
        print(f"❌ Erro ao listar usuários: {str(e)}")
    finally:
        db.close()

if __name__ == "__main__":
    print("=" * 80)
    print(" Gerenciador de Senhas - EPIGuard")
    print("=" * 80)
    
    # Listar usuários
    list_users()
    
    print("\n" + "=" * 80)
    print("Para resetar senha de um usuário:")
    print("  python reset_user_password.py <email_ou_telefone> <nova_senha>")
    print("=" * 80)
    
    if len(sys.argv) == 3:
        identifier = sys.argv[1]
        new_password = sys.argv[2]
        
        if len(new_password) > 72:
            print("❌ ERRO: Senha não pode ter mais de 72 caracteres!")
            sys.exit(1)
        
        print(f"\n🔄 Resetando senha para: {identifier}")
        if reset_password(identifier, new_password):
            print("\n✅ Operação concluída com sucesso!")
        else:
            print("\n❌ Falha ao resetar senha")
            sys.exit(1)
