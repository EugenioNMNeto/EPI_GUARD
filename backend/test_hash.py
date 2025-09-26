from app.core.security import verify_password

h = '$2b$12$ksv5cg.0WRqj9wu8UEmC2OfTvWF7fVxARZ5aB3sETmW0RXKUVQ2v2'
print('Hash:', repr(h))
print('Verify:', verify_password('123456', h))