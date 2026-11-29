"""Campus-scoped Finance state matching Account Head FinanceContext collections."""

from datetime import datetime, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import AcademicYear, Admission, FinanceRecord, FinancialYear, Section, Student, User
from app.services.audit import write_audit
from app.services.errors import fail

STATE_COLLECTIONS = (
    "students",
    "feeCategories",
    "feeStructures",
    "fineRules",
    "bankAccounts",
    "posTerminals",
    "concessions",
    "installments",
    "annualBudget",
    "chartOfAccounts",
    "journalVouchers",
    "bookFeeBreakup",
    "transactions",
    "receipts",
    "cheques",
    "paymentLinks",
    "auditLog",
    "glEntries",
    "dayBookEntries",
    "cashBookEntries",
    "bankBookEntries",
    "onlineBookEntries",
    "reconciliationItems",
    "activityFees",
    "wallets",
    "walletRecharges",
    "transportFleet",
    "transportMaintenance",
    "transportCompliance",
    "transportSalaries",
    "approvals",
    "sequence",
    "meta",
)

_SNAPSHOT = "snapshot"
_SNAPSHOT_ID = "current"

# Server-only record of every receipt issued by fee collection or a verified online payment.
# The snapshot copy is what the Finance screens show; this ledger is what the enrolment fee gate trusts.
RECEIPT_LEDGER_COLLECTION = "fee-receipt-ledger"
# A client snapshot save may only change reprint bookkeeping on an existing receipt.
_CLIENT_RECEIPT_FIELDS = ("reprintCount", "lastReprintedAt", "lastReprintedBy", "reprintReason")
RECEIPT_SERVER_ONLY_MESSAGE = (
    "Receipts are issued only by fee collection or a verified online payment, not by saving Finance data."
)


def _utcnow() -> str:
    return datetime.now(timezone.utc).isoformat()


def _empty_state() -> dict:
    return {key: ([] if key != "sequence" else {}) for key in STATE_COLLECTIONS if key != "meta"} | {
        "sequence": {"pay": 1, "rec": 1, "txn": 1, "voucher": 1, "link": 1},
        "meta": {"seeded": False},
    }


def _looks_uuid(value: str) -> bool:
    parts = value.split("-")
    return len(parts) == 5 and len(value) >= 32


def _as_non_negative(value, *, field: str) -> float:
    try:
        amount = float(value)
    except (TypeError, ValueError):
        fail(400, "validation_error", f"{field} must be a number.")
    if amount < 0:
        fail(400, "validation_error", f"{field} cannot be negative.")
    return amount


def _validate_fee_categories(rows) -> list:
    if not isinstance(rows, list):
        fail(400, "validation_error", "feeCategories must be a list.")
    seen: set[str] = set()
    cleaned: list = []
    for index, row in enumerate(rows):
        if not isinstance(row, dict):
            fail(400, "validation_error", f"feeCategories[{index}] must be an object.")
        cid = str(row.get("id") or "").strip()
        name = str(row.get("name") or row.get("label") or "").strip()
        if not cid or not name:
            fail(400, "validation_error", f"feeCategories[{index}] requires id and name.")
        if cid in seen:
            fail(400, "validation_error", f"Duplicate fee category id: {cid}")
        seen.add(cid)
        cleaned.append(row)
    return cleaned


def _validate_fee_structures(rows) -> list:
    if not isinstance(rows, list):
        fail(400, "validation_error", "feeStructures must be a list.")
    seen: set[str] = set()
    cleaned: list = []
    for index, row in enumerate(rows):
        if not isinstance(row, dict):
            fail(400, "validation_error", f"feeStructures[{index}] must be an object.")
        sid = str(row.get("id") or "").strip()
        academic_year = str(row.get("academicYear") or row.get("academic_year") or "").strip()
        class_name = str(row.get("className") or row.get("class") or row.get("classId") or "").strip()
        if not sid:
            fail(400, "validation_error", f"feeStructures[{index}] requires id.")
        if not academic_year:
            fail(400, "validation_error", f"feeStructures[{index}] requires academicYear.")
        if not class_name:
            fail(400, "validation_error", f"feeStructures[{index}] requires className or classId.")
        if sid in seen:
            fail(400, "validation_error", f"Duplicate fee structure id: {sid}")
        seen.add(sid)
        if row.get("amount") is not None:
            _as_non_negative(row.get("amount"), field=f"feeStructures[{index}].amount")
        if row.get("totalAmount") is not None:
            _as_non_negative(row.get("totalAmount"), field=f"feeStructures[{index}].totalAmount")
        heads = row.get("heads") or row.get("feeHeads") or []
        if heads and not isinstance(heads, list):
            fail(400, "validation_error", f"feeStructures[{index}].heads must be a list.")
        for h_index, head in enumerate(heads or []):
            if isinstance(head, dict) and head.get("amount") is not None:
                _as_non_negative(head.get("amount"), field=f"feeStructures[{index}].heads[{h_index}].amount")
        cleaned.append(row)
    return cleaned


