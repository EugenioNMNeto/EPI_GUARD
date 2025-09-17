from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel, ConfigDict
from datetime import datetime

from app.db.session import get_db
from app.db.base import Department, User
from app.core.security import get_current_user

router = APIRouter()

# ------- Schemas (Pydantic v2) -------

class DepartmentCreate(BaseModel):
    nome: str
    ativo: bool = True

class DepartmentUpdate(BaseModel):
    nome: Optional[str] = None
    ativo: Optional[bool] = None

class DepartmentResponse(BaseModel):
    id: int
    nome: str
    ativo: bool
    criado_em: datetime
    quantidade_usuarios: int = 0

    # Pydantic v2: substitui orm_mode=True
    model_config = ConfigDict(from_attributes=True)

class DepartmentWithUsersResponse(BaseModel):
    id: int
    nome: str
    ativo: bool
    criado_em: datetime
    usuarios: List[dict] = []

    model_config = ConfigDict(from_attributes=True)

# ------- Endpoints -------

@router.get("/", response_model=List[DepartmentResponse])
async def listar_departamentos(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = None,
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Não tem permissões suficientes")

    query = db.query(Department)
    if search:
        query = query.filter(Department.nome.ilike(f"%{search}%"))

    departments = query.offset(skip).limit(limit).all()

    # Adicionar contagem de usuários para cada departamento
    result = []
    for dept in departments:
        dept_dict = DepartmentResponse.model_validate(dept, from_attributes=True)
        dept_dict.quantidade_usuarios = len(dept.usuarios)
        result.append(dept_dict)

    return result

@router.get("/{department_id}", response_model=DepartmentWithUsersResponse)
async def ler_departamento(
    department_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Não tem permissões suficientes")

    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Departamento não encontrado")

    # Preparar resposta com usuários
    users_data = []
    for user in department.usuarios:
        users_data.append({
            "id": user.id,
            "nome_usuario": user.username,
            "email": user.email,
            "papel": user.role,
            "ativo": user.is_active
        })

    # Criar resposta manualmente para evitar problemas de validação
    result = DepartmentWithUsersResponse(
        id=department.id,
        nome=department.nome,
        ativo=department.ativo,
        criado_em=department.criado_em,
        usuarios=users_data
    )

    return result

@router.post("/", response_model=DepartmentResponse)
async def criar_departamento(
    department_data: DepartmentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Não tem permissões suficientes")

    # Verificar se nome já existe
    if db.query(Department).filter(Department.nome == department_data.nome).first():
        raise HTTPException(status_code=400, detail="Nome do departamento já existe")

    new_department = Department(
        nome=department_data.nome,
        ativo=department_data.ativo,
    )
    db.add(new_department)
    db.commit()
    db.refresh(new_department)

    result = DepartmentResponse.model_validate(new_department, from_attributes=True)
    result.quantidade_usuarios = 0

    return result

@router.put("/{department_id}", response_model=DepartmentResponse)
async def atualizar_departamento(
    department_id: int,
    department_data: DepartmentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Não tem permissões suficientes")

    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Departamento não encontrado")

    # Verificar se nome já existe (se estiver alterando)
    if department_data.nome and department_data.nome != department.nome:
        if db.query(Department).filter(Department.nome == department_data.nome).first():
            raise HTTPException(status_code=400, detail="Nome do departamento já existe")

    # Aplicar updates
    update_data = department_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(department, field, value)

    db.commit()
    db.refresh(department)

    # Criar dicionário com dados do departamento
    department_dict = {
        "id": department.id,
        "nome": department.nome,
        "ativo": department.ativo,
        "criado_em": department.criado_em,
        "quantidade_usuarios": len(department.usuarios)
    }

    return DepartmentResponse(**department_dict)

@router.delete("/{department_id}")
async def deletar_departamento(
    department_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Não tem permissões suficientes")

    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Departamento não encontrado")

    # Verificar se há usuários no departamento
    if len(department.usuarios) > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Não pode deletar departamento com {len(department.usuarios)} usuários. Remova todos os usuários primeiro."
        )

    db.delete(department)
    db.commit()
    return {"message": "Departamento deletado com sucesso"}

# ------- Endpoints para gerenciar usuários em departamentos -------

@router.post("/{department_id}/users/{user_id}")
async def adicionar_usuario_departamento(
    department_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Não tem permissões suficientes")

    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Departamento não encontrado")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    # Verificar se usuário já está no departamento
    if user in department.usuarios:
        raise HTTPException(status_code=400, detail="Usuário já está neste departamento")

    department.usuarios.append(user)
    db.commit()

    return {"message": f"Usuário {user.username} adicionado ao departamento {department.nome}"}

@router.delete("/{department_id}/users/{user_id}")
async def remover_usuario_departamento(
    department_id: int,
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Não tem permissões suficientes")

    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Departamento não encontrado")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    # Verificar se usuário está no departamento
    if user not in department.usuarios:
        raise HTTPException(status_code=400, detail="Usuário não está neste departamento")

    department.usuarios.remove(user)
    db.commit()

    return {"message": f"Usuário {user.username} removido do departamento {department.nome}"}

@router.get("/users/{user_id}/departments", response_model=List[DepartmentResponse])
async def listar_departamentos_usuario(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "admin" and current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Não tem permissões suficientes")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")

    result = []
    for dept in user.departamentos:
        dept_dict = DepartmentResponse.model_validate(dept, from_attributes=True)
        dept_dict.quantidade_usuarios = len(dept.usuarios)
        result.append(dept_dict)

    return result