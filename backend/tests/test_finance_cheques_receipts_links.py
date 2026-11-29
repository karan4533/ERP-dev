"""Finance Batch 3: cheque settlement, receipt delivery and payment links on the server."""

import os

os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["OTP_DEBUG"] = "true"
os.environ["JWT_SECRET"] = "test-secret-qmis-erp-finance-batch3"
os.environ["INTEGRATIONS_MODE"] = ""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.config import settings
from app.main import app
from tests.conftest import reset_sqlite_memory_schema

ACTIONS = "/api/v1/finance/actions"


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setattr(settings, "payment_provider", "stub")
    reset_sqlite_memory_schema()
    with TestClient(app) as test_client:
        yield test_client


def _login(client, email="accounthead@qmis.edu", password="accounts123") -> dict:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _seed(client, headers) -> None:
    saved = client.put("/api/v1/finance/state", headers=headers, json={"data": {
        "students": [{"id": "STU-1", "name": "Aarav Sharma", "admissionNo": "ADM-1", "className": "Grade 1", "academicYear": "2026-2027"}],
        "installments": [{"id": "INST-1", "studentId": "STU-1", "feeHead": "Tuition", "feeAmount": 1000,
                          "netAmount": 1000, "paidAmount": 0, "balanceAmount": 1000, "status": "UNPAID"}],
        "transactions": [], "receipts": [], "cheques": [], "paymentLinks": [], "auditLog": [],
        "sequence": {"pay": 1, "rec": 1, "txn": 1, "voucher": 1, "link": 1}, "meta": {"seeded": True},
    }})
    assert saved.status_code == 200, saved.text


def _state(client, headers) -> dict:
    return client.get("/api/v1/finance/state", headers=headers).json()["data"]


def _instalment(client, headers) -> dict:
    return next(row for row in _state(client, headers)["installments"] if row["id"] == "INST-1")


def _cheque(client, headers, amount=1000) -> dict:
    held = client.post(f"{ACTIONS}/collect-payment", headers=headers, json={
        "studentId": "STU-1", "paymentMode": "CHEQUE", "allocations": [{"installmentId": "INST-1", "amount": amount}],
        "details": {"chequeNo": "123456", "bank": "SBI", "chequeDate": "2026-11-01"}})
    assert held.status_code == 200, held.text
    return held.json()


def _settle(client, headers, cheque_id, status, reason=None):
    body = {"chequeId": cheque_id, "status": status}
    if reason is not None:
        body["reason"] = reason
    return client.post(f"{ACTIONS}/settle-cheque", headers=headers, json=body)


def _audit_actions(entity_id: str) -> set[str]:
    from app.core.database import SessionLocal
    from app.models import AuditLog

    with SessionLocal() as db:
        return set(db.scalars(select(AuditLog.action).where(AuditLog.entity_id == entity_id)).all())


def test_bouncing_a_cleared_cheque_gives_the_instalment_balance_back(client):
    head = _login(client)
    _seed(client, head)
    collected = _cheque(client, head)
    cheque_id = _state(client, head)["cheques"][0]["id"]
    receipt_id = collected["receipt"]["id"]

    assert _settle(client, head, cheque_id, "CLEARED").status_code == 200
    assert _instalment(client, head)["paidAmount"] == 1000

    no_reason = _settle(client, head, cheque_id, "BOUNCED")
    assert no_reason.status_code == 400
    bounced = _settle(client, head, cheque_id, "BOUNCED", reason="Insufficient funds")
    assert bounced.status_code == 200, bounced.text
    cheque = bounced.json()["cheque"]
    assert cheque["statusReason"] == "Insufficient funds"
    assert cheque["statusChangedBy"] == "accounthead@qmis.edu" and cheque["statusChangedAt"]

    row = _instalment(client, head)
    assert row["paidAmount"] == 0 and row["balanceAmount"] == 1000 and row["status"] == "UNPAID"
    receipt = next(r for r in _state(client, head)["receipts"] if r["id"] == receipt_id)
    assert receipt["status"] == "Bounced"
    assert {"FINANCE_CHEQUE_CLEARED", "FINANCE_CHEQUE_BOUNCED"} <= _audit_actions(cheque_id)