def _validate_fine_rules(rows) -> list:
    if not isinstance(rows, list):
        fail(400, "validation_error", "fineRules must be a list.")
    seen: set[str] = set()
    for index, row in enumerate(rows):
        if not isinstance(row, dict):
            fail(400, "validation_error", f"fineRules[{index}] must be an object.")
        rid = str(row.get("id") or "").strip()
        if not rid:
            fail(400, "validation_error", f"fineRules[{index}] requires id.")
        if rid in seen:
            fail(400, "validation_error", f"Duplicate fine rule id: {rid}")
        seen.add(rid)
        if row.get("amount") is not None:
            _as_non_negative(row.get("amount"), field=f"fineRules[{index}].amount")
        if row.get("percent") is not None:
            _as_non_negative(row.get("percent"), field=f"fineRules[{index}].percent")
        if row.get("graceDays") is not None:
            days = _as_non_negative(row.get("graceDays"), field=f"fineRules[{index}].graceDays")
            if days != int(days):
                fail(400, "validation_error", f"fineRules[{index}].graceDays must be a whole number.")
    return rows


def _validate_finance_config(data: dict) -> None:
    if "feeCategories" in data:
        data["feeCategories"] = _validate_fee_categories(data["feeCategories"])
    if "feeStructures" in data:
        data["feeStructures"] = _validate_fee_structures(data["feeStructures"])
    if "fineRules" in data:
        data["fineRules"] = _validate_fine_rules(data["fineRules"])


def _current_financial_year(db: Session, campus_id) -> FinancialYear | None:
    return db.scalar(
        select(FinancialYear).where(
            FinancialYear.campus_id == campus_id,
            FinancialYear.is_current.is_(True),
            FinancialYear.is_active.is_(True),
        )
    )


def _attach_financial_year_meta(db: Session, actor: User, data: dict) -> dict:
    meta = dict(data.get("meta") or {})
    year = _current_financial_year(db, actor.campus_id)
    if year is not None:
        meta["financialYearId"] = str(year.id)
        meta["financialYearName"] = year.name
        meta["financialYearStart"] = year.start_date.isoformat()
        meta["financialYearEnd"] = year.end_date.isoformat()
        meta["financialYearStartMonth"] = "April"
    data["meta"] = meta
    return data


def _section_label_for_student(student: Student, sections_by_id: dict) -> str:
    """Section display name from placement; empty when the student is not yet placed."""
    label = (student.section or "").strip()
    if label:
        return label
    if student.section_id:
        row = sections_by_id.get(student.section_id)
        if row is not None:
            return (row.name or "").strip()
    return ""


def _academic_year_label_for_student(student: Student, years_by_id: dict) -> str:
    """Academic-year display label from the student's FK; empty when unset (never fabricate)."""
    if not student.academic_year_id:
        return ""
    year = years_by_id.get(student.academic_year_id)
    if year is None:
        return ""
    return (year.name or "").strip()


