from infrastructure.db.db import Base
from infrastructure.db.models.users import UserProfileSQL, UserSQL

# Alembic's env.py takes Base from here; importing the models registers their
# tables on Base.metadata, so autogenerate sees only the models imported above.
__all__ = ["Base", "UserProfileSQL", "UserSQL"]
