from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, field_validator
from datetime import datetime

from app.db.session import get_db
from app.db.base import User
from app.core.security import get_current_user, get_password_hash

router = APIRouter()

def check_minimum_admin_active(db: Session, exclude_user_id: int = None):
    """Verifica se há pelo menos um admin ativo no sistema"""
    query = db.query(User).filter(User.role == "admin", User.is_active == True)
    if exclude_user_id:
        query = query.filter(User.id != exclude_user_id)
    return query.count()

# ------- Schemas (Pydantic v2) -------

class UserCreate(BaseModel):
    name: str  # Nome obrigatório
    # Username removido - apenas email ou telefone
    email: Optional[str] = None
    phone: Optional[str] = None
    password: str
    role: str = "user"
    is_active: bool = True
    
    @field_validator('email')
    @classmethod
    def validate_email(cls, v):
        if v == "":
            return None
        return v
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v):
        if v == "":
            return None
        return v

class UserUpdate(BaseModel):
    name: Optional[str] = None  # Nome pode ser atualizado
    # Username removido
    email: Optional[str] = None
    phone: Optional[str] = None
    password: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    
    @field_validator('email')
    @classmethod
    def validate_email(cls, v):
        if v == "":
            return None
        return v
    
    @field_validator('phone')
    @classmethod
    def validate_phone(cls, v):
        if v == "":
            return None
        return v

class UserResponse(BaseModel):
    id: int
    name: str  # Nome do usuário
    # Username removido
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str
    is_active: bool
    created_at: datetime

    # Pydantic v2: substitui orm_mode=True
    model_config = ConfigDict(from_attributes=True)

# ------- Endpoints -------

@router.get("/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    # Pydantic v2
    return UserResponse.model_validate(current_user, from_attributes=True)

@router.get("/", response_model=List[UserResponse])
async def read_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")

    query = db.query(User)
    if search:
        query = query.filter(
            (User.email.ilike(f"%{search}%")) |
            (User.phone.ilike(f"%{search}%"))
        )

    users = query.offset(skip).limit(limit).all()
    return [UserResponse.model_validate(u, from_attributes=True) for u in users]

@router.post("/", response_model=UserResponse)
async def create_user(
    user_data: UserCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")

    # Validar que pelo menos email ou telefone foi fornecido
    if not user_data.email and not user_data.phone:
        raise HTTPException(status_code=400, detail="Email ou telefone deve ser fornecido")

    # email único (se informado)
    if user_data.email and db.query(User).filter(User.email == user_data.email).first():
        raise HTTPException(status_code=400, detail="Email already exists")

    # telefone único (se informado)
    if user_data.phone and db.query(User).filter(User.phone == user_data.phone).first():
        raise HTTPException(status_code=400, detail="Phone already exists")

    hashed_password = get_password_hash(user_data.password)

    new_user = User(
        name=user_data.name,  # Incluir nome
        # Username removido
        email=user_data.email,
        phone=user_data.phone,
        hashed_password=hashed_password,
        role=user_data.role,
        is_active=user_data.is_active,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return UserResponse.model_validate(new_user, from_attributes=True)

@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    user_data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # impedir se auto rebaixar
    if user.id == current_user.id and user_data.role == "user":
        raise HTTPException(status_code=400, detail="Cannot change your own role to user")

    # não deixar sem admin ativo
    if user.role == "admin" and user.is_active and user_data.role == "user":
        if check_minimum_admin_active(db, user.id) == 0:
            raise HTTPException(status_code=400, detail="Cannot change role: must have at least one active admin")

    if user.role == "admin" and user.is_active and user_data.is_active is False:
        if check_minimum_admin_active(db, user.id) == 0:
            raise HTTPException(status_code=400, detail="Cannot deactivate: must have at least one active admin")

    # email único (se alterar)
    if user_data.email is not None and user_data.email != user.email:
        if db.query(User).filter(User.email == user_data.email).first():
            raise HTTPException(status_code=400, detail="Email already exists")

    # phone único (se alterar)
    if user_data.phone is not None and user_data.phone != user.phone:
        if db.query(User).filter(User.phone == user_data.phone).first():
            raise HTTPException(status_code=400, detail="Phone already exists")

    # aplicar updates
    update_data = user_data.model_dump(exclude_unset=True)  # v2
    if "password" in update_data:
        update_data["hashed_password"] = get_password_hash(update_data.pop("password"))

    for field, value in update_data.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)

    return UserResponse.model_validate(user, from_attributes=True)

@router.delete("/{user_id}")
async def delete_user(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Verificar se está tentando deletar a si mesmo
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")

    # Verificar se é admin ativo e se há outros admins ativos
    if user.role == "admin" and user.is_active:
        active_admins_count = check_minimum_admin_active(db, user.id)
        if active_admins_count == 0:
            raise HTTPException(
                status_code=400, 
                detail="Cannot delete: must have at least one active admin. Currently there are no other active admins."
            )

    db.delete(user)
    db.commit()
    return {"message": f"User '{user.name}' deleted successfully"}
