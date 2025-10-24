from app.db.session import SessionLocal
from app.db.base import User
import sys

identifier = None
if len(sys.argv) > 1:
    identifier = sys.argv[1]

with SessionLocal() as db:
    user = None
    if identifier:
        # try email first
        user = db.query(User).filter(User.email == identifier).first()
        if not user:
            # try phone digits
            user = db.query(User).filter(User.phone == identifier).first()
    else:
        # default: delete the test email we created earlier
        user = db.query(User).filter(User.email == 'test459980@example.com').first()

    if not user:
        print('User not found')
        sys.exit(0)

    user_id = user.id
    print(f'Found user id={user_id}, email={user.email}, phone={user.phone}, name={user.name}. Deleting...')
    db.delete(user)
    db.commit()
    print(f'Deleted user id={user_id}')
