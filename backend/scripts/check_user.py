from app.db.session import SessionLocal
from app.db.base import User

def find_user_by_phone(phone_digits):
    with SessionLocal() as db:
        user = db.query(User).filter(User.phone == phone_digits).first()
        if user:
            print('FOUND')
            print('id:', user.id)
            print('name:', user.name)
            print('email:', user.email)
            print('phone:', user.phone)
            print('is_active:', user.is_active)
            print('role:', user.role)
        else:
            print('NOT FOUND')

if __name__ == '__main__':
    import sys
    phone = sys.argv[1] if len(sys.argv) > 1 else '45998063838'
    find_user_by_phone(phone)
