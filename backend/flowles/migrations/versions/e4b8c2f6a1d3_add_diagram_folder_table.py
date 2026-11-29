"""add diagram_folder table (dashboard folders on the server)

Revision ID: e4b8c2f6a1d3
Revises: d7a1c4e9b2f3
"""

import sqlalchemy as sa
from alembic import op

revision = 'e4b8c2f6a1d3'
down_revision = 'd7a1c4e9b2f3'
branch_labels = None
depends_on = None


def upgrade() -> None:
    if 'diagram_folder' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'diagram_folder',
        sa.Column('id', sa.Text(), primary_key=True, unique=True),
        sa.Column('user_id', sa.Text(), nullable=False),
        sa.Column('team_id', sa.Text(), nullable=True),
        sa.Column('parent_id', sa.Text(), nullable=True),
        sa.Column('name', sa.Text(), nullable=False),
        sa.Column('created_at', sa.BigInteger(), nullable=False),
        sa.Column('updated_at', sa.BigInteger(), nullable=False),
    )
    op.create_index('diagram_folder_user_id_idx', 'diagram_folder', ['user_id'])


def downgrade() -> None:
    op.drop_index('diagram_folder_user_id_idx', table_name='diagram_folder')
    op.drop_table('diagram_folder')
