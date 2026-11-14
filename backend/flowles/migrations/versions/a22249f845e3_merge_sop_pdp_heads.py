"""merge_sop_pdp_heads

Revision ID: a22249f845e3
Revises: 0bd252b206fb, sop_pdp_001
Create Date: 2026-11-13 22:25:27.906059

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import flowles.internal.db


# revision identifiers, used by Alembic.
revision: str = 'a22249f845e3'
down_revision: Union[str, None] = ('0bd252b206fb', 'sop_pdp_001')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
