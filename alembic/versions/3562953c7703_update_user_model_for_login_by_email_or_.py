"""update_user_model_for_login_by_email_or_phone

Revision ID: 3562953c7703
Revises: 4987aec610d0
Create Date: 2025-09-23 09:58:35.208376

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3562953c7703'
down_revision: Union[str, Sequence[str], None] = '4987aec610d0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Para SQLite, precisamos recriar a tabela com as constraints corretas
    connection = op.get_bind()
    
    connection.execute(sa.text("""
        CREATE TABLE users_new (
            id INTEGER NOT NULL PRIMARY KEY,
            username VARCHAR UNIQUE,
            email VARCHAR UNIQUE,
            phone VARCHAR UNIQUE,
            hashed_password VARCHAR NOT NULL,
            is_active BOOLEAN DEFAULT 1,
            role VARCHAR DEFAULT 'user',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """))
    
    # Migrar dados existentes
    connection.execute(sa.text("""
        INSERT INTO users_new (id, username, email, phone, hashed_password, is_active, role, created_at)
        SELECT id, username, email, phone, hashed_password, is_active, role, created_at
        FROM users
    """))
    
    # Remover tabela antiga e renomear nova
    connection.execute(sa.text("DROP TABLE users"))
    connection.execute(sa.text("ALTER TABLE users_new RENAME TO users"))
    
    # Criar índices
    connection.execute(sa.text("CREATE INDEX ix_users_id ON users (id)"))
    connection.execute(sa.text("CREATE INDEX ix_users_username ON users (username)"))
    connection.execute(sa.text("CREATE INDEX ix_users_email ON users (email)"))
    connection.execute(sa.text("CREATE INDEX ix_users_phone ON users (phone)"))


def downgrade() -> None:
    """Downgrade schema."""
    # Reverter para estrutura anterior
    connection = op.get_bind()
    
    connection.execute(sa.text("""
        CREATE TABLE users_old (
            id INTEGER NOT NULL PRIMARY KEY,
            username VARCHAR UNIQUE NOT NULL,
            email VARCHAR UNIQUE,
            phone VARCHAR,
            hashed_password VARCHAR NOT NULL,
            is_active BOOLEAN DEFAULT 1,
            role VARCHAR DEFAULT 'user',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """))
    
    # Migrar dados de volta (apenas usuários com username)
    connection.execute(sa.text("""
        INSERT INTO users_old (id, username, email, phone, hashed_password, is_active, role, created_at)
        SELECT id, username, email, phone, hashed_password, is_active, role, created_at
        FROM users
        WHERE username IS NOT NULL
    """))
    
    # Remover tabela atual e renomear antiga
    connection.execute(sa.text("DROP TABLE users"))
    connection.execute(sa.text("ALTER TABLE users_old RENAME TO users"))
