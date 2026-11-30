# Testing report

**Updated:** 2026-11-30\
**Context:** IRUL UI on the QMIS API clients; backend `backend/` equals `Heuristic-Labs/QMIS` `main`, running against PostgreSQL `qmis_erp_staging`. Latest change: admission screens, Student Database and the parent and student portals connected to the server (see the daily report). Before that: sign-in Institutional Role Directory listing 120 staff from a local, git-ignored file, academic module check (30 Nov), Finance Batch 4, ledger reversals (contra entries) and narration edits, Finance Batch 3 (cheques, receipt sending, payment links), Batch 2 (approvals) and the Finance first slice (fee collection).

## Frontend

| Check | Result |
|---|---|
| `vite build` | Pass (built in about 66 s) |
| `npm test` (`node --test`) | 390 passed, 0 failed (30 Nov, after the extended class change; 5 new tests in `extraClassRules.test.js`) |
| `eslint` on `src/Pages/Teacher/ExtraClass` and `src/Pages/Coordinator/ExtraClass` (30 Nov) | Clean |
| `vite build` (30 Nov, after the extended class change) | Pass |
| Backend `pytest` on academics suites (30 Nov): `test_academics_collections.py`, `test_timetable_allocation_extended.py`, `test_academic_access_phase2.py`, `test_academic_access_phase3a.py` | 74 passed, 3 failed. Failures are static source-text checks: `test_frontend_timetable_delete_and_server_scope_wired` and `test_orphan_demo_timetable_and_extended_class_pages_reuse_live_components` (Admin timetable pages, not changed this session, failing before), and `test_frontend_extended_class_save_uses_update_api` (expects PATCH and DELETE helpers in the extended class data, which Create and Mark-as-Conducted do not use; Edit and Delete are not built yet) |
| Extended class live run (30 Nov) | Not run in the browser or through the API. The staff accounts available (Principal and Director) require a password change on first sign-in, and the change was not made |
| `vite build` (30 Nov, after connecting the admission screens) | Pass (built in about 70 s) |
| `eslint` on the changed admission, enquiry, portal and Student Database files | No new errors. Remaining errors are in code that was already there (unused imports in `userDatabaseIntegrator.js`, `Date.now` in the local demo clearance tab, an effect and export rule in `ParentChildContext.jsx`, an unused import in `mockAdapter.js`) |
| `eslint` on `SignIn.jsx`, `staffDirectoryLocal.js`, `enterpriseUserDirectory.js` | Clean |
| `eslint` on the changed Finance files | Clean except 2 pre-existing `react-refresh/only-export-components` errors in `DayBookTab.jsx` (exports that were already in the file) |

- New frontend tests (30 Nov): `admissionsApiDates.test.js` (4 tests: a picked date is sent as the same day in India time, ISO and DD-MM-YYYY strings pass through, the created timestamp is kept, student login only from Grade 6) and one added draft test (the student login password is never kept in a draft). No test was deleted.
- Admission screens in the browser against the live API and PostgreSQL (30 Nov, Front Office `prm`, Account Head, then the parent and student test logins; test data labelled "ScreenTest"):
  - Passed: enquiry `AE-0005` saved and kept after reload; Convert opened the prefilled admission form; admission `ADM-0005` saved with a 5000 fee; list, View and Edit loaded from the server; Finance waiver recorded with a reason; Enrol succeeded; the student appears in Student Database with the admission number, "Grade 10" and Active; parent and student logins accepted, forced password change completed, new password works, old one refused; student dashboard shows the real student; parent dashboard shows the real child. PostgreSQL confirms every record (enquiry Success and linked, admission Enrolled, student `ADM-0005`, two users, the waiver, the `ADMISSION_FEE_WAIVED` audit row).
  - An enrolled admission refused an edit with "Enrolled admissions cannot be edited." (server message shown on the form).
  - Found and fixed during the run: birth date saved one day early, Edit form showing 1936/1916, empty Created column, UUID shown as Student ID, "Grade Grade 10", stale draft opening the Edit form, parent seeing no child, student seeing the demo student.
  - Not seen on screen: the refusal message when Enrol is pressed with the fee unpaid (the row correctly stayed unenrolled; message not captured). Not run: Finance collecting a real registration fee (no screen for it yet); delete (the server has no delete route); the parent "Switch Child" card with two children.
  - Still demo data for a new student: Student Database profile figures (fees, attendance, performance) and the student and parent dashboard numbers.
- Batch 4 test changes: one new test in `financialContext.test.js` checks that reversal and narration go through `reverseTransactionApi` and `editNarrationApi`, that the day-book dialog awaits the server, that no success text is shown before it, and that the bank reconciliation text no longer says reversals are unconnected. No test was deleted.

