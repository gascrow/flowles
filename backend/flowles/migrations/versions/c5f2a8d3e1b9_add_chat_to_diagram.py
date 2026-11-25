"""add chat history to diagram

Revision ID: c5f2a8d3e1b9
Revises: a3d9f1c2b7e4
"""

import sqlalchemy as sa
from alembic import op

revision = 'c5f2a8d3e1b9'
down_revision = 'a3d9f1c2b7e4'
branch_labels = None
depends_on = None


def upgrade() -> None:
    columns = [c['name'] for c in sa.inspect(op.get_bind()).get_columns('diagram')]
    if 'chat' not in columns:
        op.add_column('diagram', sa.Column('chat', sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column('diagram', 'chat')
