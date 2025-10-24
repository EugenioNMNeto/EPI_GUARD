"""
Verificar o hash de senha no banco
"""
import sys
import os

backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_dir)

from sqlalchemy.orm import Session
from app.db.session import SessionLocal
from app.db.base import User

def check_hashes():
    db: Session = SessionLocal()
    try:
        users = db.query(User).all()
        
        for user in users:
            identifier = user.email or user.phone or "N/A"
            hash_len = len(user.hashed_password) if user.hashed_password else 0
            print(f"ID: {user.id} | {identifier}")
            print(f"  Hash length: {hash_len} bytes")
            print(f"  Hash (primeiros 60 chars): {user.hashed_password[:60] if user.hashed_password else 'None'}")
            print()
            
    except Exception as e:
        print(f"Erro: {str(e)}")
    finally:
        db.close()

if __name__ == "__main__":
    check_hashes()