def test_bouncing_a_pending_cheque_leaves_the_instalment_unpaid(client):
    head = _login(client)
    _seed(client, head)
    _cheque(client, head, amount=400)
    cheque_id = _state(client, head)["cheques"][0]["id"]
    assert _settle(client, head, cheque_id, "BOUNCED", reason="Signature mismatch").status_code == 200
    row = _instalment(client, head)
    assert row["paidAmount"] == 0 and row["balanceAmount"] == 1000


def test_a_cheque_cannot_be_set_to_the_status_it_already_has(client):
    head = _login(client)
    _seed(client, head)
    _cheque(client, head)
    cheque_id = _state(client, head)["cheques"][0]["id"]
    assert _settle(client, head, cheque_id, "CLEARED").status_code == 200
    again = _settle(client, head, cheque_id, "CLEARED")
    assert again.status_code == 409
    assert _instalment(client, head)["paidAmount"] == 1000


def test_finance_assistant_can_settle_cheques_but_a_student_cannot(client):
    head = _login(client)
    _seed(client, head)
    _cheque(client, head)
    cheque_id = _state(client, head)["cheques"][0]["id"]
    student = _login(client, "student@qmis.edu", "student123")
    assert _settle(client, student, cheque_id, "CLEARED").status_code == 403
    assistant = _login(client, "finance.assistant@qmis.edu", "finance123")
    assert _settle(client, assistant, cheque_id, "CLEARED").status_code == 200


def test_only_issued_receipts_are_sent_and_every_attempt_is_audited(client):
    head = _login(client)
    _seed(client, head)
    held = _cheque(client, head, amount=300)["receipt"]
    refused = client.post(f"{ACTIONS}/send-receipt", headers=head, json={"receiptId": held["id"], "channel": "email"})
    assert refused.status_code == 409
    assert refused.json()["detail"]["code"] == "receipt_not_issued"

    paid = client.post(f"{ACTIONS}/collect-payment", headers=head, json={
        "studentId": "STU-1", "paymentMode": "CASH", "allocations": [{"installmentId": "INST-1", "amount": 200}]}).json()
    sent = client.post(f"{ACTIONS}/send-receipt", headers=head,
                       json={"receiptId": paid["receipt"]["id"], "channel": "email", "to": "zz-verify@example.test"})
    assert sent.status_code == 200, sent.text
    assert sent.json()["delivery"]["delivered"] is False
    assert any(action.startswith("FINANCE_RECEIPT_SEND_") for action in _audit_actions(paid["receipt"]["receiptNo"]))


def test_payment_link_is_sent_while_open_and_refused_once_paid(client):
    head = _login(client)
    _seed(client, head)
    link = client.post(f"{ACTIONS}/gateway-intent", headers=head,
                       json={"studentId": "STU-1", "amount": 500, "installmentIds": ["INST-1"]}).json()["intent"]
    assert link["status"] == "OPEN" and link["demo"] is True
    sent = client.post(f"{ACTIONS}/send-payment-link", headers=head,
                       json={"linkId": link["id"], "channel": "whatsapp", "to": "9000000000"})
    assert sent.status_code == 200, sent.text
    assert sent.json()["delivery"]["delivered"] is False
    assert any(action.startswith("FINANCE_PAYMENT_LINK_SEND_") for action in _audit_actions(link["id"]))

    confirmed = client.post(f"{ACTIONS}/gateway-confirm", headers=head, json={"reference": link["reference"]})
    assert confirmed.status_code == 200, confirmed.text
    after = client.post(f"{ACTIONS}/send-payment-link", headers=head, json={"linkId": link["id"], "channel": "email"})
    assert after.status_code == 409
    assert after.json()["detail"]["code"] == "link_not_open"
