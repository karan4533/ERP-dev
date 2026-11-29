import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import JSON, CheckConstraint, DateTime, ForeignKey, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, utcnow


class FinanceRecord(Base):
    """One finance document row (fee structure, receipt, transaction, etc.)."""

    __tablename__ = "finance_records"
    __table_args__ = (UniqueConstraint("campus_id", "collection", "public_id", name="uq_finance_record"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    campus_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("campuses.id"), nullable=False, index=True)
    collection: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    public_id: Mapped[str] = mapped_column(String(80), nullable=False)
    body: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


FINANCE_APPROVAL_LIMIT_CATEGORIES = ("general", "purchase", "material_request", "expense", "salary_advance")


class FinanceApprovalLimit(Base):
    """Campus per-role spend cap for Finance approvals (Alembic 0028)."""

    __tablename__ = "finance_approval_limits"
    __table_args__ = (
        UniqueConstraint("campus_id", "role_code", "category", name="uq_finance_approval_limits_campus_role_cat"),
        CheckConstraint(
            "category IN ('general', 'purchase', 'material_request', 'expense', 'salary_advance')",
            name="ck_finance_approval_limits_category",
        ),
        CheckConstraint("limit_inr >= 0", name="ck_finance_approval_limits_nonneg"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    campus_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("campuses.id"), nullable=False, index=True)
    role_code: Mapped[str] = mapped_column(String(64), nullable=False)
    role_label: Mapped[str] = mapped_column(String(120), nullable=False, default="", server_default="")
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="general", server_default="general")
    limit_inr: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False, default=0, server_default="0")
    updated_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
