"""Finance Batch 4: ledger reversals (contra entries) and narration edits on the server."""

import os
import re

os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["OTP_DEBUG"] = "true"
os.environ["JWT_SECRET"] = "test-secret-qmis-erp-finance-ledger-actions"
os.environ["INTEGRATIONS_MODE"] = ""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.config import settings
from app.main import app
from tests.finance_test_helpers import set_finance_approval_limit
from tests.conftest import reset_sqlite_memory_schema

ACTIONS = "/api/v1/finance/actions"
DECIDE = f"{ACTIONS}/decide-approval"
REVERSE = f"{ACTIONS}/reverse-transaction"
NARRATE = f"{ACTIONS}/edit-narration"
BOOK_KEYS = ("glEntries", "dayBookEntries", "cashBookEntries", "bankBookEntries", "onlineBookEntries")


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


def _seed(client, headers, approvals=None) -> None:
    saved = client.put("/api/v1/finance/state", headers=headers, json={"data": {
        "students": [{"id": "STU-1", "name": "Aarav Sharma", "admissionNo": "ADM-1", "className": "Grade 1", "academicYear": "2026-2027"}],
        "installments": [{"id": "INST-1", "studentId": "STU-1", "feeHead": "Tuition", "feeAmount": 1000,
                          "netAmount": 1000, "paidAmount": 0, "balanceAmount": 1000, "status": "UNPAID"}],
        "approvals": approvals or [], "transactions": [], "receipts": [], "cheques": [], "paymentLinks": [],
        "auditLog": [], "sequence": {"pay": 1, "rec": 1, "txn": 1, "voucher": 1, "link": 1}, "meta": {"seeded": True},
    }})
    assert saved.status_code == 200, saved.text


def _state(client, headers) -> dict:
    return client.get("/api/v1/finance/state", headers=headers).json()["data"]


def _money(value) -> float:
    if not value or value == "—":
        return 0.0
    return float(re.sub(r"[^\d.]", "", str(value)) or 0)


def _book_rows(state: dict, txn_id: str) -> list[dict]:
    return [row for key in BOOK_KEYS for row in state.get(key) or [] if str(row.get("sourceTransactionId")) == txn_id]


def _net_by_account(rows: list[dict]) -> dict[str, float]:
    net: dict[str, float] = {}
    for row in rows:
        if "ledgerAccount" in row:
            net[row["ledgerAccount"]] = net.get(row["ledgerAccount"], 0) + _money(row.get("debit")) - _money(row.get("credit"))
    return {account: round(value, 2) for account, value in net.items() if round(value, 2)}


def _payout(client, head) -> str:
    """Approve a ₹250 request; the approval posts an outgoing entry. Returns its transaction id."""
    set_finance_approval_limit("accounthead", 5000)
    _seed(client, head, approvals=[{"id": "APR-PAY", "raisedBy": "transport@qmis.edu", "department": "Transport",
                                   "type": "Fuel Claim", "amount": "₹250", "status": "Pending"}])
    decided = client.post(DECIDE, headers=head, json={"approvalId": "APR-PAY", "decision": "approved"})
    assert decided.status_code == 200, decided.text
    out = [t for t in _state(client, head)["transactions"] if str(t.get("direction")).upper() == "OUT"]
    assert len(out) == 1, out
    return out[0]["id"]


def _audit_actions(entity_id: str) -> set[str]:
    from app.core.database import SessionLocal
    from app.models import AuditLog

    with SessionLocal() as db:
        return set(db.scalars(select(AuditLog.action).where(AuditLog.entity_id == entity_id)).all())


def _cheque_collected(client, head) -> str:
    held = client.post(f"{ACTIONS}/collect-payment", headers=head, json={
        "studentId": "STU-1", "paymentMode": "CHEQUE", "allocations": [{"installmentId": "INST-1", "amount": 1000}],
        "details": {"chequeNo": "555001", "bank": "SBI", "chequeDate": "2026-11-01"}})
    assert held.status_code == 200, held.text
    return _state(client, head)["cheques"][0]["id"]


def test_reversing_a_payout_adds_contra_entries_and_keeps_the_originals(client):
    head = _login(client)
    txn_id = _payout(client, head)
    before = _book_rows(_state(client, head), txn_id)
    assert before
    assert _net_by_account(before) and round(sum(_net_by_account(before).values()), 2) == 0  # a balanced entry

    assert client.post(REVERSE, headers=head, json={"transactionId": txn_id}).status_code == 400
    assert client.post(REVERSE, headers=head, json={"transactionId": txn_id, "reason": "  "}).status_code == 400

    done = client.post(REVERSE, headers=head, json={"transactionId": txn_id, "reason": "Wrong payee"})
    assert done.status_code == 200, done.text
    assert done.json()["reversedEntries"] == len(before)

    state = _state(client, head)
    txn = next(t for t in state["transactions"] if t["id"] == txn_id)
    assert txn["status"] == "REVERSED" and txn["reversalReason"] == "Wrong payee"

    after = _book_rows(state, txn_id)
    originals = [row for row in after if not row.get("reversalOf")]
    contras = [row for row in after if row.get("reversalOf")]
    assert sorted(row["id"] for row in originals) == sorted(row["id"] for row in before)  # untouched originals
    assert len(contras) == len(before)
    assert all(row.get("status", "Reversed") == "Reversed" for row in contras)  # books without a status column skip this
    # Each account nets to zero across the original and its contra entries.
    assert _net_by_account(after) == {}
    assert "LEDGER_ENTRY_REVERSED" in {row["action"] for row in state["auditLog"]}
    assert "FINANCE_LEDGER_REVERSED" in _audit_actions(txn_id)


