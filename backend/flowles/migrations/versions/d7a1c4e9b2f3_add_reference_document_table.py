"""add reference_document table (Flowles reference library)

Revision ID: d7a1c4e9b2f3
Revises: c5f2a8d3e1b9
"""

import sqlalchemy as sa
from alembic import op

revision = 'd7a1c4e9b2f3'
down_revision = 'c5f2a8d3e1b9'
branch_labels = None
depends_on = None


def upgrade() -> None:
    if 'reference_document' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'reference_document',
        sa.Column('id', sa.Text(), primary_key=True, unique=True),
        sa.Column('user_id', sa.Text(), nullable=False),
        sa.Column('title', sa.Text(), nullable=False),
        sa.Column('filename', sa.Text(), nullable=True),
        sa.Column('kind', sa.Text(), nullable=True),
        sa.Column('size', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('pages', sa.Integer(), nullable=True),
        sa.Column('words', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('text', sa.Text(), nullable=False),
        sa.Column('created_at', sa.BigInteger(), nullable=False),
        sa.Column('updated_at', sa.BigInteger(), nullable=False),
    )
    op.create_index('reference_document_user_id_idx', 'reference_document', ['user_id'])


def downgrade() -> None:
    op.drop_index('reference_document_user_id_idx', table_name='reference_document')
    op.drop_table('reference_document')