def _enrolled_students(db: Session, campus_id) -> list[dict]:
    students = db.scalars(select(Student).where(Student.campus_id == campus_id)).all()
    year_ids = {s.academic_year_id for s in students if s.academic_year_id}
    section_ids = {s.section_id for s in students if s.section_id}
    years_by_id = {
        y.id: y
        for y in db.scalars(select(AcademicYear).where(AcademicYear.id.in_(year_ids))).all()
    } if year_ids else {}
    sections_by_id = {
        s.id: s
        for s in db.scalars(select(Section).where(Section.id.in_(section_ids))).all()
    } if section_ids else {}

    rows: list[dict] = []
    for student in students:
        admission = None
        if student.admission_id:
            admission = db.get(Admission, student.admission_id)
        name = student.full_name
        parts = name.split()
        initials = "".join(part[0] for part in parts[:2]).upper() if parts else "ST"
        rows.append(
            {
                "id": str(student.id),
                "name": name,
                "shortName": parts[0] if parts else name,
                "initials": initials,
                "admissionNo": student.admission_number,
                "rollNo": "",
                "applicationNo": "",
                "registerNo": "",
                "className": student.class_name,
                "section": _section_label_for_student(student, sections_by_id),
                "academicYear": _academic_year_label_for_student(student, years_by_id),
                "dateOfBirth": admission.date_of_birth.isoformat() if admission and admission.date_of_birth else "",
                "bloodGroup": (admission.blood_group if admission else "") or "",
                "fatherName": (admission.father_name if admission else "") or "",
                "motherName": (admission.mother_name if admission else "") or "",
                "phone": (admission.mobile_number if admission else "") or "",
                "email": (admission.email if admission else "") or "",
                "familyId": str(student.parent_user_id or student.id),
                "status": "Active",
            }
        )
    return rows


def _child_student_ids_for_actor(db: Session, actor: User) -> set[str]:
    """Students visible to parent (linked children) or student (own profile)."""
    from sqlalchemy import String, cast, or_

    from app.deps import role_code_for

    code = role_code_for(db, actor)
    key = str(actor.id)
    if code == "parent":
        rows = db.scalars(
            select(Student).where(
                Student.campus_id == actor.campus_id,
                or_(
                    Student.parent_user_id == actor.id,
                    cast(Student.parent_user_id, String) == key,
                ),
            )
        ).all()
        return {str(row.id) for row in rows}
    if code == "student":
        rows = db.scalars(
            select(Student).where(
                Student.campus_id == actor.campus_id,
                or_(
                    Student.student_user_id == actor.id,
                    cast(Student.student_user_id, String) == key,
                ),
            )
        ).all()
        return {str(row.id) for row in rows}
    return set()


def get_my_fees(db: Session, actor: User) -> dict:
    """
    Scoped fee snapshot for parent/student portals.
    Returns only linked students + their installments/receipts (not the full campus ledger).
    """
    from app.deps import role_code_for

    code = role_code_for(db, actor)
    if code not in {"parent", "student"}:
        fail(403, "forbidden", "Parent or student role required.")

    allowed_ids = _child_student_ids_for_actor(db, actor)
    full = get_state(db, actor)
    data = dict(full.get("data") or {})

    students = [
        row
        for row in (data.get("students") or [])
        if str(row.get("id") or "") in allowed_ids
    ]
    # Always include DB-enrolled children even if snapshot omitted them.
    enrolled_by_id = {
        str(row["id"]): row
        for row in _enrolled_students(db, actor.campus_id)
        if str(row["id"]) in allowed_ids
    }
    for row in students:
        enrolled_by_id[str(row["id"])] = {**enrolled_by_id.get(str(row["id"]), {}), **row}
    students = list(enrolled_by_id.values())
    student_ids = {str(row.get("id")) for row in students}

    installments = [
        row
        for row in (data.get("installments") or [])
        if str(row.get("studentId") or "") in student_ids
    ]
    receipts = [
        row
        for row in (data.get("receipts") or [])
        if str(row.get("studentId") or "") in student_ids
    ]
    payment_links = [
        row
        for row in (data.get("paymentLinks") or [])
        if str(row.get("studentId") or "") in student_ids
    ]

    scoped = _empty_state()
    scoped["students"] = students
    scoped["installments"] = installments
    scoped["receipts"] = receipts
    scoped["paymentLinks"] = payment_links
    scoped["feeCategories"] = data.get("feeCategories") or []
    scoped["feeStructures"] = data.get("feeStructures") or []
    scoped["fineRules"] = data.get("fineRules") or []
    scoped["meta"] = {
        **(data.get("meta") or {}),
        "seeded": True,
        "scopedFor": code,
        "scopedStudentCount": len(students),
    }
    scoped = _attach_financial_year_meta(db, actor, scoped)
    return {
        "data": scoped,
        "savedAt": full.get("savedAt"),
        "seeded": True,
    }


