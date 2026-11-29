"""Test-only setup for Finance approval limits (the table has no admin API yet)."""

from sqlalchemy import select


def set_finance_approval_limit(role_code: str, limit_inr: float, *, category: str = "general",
                               campus_email: str = "accounthead@qmis.edu") -> None:
    from app.core.database import SessionLocal
    from app.models import FinanceApprovalLimit, User

    with SessionLocal() as db:
        campus_id = db.scalar(select(User.campus_id).where(User.email == campus_email))
        row = db.scalar(
            select(FinanceApprovalLimit).where(
                FinanceApprovalLimit.campus_id == campus_id,
                FinanceApprovalLimit.role_code == role_code,
                FinanceApprovalLimit.category == category,
            )
        )
        if row is None:
            row = FinanceApprovalLimit(campus_id=campus_id, role_code=role_code, role_label=role_code, category=category)
            db.add(row)
        row.limit_inr = limit_inr
        db.commit()
