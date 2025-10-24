from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
from fastapi import HTTPException, status, Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.db.base import User
from app.core.config import settings

"""Password hashing context.

We include a pure-Python fallback scheme (pbkdf2_sha256) as the default to avoid
issues on systems where the native bcrypt C extension is not available or broken.
Existing bcrypt hashes will still verify because they are included in the schemes.
"""
pwd_context = CryptContext(schemes=["bcrypt", "pbkdf2_sha256"], default="pbkdf2_sha256", deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/v1/auth/login")

# Bcrypt tem limite de 72 bytes para senhas
MAX_PASSWORD_LENGTH = 72

def _truncate_password(password: str) -> str:
    """Trunca a senha para o limite de 72 bytes do bcrypt"""
    if isinstance(password, str):
        # Trabalhar em bytes para garantir que o resultado final tenha <= 72 bytes
        password_bytes = password.encode('utf-8')
        if len(password_bytes) <= MAX_PASSWORD_LENGTH:
            return password

        # Trunca em 72 bytes e decodifica ignorando porções inválidas
        truncated = password_bytes[:MAX_PASSWORD_LENGTH].decode('utf-8', errors='ignore')

        # Como precaução, re-encode e assegura que o comprimento em bytes seja <= MAX_PASSWORD_LENGTH
        tb = truncated.encode('utf-8')
        if len(tb) <= MAX_PASSWORD_LENGTH:
            return truncated

        # Se ainda exceder por causa de diferenças de encoding, cortar novamente em bytes até caber
        while len(tb) > MAX_PASSWORD_LENGTH:
            tb = tb[:MAX_PASSWORD_LENGTH]
            truncated = tb.decode('utf-8', errors='ignore')
            tb = truncated.encode('utf-8')

        return truncated
    return password

def verify_password(plain_password, hashed_password):
    # Trunca a senha antes de verificar
    truncated_password = _truncate_password(plain_password)
    try:
        return pwd_context.verify(truncated_password, hashed_password)
    except ValueError as e:
        # Erros do backend de hashing (ex: senha >72 bytes) não devem gerar 500 no login.
        # Logamos e retornamos False para que o fluxo trate como credenciais inválidas.
        print(f"Security verify_password error: {e}")
        return False

def get_password_hash(password):
    # Trunca a senha antes de fazer hash
    truncated_password = _truncate_password(password)
    return pwd_context.hash(truncated_password)

def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    # Buscar por ID (novo formato padrão)
    try:
        user_id_int = int(user_id)
        user = db.query(User).filter(User.id == user_id_int).first()
        if user:
            return user
    except ValueError:
        # Se não conseguir converter para int, token inválido
        raise credentials_exception
    
    # Se não encontrou usuário, token inválido
    raise credentials_exception