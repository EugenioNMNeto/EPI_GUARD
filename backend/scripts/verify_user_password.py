from app.db.session import SessionLocal
from app.db.base import User
from app.core.security import verify_password
import sys

if len(sys.argv) < 3:
    print('Usage: verify_user_password.py <user_id_or_email> <password>')
    sys.exit(1)

ident = sys.argv[1]
password = sys.argv[2]

with SessionLocal() as db:
    user = None
    # try id
    try:
        user_id = int(ident)
        user = db.query(User).filter(User.id == user_id).first()
    except ValueError:
        # try email
        user = db.query(User).filter(User.email == ident).first()

    if not user:
        print('User not found')
        sys.exit(1)

    print(f'Checking user id={user.id}, email={user.email}, phone={user.phone}')
    ok = verify_password(password, user.hashed_password)
    print('Password match:', ok)
