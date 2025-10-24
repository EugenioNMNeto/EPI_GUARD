from app.db.session import SessionLocal
from app.db.base import User
from app.core.security import get_password_hash
import sys

if len(sys.argv) < 3:
    print('Usage: set_user_password.py <user_id_or_email> <new_password>')
    sys.exit(1)

ident = sys.argv[1]
new_password = sys.argv[2]

with SessionLocal() as db:
    user = None
    try:
        user_id = int(ident)
        user = db.query(User).filter(User.id == user_id).first()
    except ValueError:
        user = db.query(User).filter(User.email == ident).first()

    if not user:
        print('User not found')
        sys.exit(1)

    hashed = get_password_hash(new_password)
    user.hashed_password = hashed
    db.add(user)
    db.commit()
    print(f'Password updated for user id={user.id}, email={user.email}, phone={user.phone}')
