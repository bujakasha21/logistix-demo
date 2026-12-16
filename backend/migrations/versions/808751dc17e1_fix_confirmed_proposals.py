"""fix confirmed proposals

Revision ID: 808751dc17e1
Revises: c01487cd0709
Create Date: 2026-12-16 11:25:52.499324

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '808751dc17e1'
down_revision: Union[str, Sequence[str], None] = 'c01487cd0709'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Confirmed proposals were saved as "superseded" (a missing flush in accept_proposal): mark the one that was agreed."""
    op.execute(
        """
        UPDATE messages SET proposal_status = 'accepted' WHERE id IN (
            SELECT DISTINCT ON (o.id) m.id
            FROM offers o JOIN messages m ON m.offer_id = o.id
            WHERE o.status = 'accepted' AND m.kind = 'proposal' AND m.proposal_status = 'superseded' AND m.price_km = o.price_km
              AND NOT EXISTS (SELECT 1 FROM messages a WHERE a.offer_id = o.id AND a.proposal_status = 'accepted')
            ORDER BY o.id, m.created_at DESC, m.id DESC
        )
        """
    )


def downgrade() -> None:
    pass  # The wrong status is not worth restoring
