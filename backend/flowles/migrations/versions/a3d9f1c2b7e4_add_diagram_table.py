"""add diagram table (SOP2Flow BPMN files)

Revision ID: a3d9f1c2b7e4
Revises: 0bd252b206fb
"""

import sqlalchemy as sa
from alembic import op

revision = 'a3d9f1c2b7e4'
down_revision = '0bd252b206fb'
branch_labels = None
depends_on = None


def upgrade() -> None:
    if 'diagram' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'diagram',
        sa.Column('id', sa.Text(), primary_key=True, unique=True),
        sa.Column('user_id', sa.Text(), nullable=False),
        sa.Column('team_id', sa.Text(), nullable=True),
        sa.Column('folder_id', sa.Text(), nullable=True),
        sa.Column('title', sa.Text(), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('content', sa.Text(), nullable=True),
        sa.Column('xml', sa.Text(), nullable=True),
        sa.Column('process', sa.JSON(), nullable=True),
        sa.Column('status', sa.Text(), nullable=False, server_default='draft'),
        sa.Column('category', sa.Text(), nullable=True),
        sa.Column('elements_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('is_starred', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('is_archived', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('deleted_at', sa.BigInteger(), nullable=True),
        sa.Column('created_at', sa.BigInteger(), nullable=False),
        sa.Column('updated_at', sa.BigInteger(), nullable=False),
    )
    op.create_index('diagram_user_id_idx', 'diagram', ['user_id'])


def downgrade() -> None:
    op.drop_index('diagram_user_id_idx', table_name='diagram')
    op.drop_table('diagram')
