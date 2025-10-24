from app.db.session import SessionLocal
from app.db.base import User
from app.core.security import get_password_hash


def create_user(email=None, phone=None, password='SenhaTeste123', name='Teste'):
    with SessionLocal() as db:
        # normalize phone to digits only if provided
        if phone:
            from app.utils.phone_utils import normalize_phone
            phone = normalize_phone(phone)
        hashed = get_password_hash(password)
        user = User(name=name, email=email, phone=phone, hashed_password=hashed, role='admin')
        db.add(user)
        db.commit()
        db.refresh(user)
        print('Created user id:', user.id)
        print('email:', user.email)
        print('phone:', user.phone)
        print('name:', user.name)

if __name__ == '__main__':
    import sys
    # usage: python create_test_user.py phone 45998063838 SenhaTeste123
    if len(sys.argv) >= 3:
        typ = sys.argv[1]
        pwd = sys.argv[3] if len(sys.argv) >= 4 else 'SenhaTeste123'
        if typ == 'phone':
            val = sys.argv[2]
            create_user(phone=val, password=pwd, name='Teste')
        elif typ == 'email':
            val = sys.argv[2]
            create_user(email=val, password=pwd, name='Teste')
        elif typ == 'both':
            # usage: both <phone> <email> [password]
            if len(sys.argv) < 4:
                print('Usage: create_test_user.py both <phone> <email> [password]')
            else:
                phone = sys.argv[2]
                email = sys.argv[3]
                pwd = sys.argv[4] if len(sys.argv) >= 5 else 'SenhaTeste123'
                create_user(email=email, phone=phone, password=pwd, name='Teste')
    else:
        create_user(email='admin@example.com', password='SenhaTeste123', name='Teste')
