import os

class Settings:
    PROJECT_NAME: str = "EPI Guard"
    VERSION: str = "1.0.0"
    
    # Database
    DATABASE_URL: str = "sqlite:///./epi_guard.db"
    
    # Security
    SECRET_KEY: str = "epi-guard-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    
    # ML Model
    MODEL_PATH: str = os.path.join("..", "..", "modelo", "best.pt")

settings = Settings()