"""add compliance_rule table (per-user compliance rules, tied to reference documents)

Revision ID: f2c7a9d4b6e1
Revises: e4b8c2f6a1d3
"""

import sqlalchemy as sa
from alembic import op

revision = 'f2c7a9d4b6e1'
down_revision = 'e4b8c2f6a1d3'
branch_labels = None
depends_on = None


def upgrade() -> None:
    if 'compliance_rule' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'compliance_rule',
        sa.Column('id', sa.Text(), primary_key=True, unique=True),
        sa.Column('user_id', sa.Text(), nullable=False),
        sa.Column('data', sa.JSON(), nullable=False),
        sa.Column('created_at', sa.BigInteger(), nullable=False),
        sa.Column('updated_at', sa.BigInteger(), nullable=False),
    )
    op.create_index('compliance_rule_user_id_idx', 'compliance_rule', ['user_id'])


def downgrade() -> None:
    op.drop_index('compliance_rule_user_id_idx', table_name='compliance_rule')
    op.drop_table('compliance_rule')
