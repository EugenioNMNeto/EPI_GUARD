from sqlalchemy import Column, Integer, String, Boolean, DateTime, JSON, ForeignKey, Table
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship

from datetime import datetime

Base = declarative_base()

# Association table for many-to-many relationship between users and departments
user_department = Table('user_department', Base.metadata,
    Column('user_id', Integer, ForeignKey('users.id'), primary_key=True),
    Column('department_id', Integer, ForeignKey('departments.id'), primary_key=True)
)

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)  # Nome do usuário (obrigatório)
    # Username removido - login apenas por email ou telefone
    email = Column(String(255), unique=True, index=True, nullable=True)  # Email pode ser usado para login
    phone = Column(String(20), unique=True, index=True, nullable=True)  # Telefone único e pode ser usado para login
    hashed_password = Column(String(255))
    is_active = Column(Boolean, default=True)
    role = Column(String(50), default="user")
    created_at = Column(DateTime, default=datetime.utcnow)
    
    def __init__(self, **kwargs):
        # Validar que pelo menos email ou telefone foi fornecido
        if not kwargs.get('email') and not kwargs.get('phone'):
            raise ValueError("Pelo menos email ou telefone deve ser fornecido")
        # Validar que o nome foi fornecido
        if not kwargs.get('name'):
            raise ValueError("Nome é obrigatório")
        super().__init__(**kwargs)
    
    # Many-to-many relationship with departments
    departamentos = relationship("Department", secondary=user_department, back_populates="usuarios")

class Camera(Base):
    __tablename__ = "cameras"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), index=True)
    location = Column(String(200))
    stream_url = Column(String(500))
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    selected_labels = Column(JSON, default=[])  # Lista de rótulos selecionados
    
    # Relationship with Department
    department = relationship("Department", back_populates="cameras")

class Alert(Base):
    __tablename__ = "alerts"
    
    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(Integer)
    alert_type = Column(String(100))
    description = Column(String(500))
    timestamp = Column(DateTime, default=datetime.utcnow)
    is_resolved = Column(Boolean, default=False)

class Department(Base):
    __tablename__ = "departments"
    
    id = Column(Integer, primary_key=True, index=True)
    nome = Column(String(100), index=True)
    ativo = Column(Boolean, default=True)
    criado_em = Column(DateTime, default=datetime.utcnow)
    
    # Many-to-many relationship with users
    usuarios = relationship("User", secondary=user_department, back_populates="departamentos")
    
    # One-to-many relationship with cameras
    cameras = relationship("Camera", back_populates="department")