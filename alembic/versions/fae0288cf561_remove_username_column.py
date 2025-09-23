"""remove_username_column

Revision ID: fae0288cf561
Revises: 3562953c7703
Create Date: 2025-09-23 11:46:07.745539

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'fae0288cf561'
down_revision: Union[str, Sequence[str], None] = '3562953c7703'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Para SQLite, usar batch operations para remover coluna username
    with op.batch_alter_table('users', recreate='always') as batch_op:
        batch_op.drop_column('username')


def downgrade() -> None:
    """Downgrade schema."""
    # Reverter mudanças
    with op.batch_alter_table('users', recreate='always') as batch_op:
        batch_op.add_column(sa.Column('username', sa.VARCHAR(), nullable=True))
