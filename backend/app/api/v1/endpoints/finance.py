import logging

from fastapi import APIRouter, Body, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.deps import require_any, require_permission
from app.models import User
from app.services import fee_reminders
from app.services import finance as svc
from app.services import finance_actions as actions

router = APIRouter(prefix="/api/v1/finance", tags=["finance"])


@router.get("/state")
def get_finance_state(
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.write", "finance.collect")),
) -> dict:
    return svc.get_state(db, user)


@router.get("/my-fees")
def get_my_fees_route(
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("finance.read")),
) -> dict:
    """Parent/student scoped fee ledger (children / self only)."""
    result = svc.get_my_fees(db, user)
    from app.deps import role_code_for

    if role_code_for(db, user) == "parent":
        try:
            fee_reminders.run_sweep(db, user.campus_id, student_ids=svc._child_student_ids_for_actor(db, user))
        except Exception:  # reminders must never break the fee page
            db.rollback()
            logging.getLogger(__name__).exception("Fee reminder sweep failed for a parent")
    return result


@router.put("/state")
def put_finance_state(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("finance.write")),
) -> dict:
    return svc.save_state(db, user, body)


@router.post("/state/reset")
def reset_finance_state(
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("finance.write")),
) -> dict:
    return svc.reset_state(db, user)


@router.post("/actions/collect-payment")
def collect_payment_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.collect", "finance.write")),
) -> dict:
    return actions.collect_payment(db, user, body)


@router.post("/actions/pay-my-fees")
def pay_my_fees_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("finance.pay")),
) -> dict:
    """Parent/student online payment for linked children / self (scoped)."""
    return actions.pay_my_fees(db, user, body)


@router.post("/actions/settle-cheque")
def settle_cheque_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.collect", "finance.write")),
) -> dict:
    return actions.settle_cheque(db, user, body)


@router.post("/actions/send-receipt")
def send_receipt_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.collect", "finance.write")),
) -> dict:
    return actions.send_receipt(db, user, body)


@router.post("/actions/send-payment-link")
def send_payment_link_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.collect", "finance.write")),
) -> dict:
    return actions.send_payment_link(db, user, body)


@router.post("/actions/gateway-intent")
def gateway_intent_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.collect", "finance.write", "finance.pay")),
) -> dict:
    """Account Head desk (collect/write) + parent/student portal (finance.pay; scoped in service)."""
    return actions.create_gateway_intent(db, user, body)


@router.post("/actions/gateway-confirm")
def gateway_confirm_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.approve", "finance.write", "finance.collect", "finance.pay")),
) -> dict:
    """Verify Razorpay signature and settle fees. Portal uses finance.pay; desk uses collect/write/approve."""
    return actions.confirm_gateway_payment(db, user, body)


@router.post("/actions/reminder-sweep")
def reminder_sweep_route(
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.collect", "finance.write")),
) -> dict:
    """Send due in-app fee reminders to parents now (idempotent; see services/fee_reminders.py)."""
    return fee_reminders.run_sweep(db, user.campus_id)


@router.post("/actions/apply-hr-concessions")
def apply_hr_concessions_route(
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.approve", "finance.write")),
) -> dict:
    return actions.apply_hr_concessions(db, user)


@router.post("/actions/post-payroll-voucher")
def post_payroll_voucher_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.write", "finance.approve", "hr.write")),
) -> dict:
    return actions.post_payroll_voucher(db, user, body)


@router.post("/actions/decide-approval")
def decide_approval_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.approve", "finance.write")),
) -> dict:
    return actions.decide_approval(db, user, body)


@router.post("/actions/reverse-transaction")
def reverse_transaction_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.approve", "finance.write")),
) -> dict:
    """Reverse a posted money-out entry with contra ledger entries (reason required)."""
    return actions.reverse_transaction(db, user, body)


@router.post("/actions/edit-narration")
def edit_narration_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.approve", "finance.write")),
) -> dict:
    """Change a transaction's narration on the ledger and books; amounts never change."""
    return actions.edit_narration(db, user, body)


@router.get("/approval-limits")
def approval_limits_route(
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.approve", "finance.read")),
) -> list:
    """Campus per-role caps that decide-approval enforces (read-only)."""
    return actions.list_approval_limits(db, user)


@router.post("/actions/post-transport-enrollment-fee")
def post_transport_enrollment_fee_route(
    body: dict = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_any("ops.write", "finance.write")),
) -> dict:
    """Transport Manager enrollment → Fee Collection / Parent Academic Payment installments."""
    return actions.post_transport_enrollment_fee(db, user, body)


@router.get("/{collection}")
def list_finance_collection(
    collection: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_any("finance.read", "finance.write", "finance.collect")),
) -> list:
    return svc.list_collection(db, user, collection)


@router.put("/{collection}")
def replace_finance_collection(
    collection: str,
    body: list = Body(...),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("finance.write")),
) -> list:
    return svc.replace_collection(db, user, collection, body)
