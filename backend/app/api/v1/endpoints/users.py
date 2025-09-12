from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel
from datetime import datetime  # Adicione esta importação

from app.db.session import get_db
from app.db.base import User
from app.core.security import get_current_user, get_password_hash

router = APIRouter()

def check_minimum_admin_active(db: Session, exclude_user_id: int = None):
    """Verifica se há pelo menos um admin ativo no sistema"""
    query = db.query(User).filter(User.role == "admin", User.is_active == True)
    if exclude_user_id:
        query = query.filter(User.id != exclude_user_id)
    
    active_admins_count = query.count()
    return active_admins_count

class UserCreate(BaseModel):
    username: str
    email: str = None
    password: str
    role: str = "user"
    is_active: bool = True

class UserUpdate(BaseModel):
    username: str = None
    email: str = None
    password: str = None
    role: str = None
    is_active: bool = None

class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    role: str
    is_active: bool
    created_at: datetime  # Mude de str para datetime

    class Config:
        from_attributes = True

@router.get("/me", response_model=UserResponse)
async def read_users_me(
    current_user: User = Depends(get_current_user)
):
    return UserResponse.from_orm(current_user)

@router.get("/", response_model=List[UserResponse])
async def read_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 100,
    search: str = None
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    query = db.query(User)
    
    if search:
        query = query.filter(
            (User.username.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%"))
        )
    
    users = query.offset(skip).limit(limit).all()
    return [UserResponse.from_orm(user) for user in users]

@router.post("/", response_model=UserResponse)
async def create_user(
    user_data: UserCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Check if username already exists
    existing_user = db.query(User).filter(User.username == user_data.username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    # Check if email already exists (if provided)
    if user_data.email:
        existing_email = db.query(User).filter(User.email == user_data.email).first()
        if existing_email:
            raise HTTPException(status_code=400, detail="Email already exists")
    
    # Hash the password
    hashed_password = get_password_hash(user_data.password)
    
    # Create new user
    new_user = User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=hashed_password,
        role=user_data.role,
        is_active=user_data.is_active
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return UserResponse.from_orm(new_user)

@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    user_data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    # Find the user to update
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Prevent admin from demoting themselves
    if user.id == current_user.id and user_data.role == "user":
        raise HTTPException(status_code=400, detail="Cannot change your own role to user")
    
    # Check if this would leave no active admin
    if user.role == "admin" and user.is_active and user_data.role == "user":
        # User is currently an active admin and we're trying to change them to user
        active_admins_count = check_minimum_admin_active(db, user.id)
        if active_admins_count == 0:
            raise HTTPException(status_code=400, detail="Cannot change role: must have at least one active admin")
    
    # Check if this would deactivate the last active admin
    if user.role == "admin" and user.is_active and user_data.is_active == False:
        active_admins_count = check_minimum_admin_active(db, user.id)
        if active_admins_count == 0:
            raise HTTPException(status_code=400, detail="Cannot deactivate: must have at least one active admin")
    
    # Check for username uniqueness if being updated
    if user_data.username and user_data.username != user.username:
        existing_user = db.query(User).filter(User.username == user_data.username).first()
        if existing_user:
            raise HTTPException(status_code=400, detail="Username already exists")
    
    # Check for email uniqueness if being updated
    if user_data.email is not None and user_data.email != user.email:
        existing_email = db.query(User).filter(User.email == user_data.email).first()
        if existing_email:
            raise HTTPException(status_code=400, detail="Email already exists")
    
    # Update user fields
    update_data = user_data.dict(exclude_unset=True)
    if 'password' in update_data:
        update_data['hashed_password'] = get_password_hash(update_data.pop('password'))
    
    for field, value in update_data.items():
        setattr(user, field, value)
    
    db.commit()
    db.refresh(user)
    
    return UserResponse.from_orm(user)

@router.delete("/{user_id}")
async def delete_user(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    
    # Check if deleting this user would leave no active admin
    if user.role == "admin" and user.is_active:
        active_admins_count = check_minimum_admin_active(db, user.id)
        if active_admins_count == 0:
            raise HTTPException(status_code=400, detail="Cannot delete: must have at least one active admin")
    
    db.delete(user)
    db.commit()
    
    return {"message": "User deleted successfully"}