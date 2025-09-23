from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings

# Configuração específica para MySQL vs SQLite
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
    engine_kwargs = {}
else:
    # Configuração para MySQL com pool de conexões otimizado
    connect_args = {
        'charset': 'utf8mb4',
        'autocommit': True,
        'connect_timeout': 60,
        'read_timeout': 60,
        'write_timeout': 60
    }
    engine_kwargs = {
        'pool_size': 20,
        'max_overflow': 0,
        'pool_pre_ping': True,  # Verifica conexões antes de usar
        'pool_recycle': 3600,   # Recicla conexões a cada hora
        'echo': False
    }

engine = create_engine(
    settings.DATABASE_URL, 
    connect_args=connect_args,
    **engine_kwargs
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()