def get_state(db: Session, actor: User) -> dict:
    row = db.scalar(
        select(FinanceRecord).where(
            FinanceRecord.campus_id == actor.campus_id,
            FinanceRecord.collection == _SNAPSHOT,
            FinanceRecord.public_id == _SNAPSHOT_ID,
        )
    )
    if row is None:
        data = _empty_state()
        enrolled = _enrolled_students(db, actor.campus_id)
        if enrolled:
            data["students"] = enrolled
        data = _attach_financial_year_meta(db, actor, data)
        return {"data": data, "savedAt": None, "seeded": False}

    raw = dict(row.body or {})
    saved_at = raw.pop("_savedAt", None)
    data = raw
    enrolled = _enrolled_students(db, actor.campus_id)
    if enrolled:
        existing = [s for s in (data.get("students") or []) if not _looks_uuid(str(s.get("id", "")))]
        data["students"] = existing + enrolled
    data = _attach_financial_year_meta(db, actor, data)
    meta = data.get("meta") or {}
    return {
        "data": data,
        "savedAt": saved_at,
        "seeded": bool(meta.get("seeded")),
    }


def _snapshot_row(db: Session, campus_id) -> FinanceRecord | None:
    return db.scalar(
        select(FinanceRecord).where(
            FinanceRecord.campus_id == campus_id,
            FinanceRecord.collection == _SNAPSHOT,
            FinanceRecord.public_id == _SNAPSHOT_ID,
        )
    )


def _merge_client_receipts(stored, incoming) -> list:
    """Keep every stored receipt; a client may only update reprint fields and never add receipts."""
    stored = [row for row in (stored or []) if row is not None] if isinstance(stored, list) else []
    if incoming is None:
        incoming = []
    if not isinstance(incoming, list):
        fail(400, "validation_error", "receipts must be a list.")
    stored_ids = {str(row.get("id")) for row in stored if isinstance(row, dict) and row.get("id")}
    patches: dict[str, dict] = {}
    for index, row in enumerate(incoming):
        if not isinstance(row, dict):
            fail(400, "validation_error", f"receipts[{index}] must be an object.")
        receipt_id = str(row.get("id") or "").strip()
        if not receipt_id or receipt_id not in stored_ids:
            fail(403, "receipt_server_only", RECEIPT_SERVER_ONLY_MESSAGE)
        patches[receipt_id] = row
    merged = []
    for row in stored:
        patch = patches.get(str(row.get("id"))) if isinstance(row, dict) else None
        if patch:
            row = {**row, **{key: patch[key] for key in _CLIENT_RECEIPT_FIELDS if key in patch}}
        merged.append(row)
    return merged


APPROVAL_SERVER_ONLY_MESSAGE = (
    "Finance approval decisions are recorded only by the decide-approval action. "
    "A save may add new pending requests but cannot change or remove decisions."
)
_APPROVAL_DECISION_FIELDS = ("status", "decidedAt", "decidedBy", "decidedByRole", "remarks", "history")


def _decision_value(field: str, value):
    if field == "status":
        return str(value or "Pending").strip().lower()
    return None if value in (None, "", [], {}) else value


def _merge_client_approvals(stored, incoming) -> list:
    """Keep every stored approval as recorded; a client may only add new Pending requests."""
    stored = [row for row in (stored or []) if isinstance(row, dict)] if isinstance(stored, list) else []
    if incoming is None:
        incoming = []
    if not isinstance(incoming, list):
        fail(400, "validation_error", "approvals must be a list.")
    by_id = {str(row.get("id")): row for row in stored if row.get("id")}
    merged = list(stored)
    for index, row in enumerate(incoming):
        if not isinstance(row, dict):
            fail(400, "validation_error", f"approvals[{index}] must be an object.")
        approval_id = str(row.get("id") or "").strip()
        if not approval_id:
            fail(400, "validation_error", f"approvals[{index}].id is required.")
        existing = by_id.get(approval_id)
        if existing is not None:
            for field in _APPROVAL_DECISION_FIELDS:
                if field in row and _decision_value(field, row.get(field)) != _decision_value(field, existing.get(field)):
                    fail(403, "approval_server_only", APPROVAL_SERVER_ONLY_MESSAGE)
            continue
        if _decision_value("status", row.get("status")) != "pending" or any(
            _decision_value(field, row.get(field)) is not None for field in _APPROVAL_DECISION_FIELDS if field != "status"
        ):
            fail(403, "approval_server_only", APPROVAL_SERVER_ONLY_MESSAGE)
        added = {**row, "status": "Pending"}
        by_id[approval_id] = added
        merged.append(added)
    return merged


