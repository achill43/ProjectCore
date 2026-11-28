from datetime import datetime
from enum import Enum

from infrastructure.db.db import Base
from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship


class UserType(str, Enum):
    ADMIN = "admin"
    CUSTOMER = "customer"
    USER = "user"


class UserSQL(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    phone_number: Mapped[str] = mapped_column(index=True, unique=True, nullable=False)
    password: Mapped[str]
    is_active: Mapped[bool] = mapped_column(default=False)
    one_time_code: Mapped[str] = mapped_column(default="")
    # Коли надіслано останній код підтвердження. Повторна реєстрація того
    # самого номера надсилає новий код не раніше, ніж мине пауза.
    code_sent_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    # Скільки разів вводили поточний код. Після ліміту код більше не приймається,
    # щоб його не можна було підібрати перебором; новий код скидає лічильник.
    code_attempts: Mapped[int] = mapped_column(default=0, server_default="0")

    profile: Mapped["UserProfileSQL"] = relationship(
        "UserProfileSQL", back_populates="user", uselist=False
    )

    def __repr__(self) -> str:
        return f"<User id={self.id} phone_number={self.phone_number}>"

    def __str__(self) -> str:
        return self.__repr__()


class UserProfileSQL(Base):
    __tablename__ = "user_profiles"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    first_name: Mapped[str] = mapped_column(index=True)
    last_name: Mapped[str] = mapped_column(index=True)
    email: Mapped[str] = mapped_column(index=True, unique=True)
    user_type: Mapped[UserType] = mapped_column(default=UserType.USER)
    photo_url: Mapped[str] = mapped_column(nullable=True)

    user: Mapped["UserSQL"] = relationship("UserSQL")

    def __repr__(self) -> str:
        return f"<UserProfile id={self.id} user_id={self.user_id}; email={self.email}; user_type={self.user_type}>"

    def __str__(self) -> str:
        return self.__repr__()
