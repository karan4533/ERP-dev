"""Finance approvals: decide-approval is the only way to decide, within the role's approval limit."""

import os

os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["OTP_DEBUG"] = "true"
os.environ["JWT_SECRET"] = "test-secret-qmis-erp-finance-approvals"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.main import app
from tests.finance_test_helpers import set_finance_approval_limit
from tests.conftest import reset_sqlite_memory_schema

DECIDE = "/api/v1/finance/actions/decide-approval"


@pytest.fixture()
def client():
    reset_sqlite_memory_schema()
    with TestClient(app) as test_client:
        yield test_client


def _login(client: TestClient, email="accounthead@qmis.edu", password="accounts123") -> dict:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _approval(approval_id: str, amount: str, **extra) -> dict:
    return {"id": approval_id, "raisedBy": "transport@qmis.edu", "department": "Transport",
            "type": "Fuel Claim", "amount": amount, "status": "Pending", **extra}


def _seed(client, headers, approvals: list[dict]) -> None:
    saved = client.put("/api/v1/finance/state", headers=headers, json={"data": {
        "approvals": approvals, "transactions": [], "receipts": [], "auditLog": [],
        "sequence": {"pay": 1, "rec": 1, "txn": 1, "voucher": 1, "link": 1}, "meta": {"seeded": True},
    }})
    assert saved.status_code == 200, saved.text


def _row(client, headers, approval_id: str) -> dict:
    rows = client.get("/api/v1/finance/approvals", headers=headers).json()
    return next(row for row in rows if row["id"] == approval_id)


def test_approval_is_refused_without_a_configured_limit(client):
    head = _login(client)
    _seed(client, head, [_approval("APR-NOLIMIT", "₹100")])
    denied = client.post(DECIDE, headers=head, json={"approvalId": "APR-NOLIMIT", "decision": "approved"})
    assert denied.status_code == 403
    assert denied.json()["detail"]["code"] == "approval_limit_missing"
    assert _row(client, head, "APR-NOLIMIT")["status"] == "Pending"


def test_limit_is_enforced_and_history_is_recorded(client):
    head = _login(client)
    set_finance_approval_limit("accounthead", 5000)
    _seed(client, head, [_approval("APR-BIG", "₹6,000"), _approval("APR-OK", "₹4,000")])

    over = client.post(DECIDE, headers=head, json={"approvalId": "APR-BIG", "decision": "approved"})
    assert over.status_code == 403
    assert over.json()["detail"]["code"] == "approval_limit_exceeded"
    assert _row(client, head, "APR-BIG")["status"] == "Pending"

    ok = client.post(DECIDE, headers=head, json={"approvalId": "APR-OK", "decision": "approved", "remarks": "fine"})
    assert ok.status_code == 200, ok.text
    row = _row(client, head, "APR-OK")
    assert row["status"] == "Approved" and row["decidedBy"] == "accounthead@qmis.edu"
    assert row["history"][-1]["action"] == "approved"
    assert row["history"][-1]["limit"] == 5000 and row["history"][-1]["amount"] == 4000

    again = client.post(DECIDE, headers=head, json={"approvalId": "APR-OK", "decision": "rejected", "remarks": "x"})
    assert again.status_code == 409

    from app.core.database import SessionLocal
    from app.models import AuditLog

    with SessionLocal() as db:
        actions = set(db.scalars(select(AuditLog.action).where(AuditLog.entity_id == "APR-OK")).all())
    assert "FINANCE_APPROVAL_APPROVED" in actions


def test_category_limit_overrides_the_general_limit(client):
    head = _login(client)
    set_finance_approval_limit("accounthead", 1000)
    set_finance_approval_limit("accounthead", 50000, category="purchase")
    _seed(client, head, [_approval("APR-PO", "₹20,000", category="purchase")])
    ok = client.post(DECIDE, headers=head, json={"approvalId": "APR-PO", "decision": "approved"})
    assert ok.status_code == 200, ok.text


def test_reject_and_return_need_a_reason(client):
    head = _login(client)
    _seed(client, head, [_approval("APR-R1", "₹100"), _approval("APR-R2", "₹100")])
    for decision in ("rejected", "returned"):
        missing = client.post(DECIDE, headers=head, json={"approvalId": "APR-R1", "decision": decision})
        assert missing.status_code == 400
    returned = client.post(DECIDE, headers=head, json={"approvalId": "APR-R1", "decision": "returned", "remarks": "Attach bill"})
    assert returned.status_code == 200, returned.text
    assert _row(client, head, "APR-R1")["status"] == "Returned"
    rejected = client.post(DECIDE, headers=head, json={"approvalId": "APR-R2", "decision": "rejected", "remarks": "Duplicate"})
    assert rejected.status_code == 200
    assert _row(client, head, "APR-R2")["history"][-1]["remarks"] == "Duplicate"


def test_nobody_decides_their_own_request(client):
    head = _login(client)
    set_finance_approval_limit("accounthead", 500000)
    _seed(client, head, [_approval("APR-SELF", "₹100", raisedBy="accounthead@qmis.edu")])
    denied = client.post(DECIDE, headers=head, json={"approvalId": "APR-SELF", "decision": "approved"})
    assert denied.status_code == 403


def test_a_save_cannot_decide_change_or_remove_approvals(client):
    head = _login(client)
    _seed(client, head, [_approval("APR-KEEP", "₹100")])

    flipped = client.put("/api/v1/finance/approvals", headers=head, json=[_approval("APR-KEEP", "₹100", status="Approved")])
    assert flipped.status_code == 403
    assert flipped.json()["detail"]["code"] == "approval_server_only"

    pre_decided = client.put("/api/v1/finance/approvals", headers=head, json=[
        _approval("APR-KEEP", "₹100"), _approval("APR-NEW", "₹50", status="Approved"),
    ])
    assert pre_decided.status_code == 403

    dropped = client.put("/api/v1/finance/approvals", headers=head, json=[_approval("APR-ADDED", "₹50")])
    assert dropped.status_code == 200, dropped.text
    ids = {row["id"] for row in client.get("/api/v1/finance/approvals", headers=head).json()}
    assert ids == {"APR-KEEP", "APR-ADDED"}


def test_finance_assistant_cannot_decide_or_save_approvals(client):
    head = _login(client)
    set_finance_approval_limit("accounthead", 500000)
    _seed(client, head, [_approval("APR-FA", "₹100")])
    assistant = _login(client, "finance.assistant@qmis.edu", "finance123")
    assert client.post(DECIDE, headers=assistant, json={"approvalId": "APR-FA", "decision": "approved"}).status_code == 403
    assert client.put("/api/v1/finance/approvals", headers=assistant, json=[]).status_code == 403
    assert _row(client, head, "APR-FA")["status"] == "Pending"


def test_approval_limits_are_listed_for_the_campus(client):
    head = _login(client)
    set_finance_approval_limit("accounthead", 500000)
    rows = client.get("/api/v1/finance/approval-limits", headers=head)
    assert rows.status_code == 200, rows.text
    assert {"roleCode": "accounthead", "category": "general", "limitInr": 500000.0}.items() <= rows.json()[0].items()