def save_state(db: Session, actor: User, payload: dict, *, server_authored: bool = False) -> dict:
    """Save the campus Finance snapshot.

    ``server_authored`` is set only by the Finance action services; a client save (PUT /state or a
    collection replace) cannot add, change or remove receipts.
    """
    data = payload.get("data")
    if not isinstance(data, dict):
        fail(400, "validation_error", "Finance state data object is required.")

    row = _snapshot_row(db, actor.campus_id)
    cleaned = _empty_state()
    for key in STATE_COLLECTIONS:
        if key in data:
            cleaned[key] = data[key]
    if not server_authored:
        stored_receipts = (row.body or {}).get("receipts") if row is not None else []
        cleaned["receipts"] = _merge_client_receipts(stored_receipts, data.get("receipts"))
        stored_approvals = (row.body or {}).get("approvals") if row is not None else []
        cleaned["approvals"] = _merge_client_approvals(stored_approvals, data.get("approvals"))
    cleaned["meta"] = {**(cleaned.get("meta") or {}), **(data.get("meta") or {}), "seeded": True}
    _validate_finance_config(cleaned)
    cleaned = _attach_financial_year_meta(db, actor, cleaned)
    cleaned["_savedAt"] = _utcnow()

    if row is None:
        row = FinanceRecord(
            campus_id=actor.campus_id,
            collection=_SNAPSHOT,
            public_id=_SNAPSHOT_ID,
            body=cleaned,
        )
        db.add(row)
    else:
        row.body = cleaned

    write_audit(
        db,
        action="FINANCE_STATE_SAVED",
        entity_type="finance_snapshot",
        entity_id=_SNAPSHOT_ID,
        actor_id=actor.id,
        campus_id=actor.campus_id,
    )
    db.commit()
    db.refresh(row)
    return {
        "data": {k: v for k, v in cleaned.items() if k != "_savedAt"},
        "savedAt": cleaned["_savedAt"],
        "seeded": True,
    }


def list_collection(db: Session, actor: User, collection: str) -> list:
    if collection not in STATE_COLLECTIONS or collection in {"sequence", "meta"}:
        fail(404, "not_found", "Unknown finance collection.")
    state = get_state(db, actor)
    value = state["data"].get(collection) or []
    return value if isinstance(value, list) else []


def replace_collection(db: Session, actor: User, collection: str, items: list) -> list:
    if collection not in STATE_COLLECTIONS or collection in {"sequence", "meta"}:
        fail(404, "not_found", "Unknown finance collection.")
    if not isinstance(items, list):
        fail(400, "validation_error", "Expected a list of records.")
    state = get_state(db, actor)
    data = dict(state["data"])
    data[collection] = items
    data["meta"] = {**(data.get("meta") or {}), "seeded": True}
    save_state(db, actor, {"data": data})
    return items


def reset_state(db: Session, actor: User) -> dict:
    row = _snapshot_row(db, actor.campus_id)
    if row is not None and (row.body or {}).get("receipts"):
        fail(409, "receipts_present", "Finance data that holds issued receipts cannot be reset.")
    if row is not None and any(
        isinstance(a, dict) and str(a.get("status") or "Pending").strip().lower() != "pending"
        for a in ((row.body or {}).get("approvals") or [])
    ):
        fail(409, "approvals_present", "Finance data that holds approval decisions cannot be reset.")
    db.execute(
        delete(FinanceRecord).where(
            FinanceRecord.campus_id == actor.campus_id,
            FinanceRecord.collection == _SNAPSHOT,
        )
    )
    write_audit(
        db,
        action="FINANCE_STATE_RESET",
        entity_type="finance_snapshot",
        entity_id=_SNAPSHOT_ID,
        actor_id=actor.id,
        campus_id=actor.campus_id,
    )
    db.commit()
    return get_state(db, actor)
