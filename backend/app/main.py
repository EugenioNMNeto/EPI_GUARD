# main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
# from app.db.base import Base           # não precisa aqui
# from app.db.session import engine      # não precisa aqui

from app.api.v1.endpoints import auth, users, cameras, alerts, dashboard, departments

app = FastAPI(title=settings.PROJECT_NAME, version=settings.VERSION)

# CORS (mantém como está)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Se quiser criar tabelas automaticamente (dev apenas), faça em startup:
@app.on_event("startup")
def ensure_schema():
    from app.db.base import Base
    from app.db.session import engine
    Base.metadata.create_all(bind=engine)

# routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(users.router, prefix="/api/v1/users", tags=["Users"])
app.include_router(cameras.router, prefix="/api/v1/cameras", tags=["Câmeras"])
app.include_router(alerts.router, prefix="/api/v1/alerts", tags=["Alertas"])
app.include_router(dashboard.router, prefix="/api/v1/dashboard", tags=["Dashboard"])
app.include_router(departments.router, prefix="/api/v1/departments", tags=["Departamentos"])

@app.get("/")
async def root():
    return {"message": "EPI Guard API está funcionando!"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
