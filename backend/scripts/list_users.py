from app.db.session import SessionLocal
from app.db.base import User

def list_users():
    with SessionLocal() as db:
        users = db.query(User).all()
        for u in users:
            print(f"id={u.id}\tname={u.name}\temail={u.email}\tphone={u.phone}\trole={u.role}\tis_active={u.is_active}\tcreated_at={u.created_at}")

if __name__ == '__main__':
    list_users()