def test_a_reversed_entry_cannot_be_reversed_again_and_money_in_is_refused(client):
    head = _login(client)
    txn_id = _payout(client, head)
    assert client.post(REVERSE, headers=head, json={"transactionId": txn_id, "reason": "first"}).status_code == 200
    again = client.post(REVERSE, headers=head, json={"transactionId": txn_id, "reason": "second"})
    assert again.status_code == 409 and again.json()["detail"]["code"] == "already_reversed"

    collected = client.post(f"{ACTIONS}/collect-payment", headers=head, json={
        "studentId": "STU-1", "paymentMode": "CASH", "allocations": [{"installmentId": "INST-1", "amount": 100}]})
    assert collected.status_code == 200, collected.text
    money_in = collected.json()["transaction"]["id"]
    refused = client.post(REVERSE, headers=head, json={"transactionId": money_in, "reason": "wrong student"})
    assert refused.status_code == 409 and refused.json()["detail"]["code"] == "reversal_not_supported"


def test_narration_after_posting_needs_a_reason_and_changes_text_only(client):
    head = _login(client)
    txn_id = _payout(client, head)
    before = _book_rows(_state(client, head), txn_id)
    amounts = [(row["id"], row.get("debit"), row.get("credit")) for row in before]

    no_reason = client.post(NARRATE, headers=head, json={"transactionId": txn_id, "narration": "Fuel for van 4"})
    assert no_reason.status_code == 400
    assert client.post(NARRATE, headers=head, json={"transactionId": txn_id, "narration": "", "reason": "x"}).status_code == 400

    done = client.post(NARRATE, headers=head, json={"transactionId": txn_id, "narration": "Fuel for van 4", "reason": "Clearer narration"})
    assert done.status_code == 200, done.text
    state = _state(client, head)
    rows = _book_rows(state, txn_id)
    assert all(row.get("description") == "Fuel for van 4" for row in rows if "description" in row)
    assert [(row["id"], row.get("debit"), row.get("credit")) for row in rows] == amounts
    assert next(t for t in state["transactions"] if t["id"] == txn_id)["narration"] == "Fuel for van 4"
    audit = [row for row in state["auditLog"] if row["action"] == "NARRATION_CHANGED"]
    assert audit and audit[0]["reason"] == "Clearer narration"


def test_a_bounced_cheque_reverses_its_clearance_entries_and_cannot_be_cleared_again(client):
    head = _login(client)
    _seed(client, head)
    cheque_id = _cheque_collected(client, head)
    txn_id = _state(client, head)["cheques"][0]["transactionId"]
    assert _book_rows(_state(client, head), txn_id) == []  # nothing posted while the cheque is held

    cleared = client.post(f"{ACTIONS}/settle-cheque", headers=head, json={"chequeId": cheque_id, "status": "CLEARED"})
    assert cleared.status_code == 200, cleared.text
    posted = _book_rows(_state(client, head), txn_id)
    assert posted, "clearance should post the ledger"

    bounced = client.post(f"{ACTIONS}/settle-cheque", headers=head, json={"chequeId": cheque_id, "status": "BOUNCED", "reason": "Funds short"})
    assert bounced.status_code == 200, bounced.text
    after = _book_rows(_state(client, head), txn_id)
    assert len([row for row in after if row.get("reversalOf")]) == len(posted)
    assert _net_by_account(after) == {}
    assert "FINANCE_CHEQUE_BOUNCED" in _audit_actions(cheque_id)

    re_clear = client.post(f"{ACTIONS}/settle-cheque", headers=head, json={"chequeId": cheque_id, "status": "CLEARED"})
    assert re_clear.status_code == 409 and re_clear.json()["detail"]["code"] == "cheque_closed"
    assert len(_book_rows(_state(client, head), txn_id)) == len(after)  # nothing reposted


def test_finance_assistant_cannot_reverse_or_renarrate(client):
    head = _login(client)
    txn_id = _payout(client, head)
    assistant = _login(client, "finance.assistant@qmis.edu", "finance123")
    assert client.post(REVERSE, headers=assistant, json={"transactionId": txn_id, "reason": "no"}).status_code == 403
    assert client.post(NARRATE, headers=assistant, json={"transactionId": txn_id, "narration": "no", "reason": "no"}).status_code == 403
    assert next(t for t in _state(client, head)["transactions"] if t["id"] == txn_id)["status"] == "POSTED"
