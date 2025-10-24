from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import timedelta
from pydantic import BaseModel
from typing import Optional

from app.db.session import get_db
from app.db.base import User
from app.core.security import get_password_hash, verify_password, create_access_token
from app.core.config import settings
from app.utils.phone_utils import normalize_phone, is_valid_phone, is_phone_number, format_phone_display

router = APIRouter()

class LoginRequest(BaseModel):
    login_identifier: str
    password: str

class UserCreate(BaseModel):
    name: str  # Nome obrigatório
    # Username removido - cadastro apenas com email ou telefone
    password: str
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str = "user"

class UserResponse(BaseModel):
    id: int
    name: str  # Nome do usuário
    # Username removido
    email: Optional[str]
    phone: Optional[str]
    phone_display: Optional[str] = None  # Campo para telefone formatado
    role: str
    is_active: bool

    class Config:
        from_attributes = True
    
    def __init__(self, **data):
        super().__init__(**data)
        # Adicionar telefone formatado automaticamente
        if self.phone:
            self.phone_display = format_phone_display(self.phone)

@router.post("/register", response_model=UserResponse)
async def register_user(user_data: UserCreate, db: Session = Depends(get_db)):
    # Verificar se pelo menos email ou telefone foi fornecido
    if not user_data.email and not user_data.phone:
        raise HTTPException(status_code=400, detail="Email ou telefone deve ser fornecido")
    
    # Validar tamanho da senha em bytes (máximo 72 bytes por limitação do bcrypt)
    try:
        password_bytes = user_data.password.encode("utf-8")
    except Exception:
        raise HTTPException(status_code=400, detail="Senha inválida")

    if len(password_bytes) > 72:
        raise HTTPException(status_code=400, detail="Senha não pode ter mais de 72 bytes quando codificada em UTF-8; reduza o tamanho da senha")
    
    # Normalizar telefone se fornecido
    normalized_phone = None
    if user_data.phone:
        normalized_phone = normalize_phone(user_data.phone)
        if not normalized_phone or not is_valid_phone(normalized_phone):
            raise HTTPException(status_code=400, detail="Formato de telefone inválido")
    
    normalized_email = user_data.email.strip().lower() if user_data.email else None

    # Verificar se email já existe (se fornecido)
    if normalized_email:
        existing_email = db.query(User).filter(func.lower(User.email) == normalized_email).first()
        if existing_email:
            raise HTTPException(status_code=400, detail="Email já está em uso")
    
    # Verificar se telefone já existe (se fornecido)
    if normalized_phone:
        existing_phone = db.query(User).filter(User.phone == normalized_phone).first()
        if existing_phone:
            raise HTTPException(status_code=400, detail="Telefone já está em uso")
    
    hashed_password = get_password_hash(user_data.password)
    new_user = User(
        name=user_data.name,  # Incluir nome
        # Username removido
    email=normalized_email,
        phone=normalized_phone,  # Salva telefone normalizado
        hashed_password=hashed_password,
        role=user_data.role
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return new_user

@router.post("/login")
async def login_for_access_token(
    login_data: LoginRequest,
    db: Session = Depends(get_db)
):
    try:
        user = None
        login_identifier = (login_data.login_identifier or "").strip()
        
        # Verificar se é um email (contém @)
        if "@" in login_identifier:
            email_identifier = login_identifier.lower()
            user = (
                db.query(User)
                .filter(func.lower(User.email) == email_identifier)
                .first()
            )
        elif is_phone_number(login_identifier):
            # Se parece com telefone, buscar de múltiplas formas
            # 1. Buscar exatamente como foi digitado
            user = db.query(User).filter(User.phone == login_identifier).first()
            
            # 2. Se não encontrou, normalizar e buscar
            if not user:
                normalized_phone = normalize_phone(login_identifier)
                if normalized_phone:
                    user = db.query(User).filter(User.phone == normalized_phone).first()
            
            # 3. Se ainda não encontrou, buscar telefone normalizado no formato original
            if not user and normalized_phone:
                # Buscar pelo telefone digitado normalizado
                from app.utils.phone_utils import format_phone_display
                formatted_phone = format_phone_display(normalized_phone)
                if formatted_phone:
                    user = db.query(User).filter(User.phone == formatted_phone).first()
        else:
            # Se não é email nem telefone, não há mais username
            user = None
        
        if not user or not verify_password(login_data.password, user.hashed_password):
            raise HTTPException(status_code=401, detail="Credenciais inválidas")
        
        if not user.is_active:
            raise HTTPException(status_code=401, detail="Usuário inativo")
        
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        # Usar o identificador único do usuário (ID) no token
        access_token = create_access_token(
            data={"sub": str(user.id)}, 
            expires_delta=access_token_expires
        )
        
        # Determinar o identificador principal para resposta
        display_name = user.email if user.email else format_phone_display(user.phone)
        
        return {
            "access_token": access_token, 
            "token_type": "bearer",
            "user_id": user.id,
            "name": user.name,  # Nome real do usuário do banco
            "username": display_name,  # Identificador usado no login
            "role": user.role
        }
    except HTTPException:
        # Re-raise HTTP exceptions
        raise
    except Exception as e:
        # Log outros erros para debugging
        print(f"Erro no login: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Erro interno: {str(e)}")