- Batch 3 test changes. The old checks pinned "Payment link unavailable" and "no payment link in Fee Collection". They were rewritten, not deleted, to check server-backed behaviour: "Create payment link", `await generatePaymentLink(`, sending receipts through the server, and no "browser-stored" text in Bank reconciliation. The Batch 2 approvals check was adjusted to the shared server-action helper. The new tests check two things. First, all four actions go through the server, with no mock toasts and no made-up bounce list. Second, a delivery is reported as "sent" only when the provider confirms it.

- Browser spot checks against the live API on `:8000` (first batch of routes per role only):

| Role | Routes loaded | Crashes | Notes |
|---|---|---|---|
| HR | 10 | 0 | Pages load through the new HR layout; reads go to `/api/v1`. The same pages threw "HR API is not ready" before the layout fix. |
| Super Admin | 10 | 0 | Activity monitoring no longer crashes after the data-shape fix. |
| Admin | 7 of 10 (3 skipped by the time limit) | 0 | |
| Account Head | 9 of 10 (1 skipped by the time limit) | 0 | Budget, approvals and similar pages make no module API calls (still local). |

- Librarian (28 Nov): add book, register member, issue (second issue refused by the server's limit), return, then a full reload and database check all passed. Dashboard, Workspace, Issue Book, Members and Book Requests render with no crash and no error banner.
- HR (28 Nov evening): submitted a claim, moved it through two workflow steps, reloaded, and checked `hr_records` in PostgreSQL. Child Concession loaded students from the API. `npm test` 376/376, `vite build` passes. `pytest -k hr`: 73 passed, 10 skipped, 1 failed. The failure (`test_star_of_the_month_browse_button_still_uploads_through_files_api`) is not from this change: the IRUL `SomMatrixPage.jsx` has no Files API upload, in the backup or at `HEAD`. The test was not deleted.
- Finance first slice (28 Nov night, Account Head): collected Rs 100 on an overdue instalment (receipt `REC-0007`), reloaded, and compared every Finance collection in PostgreSQL before and after: only the transaction, receipt, instalment, ledger, day-book, cash-book, audit and number sequence changed. Added a fine rule from Settings (only `PUT /finance/fineRules` was sent, only `fineRules` changed), forced a 403 on the next save (error shown, screen reverted, nothing stored), then removed the test rule. `npm test` 376/376 (one assertion about the removed reset button was rewritten, none deleted), `vite build` passes. Not exercised in the browser: reprint, cheque settlement and the other blocked actions, and the student payment error.
- Finance approvals (28 Nov late night):
  - Account Head approved, rejected and returned labelled test requests (`ZZ-VERIFY-*`) on the page. Each was one `POST /api/v1/finance/actions/decide-approval` with 200.
  - Over-limit approval refused (403, row unchanged). A forced network failure showed an error and no success.
  - Reload kept every decision.
  - Direct API misuse refused: 409 for re-deciding, 400 for no reason, 403 for changing a decision through a save.
  - PostgreSQL has the status, history, Finance audit entries and `audit_logs` rows for all five; the existing approved purchase order is unchanged.
  - Finance Assistant sees "not available for your role". Their direct API refusal is covered by the backend test, not run on staging.
- Finance Batch 3 (28 Nov late night, Account Head):
  - Created payment link `PAY-0002` for ₹1 (`gateway-intent` 200, labelled demo) and sent it by email (`send-payment-link` 200, "demo outbox, nobody received it").
  - Collected two ₹1 cheques (`TXN-0017`, `TXN-0018`). Cleared both (`settle-cheque` 200 each), then bounced `900302` with a reason (200).
  - Sent `REC-0007` by email and WhatsApp (200, demo outbox). An invalid email showed "Not sent: Missing or invalid recipient email".
  - Forced network failures on `gateway-intent` and `settle-cheque` showed an error, no success, and no change.
  - "Confirm bounce" stays disabled with no reason. A held receipt cannot be sent.
  - The reload kept everything. PostgreSQL shows the cheque statuses, the instalment at ₹101 paid (the bounced cheque's ₹1 given back), the receipt statuses and delivery status, the open demo link with its `payment-intent` row, and seven `audit_logs` rows.
  - Finance Assistant opened Bank reconciliation and Fee Collection. Their permission to settle is covered by the backend test.
- Finance Batch 4 (29 Nov, Account Head and Finance Assistant):
  - Reversed the staging test payout `PV-0016` with a reason. A forced network failure showed an error and no success; the real call succeeded and survived a reload. PostgreSQL shows contra rows beside the originals and one `FINANCE_LEDGER_REVERSED` audit row.
  - Narration on the ZZ-VERIFY cheque entry `TXN-0017`: no reason gave an inline error with no request; with a reason the server saved it and PostgreSQL has one `FINANCE_NARRATION_CHANGED` row, with amount and direction unchanged.
  - Finance Assistant: Day Book has 0 Edit narration and 0 Reverse buttons.
  - Not run: the direct API refusal as Finance Assistant (covered by the backend test); the TXN-0018 backfill (not done, needs approval).
- Attendance & Leave was proven end to end: create, approve, read back and PostgreSQL persistence (LR-0002).
- Not yet run: the browser sweep for the other 27 roles, and create / read-back / database checks for the other swapped modules.

## Backend (`backend`)

| Run | Passed | Failed | Errors | Skipped |
|---|---|---|---|---|
| `pytest tests/ -q` (full suite, 30 Nov evening, after connecting the admission screens; backend code unchanged) | 969 | 88 | 6 | 38 |
| `pytest tests/ -q` (full suite, 30 Nov morning, `-p no:cacheprovider`) | 969 | 88 | 6 | 38 |
| Academic suites (30 Nov) | 99 | 0 | 0 | 12 |
| `test_admissions.py` (30 Nov evening) | 18 | 0 | 0 | 0 |
| `pytest tests/ -q` (full suite, after Finance Batch 4) | 968 | 89 | 6 | 38 |
| `test_finance_ledger_actions.py` (Batch 4, 5 tests) | 5 | 0 | 0 | 0 |
| `pytest tests/ -q` (full suite, after Finance Batch 3) | 963 | 89 | 6 | 38 |
| Finance and integration suites (`test_finance_cheques_receipts_links`, `test_finance_actions`, `test_receipt_integrity`, `test_demo_integrations`, `test_integrations_ready`, `test_finance`, `test_e2e_campus_flow`, `test_finance_approvals_governance`, plus the static payment-link test) | 61 | 0 | 0 | 0 |
| `pytest tests/ -q` (full suite, re-run after Finance approvals) | 956 | 90 | 6 | 38 |
| Finance suites (`test_finance_approvals_governance`, `test_finance_actions`, `test_e2e_campus_flow`, `test_phase1_finance_foundation`, `test_finance_assistant_ui_access`) | 24 | 0 | 0 | 0 |
| `pytest tests/ -q` (full suite, earlier today, after the Finance first slice) | 948 | 90 | 6 | 38 |
| Same static and wiring tests with the 79 files temporarily put back to their pre-switch versions | 198 | 88 | 6 | 12 |

- 30 Nov evening: the backend was not changed, and the full-suite counts are identical to the morning run. Two of the 88 failures have "admission" in their name (`test_admission_transport_fields_accept_typed_values`, `test_admission_form_round_trips_the_referral`). They read page source for a `<datalist>` and a `<ReferralInfo` that the IRUL admission form has never had (the committed `AddAdmission.jsx` has no `ReferralInfo` either), so they are not caused by this work.
- Finance Batch 3 added `test_finance_cheques_receipts_links.py` (6 tests, all passing):
  - a bounce after clearance gives the instalment balance back, sets the receipt to Bounced, keeps the reason on the cheque and writes `audit_logs` rows;
  - a bounce needs a reason;
  - a bounce before clearance leaves the instalment unpaid;
  - the same status twice is refused (409);
  - Finance Assistant can settle and a student cannot (403);
  - a held receipt cannot be sent (409), and an issued one is sent with `delivered: false` and an audit row;
  - an open link is sent (and marked demo) and a paid link is refused (409).
- `test_payment_link_is_awaited_before_the_modal_opens`, a static test that failed before, now passes. That is why the full suite has 89 failures instead of 90. There are no new failures.
- Finance approvals added 8 backend tests, all passing:
  - no limit set: refused;
  - over the limit: refused, and history plus audit are written for a decision within the limit;
  - a category limit overrides the general one;
  - reject and return need a reason;
  - nobody decides their own request;
  - a save cannot decide, change or remove approvals;
  - Finance Assistant cannot decide or save;
  - the limits are listed.
- Existing tests: two needed an approval limit configured before approving, and `test_finance_actions.py` now starts each test on a fresh in-memory database, because a decision left by one test was leaking into the next. No test was deleted.
- The remaining 89 failures and 6 errors were there before Batch 3. None of them is in a Finance file changed today. Of the 89 failures, 87 plus the 6 errors are in tests that read `src/` files (`*_static.py`, timetable and class-details wiring, role-portal checks). They fail the same way with the pre-switch files, so today's switch did not add any. They assert how the QMIS pages are written and need to be reconciled with the IRUL UI.
- Other failures: staff roster / reconciliation tests (they need `docs/_import_staff_to_hr_seed.py` and the client Excel files, which are not in this checkout), and a handful of others (central admin accounts, attendance sync, file uploads) that I have not investigated yet.
