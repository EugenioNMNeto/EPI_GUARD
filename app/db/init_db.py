from .session import engine
from .base import Base
from ..models import user  # noqa: F401

def init_db() -> None:
    Base.metadata.create_all(bind=engine)
