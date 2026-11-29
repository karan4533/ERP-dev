import { useEffect, useMemo, useState } from 'react'
import { Check, Download, History, RefreshCw, Undo2, X } from 'lucide-react'
import FinancialActionFlow from '../../../Common/Finance/FinancialActionFlow'
import {
    ConfirmAction,
    DataTable,
    DataToolbar,
    IntegrationNotice,
    PageHeader,
    Pagination,
    StatusBadge,
} from '../../../Common/ui'
import { paginateRows } from '../../../Common/ui/dataTableState'
import { useAuth } from '../../../context/AuthContext'
import { getApprovalLimitsApi } from '../../../services/financeApi'
import { useFinance } from '../financeDomain/FinanceContext'
import { canApproveFinance } from '../financeDomain/financeRoleAccess'
import { APPROVALS_TABS } from './approvalsData'

const TAB_STATUS = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', returned: 'Returned' }

const DECISIONS = {
    approved: { verb: 'Approve', done: 'approved', tone: 'primary', confirm: 'Approve request', needsRemarks: false },
    rejected: { verb: 'Reject', done: 'rejected', tone: 'danger', confirm: 'Confirm rejection', needsRemarks: true },
    returned: { verb: 'Return', done: 'returned to the requester', tone: 'primary', confirm: 'Return request', needsRemarks: true },
}

const DECISION_COPY = {
    approved: 'The server checks your approval limit. Once approved, the amount is posted as an outgoing expense in the ledger; payment stays a separate step.',
    rejected: 'The request is closed with your reason. Nothing is posted.',
    returned: 'The request goes back to the requester with your reason, to correct and raise again. Nothing is posted.',
}

const CATEGORY_LABELS = {
    general: 'All requests',
    purchase: 'Purchase orders',
    material_request: 'Material requests',
    expense: 'Expense claims',
    salary_advance: 'Salary advances',
}

const formatInr = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

const formatWhen = (value) => {
    if (!value) return ''
    const date = new Date(value)
    return Number.isNaN(date.getTime())
        ? String(value)
        : date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** The request's recorded trail: when it was raised, then every server-recorded decision. */
const timelineFor = (row) => {
    const entries = [{ key: 'raised', label: 'Raised', by: row.raisedBy, at: row.createdAt || row.raisedOn }]
    const history = Array.isArray(row.history) ? row.history : []
    history.forEach((item, index) => entries.push({
        key: `history-${index}`,
        label: item.status || item.action,
        by: item.by,
        role: item.role,
        at: item.at,
        remarks: item.remarks,
        limit: item.limit,
    }))
    if (!history.length && row.status !== 'Pending' && row.decidedBy) {
        entries.push({ key: 'decided', label: row.status, by: row.decidedBy, role: row.decidedByRole, at: row.decidedAt, remarks: row.remarks })
    }
    return entries
}

const Approvals = () => {
    const { role } = useAuth()
    const { approvals, decideApproval, financeStatus, financeError, reloadFinance } = useFinance()
    const [limits, setLimits] = useState({ status: 'loading', rows: [], error: '' })
    const [activeTab, setActiveTab] = useState('pending')
    const [department, setDepartment] = useState('All Departments')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(10)
    const [decision, setDecision] = useState(null)
    const [remarks, setRemarks] = useState('')
    const [busy, setBusy] = useState(false)
    const [decisionError, setDecisionError] = useState('')
    const [feedback, setFeedback] = useState('')
    const [historyId, setHistoryId] = useState(null)
    const canDecide = canApproveFinance(role)

    useEffect(() => {
        if (!canDecide) return undefined
        let cancelled = false
        getApprovalLimitsApi()
            .then((rows) => {
                if (!cancelled) setLimits({ status: 'ready', rows: Array.isArray(rows) ? rows : [], error: '' })
            })
            .catch((error) => {
                if (!cancelled) setLimits({ status: 'error', rows: [], error: error?.message || 'Approval limits could not be loaded.' })
            })
        return () => { cancelled = true }
    }, [canDecide])

    const rows = useMemo(() => (
        [...approvals].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    ), [approvals])
    const departments = useMemo(() => (
        ['All Departments', ...new Set(rows.map((row) => row.department).filter(Boolean))]
    ), [rows])
    const myLimits = limits.rows.filter((row) => row.roleCode === role)

    const selectedStatus = TAB_STATUS[activeTab] || ''
    const filteredRows = useMemo(() => rows.filter((row) => {
        if (selectedStatus && row.status !== selectedStatus) return false
        if (department !== 'All Departments' && row.department !== department) return false
        const query = search.trim().toLowerCase()
        if (!query) return true
        return [row.id, row.raisedBy, row.type, row.amount, row.department, row.status]
            .join(' ')
            .toLowerCase()
            .includes(query)
    }), [department, rows, search, selectedStatus])
    const pagination = paginateRows(filteredRows, { page, pageSize })
    const pendingCount = rows.filter((row) => row.status === 'Pending').length
    const historyRow = historyId ? rows.find((row) => row.id === historyId) : null

    const closeDecision = () => {
        if (busy) return
        setDecision(null)
        setRemarks('')
        setDecisionError('')
    }

    const openDecision = (row, kind) => {
        setDecision({ row, kind })
        setRemarks('')
        setDecisionError('')
        setFeedback('')
    }

    const confirmDecision = async () => {
        if (!decision || busy) return
        setBusy(true)
        setDecisionError('')
        const result = await decideApproval({ approvalId: decision.row.id, decision: decision.kind, remarks })
        setBusy(false)
        if (!result.success) {
            // The dialog stays open with the server's reason; nothing on the page has changed.
            setDecisionError(result.message)
            return
        }
        const status = result.approval?.status || TAB_STATUS[decision.kind]
        setFeedback(`${decision.row.id} is now ${status}. The Finance server recorded the decision and its history.`)
        setDecision(null)
        setRemarks('')
    }

    const columns = [
        { key: 'id', label: 'Request', required: true, render: (row) => <span className='font-semibold text-[var(--erp-ink)]'>{row.id}</span> },
        { key: 'raisedBy', label: 'Raised by' },
        { key: 'department', label: 'Department', render: (row) => row.department || 'Not recorded' },
        { key: 'type', label: 'Type' },
        { key: 'amount', label: 'Amount', render: (row) => <span className='font-semibold text-[var(--erp-ink)]'>{row.amount}</span> },
        { key: 'raisedOn', label: 'Submitted / decided', render: (row) => formatWhen(row.status === 'Pending' ? row.createdAt || row.raisedOn : row.decidedAt) || 'Not recorded' },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
        {
            key: 'decision',
            label: 'Decision details',
            render: (row) => (row.status === 'Pending'
                ? 'Awaiting review'
                : `${row.decidedBy || 'Not recorded'}${row.remarks ? ` · ${row.remarks}` : ''}`),
        },
    ]

    const ruleColumns = [
        { key: 'roleLabel', label: 'Approver role', required: true, render: (row) => row.roleLabel || row.roleCode },
        { key: 'category', label: 'Applies to', render: (row) => CATEGORY_LABELS[row.category] || row.category },
        { key: 'limitInr', label: 'Can approve up to', render: (row) => <span className='font-semibold text-[var(--erp-ink)]'>{formatInr(row.limitInr)}</span> },
        { key: 'updatedAt', label: 'Last changed', render: (row) => formatWhen(row.updatedAt) || 'Not recorded' },
    ]

    const notice = financeStatus === 'loading'
        ? { state: 'syncing', title: 'Loading approval requests from the Finance server…', description: 'Decisions are available once the server records have loaded.' }
        : financeStatus === 'error'
            ? { state: 'failed', title: 'Approval requests could not be loaded', description: `${financeError || 'The Finance server did not respond.'} No decision can be made until the records load.` }
            : { state: 'connected', title: 'Approvals recorded on the Finance server', description: 'Each decision is checked against your role and approval limit by the server, and kept with its history and audit entry. Decided requests cannot be changed.' }

    const decisionMeta = decision ? DECISIONS[decision.kind] : null

    if (!canDecide) {
        return (
            <section className='space-y-5'>
                <PageHeader title='Finance approvals' description='Claims and expenses are approved by the Finance Head.' />
                <IntegrationNotice
                    state='disconnected'
                    title='Finance approvals are not available for your role'
                    description='Only the Finance Head can review and decide approval requests. The Finance server refuses decisions from other roles.'
                />
            </section>
        )
    }

    return (
        <section className='space-y-5'>
            <PageHeader
                title='Finance approvals'
                description='Review claims and expenses before posting or settlement. Approving posts the amount as a ledger expense; payment remains a separate step.'
                context={financeStatus === 'ready' ? `${pendingCount} requests await an Account Head decision` : undefined}
                actions={(
                    <button type='button' disabled title='Export requires the connected finance reporting API.' className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] bg-white px-4 text-sm font-semibold text-[var(--erp-muted)] opacity-60'>
                        <Download aria-hidden='true' size={16} /> Export unavailable
                    </button>
                )}
            />

            <IntegrationNotice
                state={notice.state}
                title={notice.title}
                description={notice.description}
                action={financeStatus === 'error' ? (
                    <button type='button' onClick={() => { reloadFinance().catch(() => {}) }} className='inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--erp-line-strong)] bg-white px-3 text-sm font-semibold text-[var(--erp-ink)]'>
                        <RefreshCw aria-hidden='true' size={15} /> Try again
                    </button>
                ) : null}
            />

            <FinancialActionFlow current='Approve' completed={['Calculate', 'Review']} title='Expense and claim lifecycle' />

            {feedback ? <p role='status' className='rounded-lg border border-[#B7E1C1] bg-[#EFFAF2] px-4 py-3 text-sm font-medium text-[#176B35]'>{feedback}</p> : null}

            <div className='flex gap-2 overflow-x-auto border-b border-[var(--erp-line)]' role='tablist' aria-label='Finance approval views'>
                {APPROVALS_TABS.map((tab) => (
                    <button key={tab.id} type='button' role='tab' aria-selected={activeTab === tab.id} onClick={() => { setActiveTab(tab.id); setPage(1) }} className={`min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${activeTab === tab.id ? 'border-[var(--erp-indigo)] text-[var(--erp-indigo)]' : 'border-transparent text-[var(--erp-slate)]'}`}>
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className='overflow-hidden rounded-[var(--erp-radius-surface)] border border-[var(--erp-line)] bg-white'>
                {activeTab === 'approval-rules' ? (
                    <>
                        <p className='border-b border-[var(--erp-line)] px-4 py-3 text-sm text-[var(--erp-slate)]'>
                            {limits.status === 'loading' ? 'Loading approval limits from the Finance server…' : null}
                            {limits.status === 'error' ? <span role='alert' className='text-[var(--erp-red)]'>{limits.error}</span> : null}
                            {limits.status === 'ready' ? (
                                <>
                                    The server refuses an approval above the approver's limit, and refuses every approval from a role with no limit set. Rejecting or returning a request is not limited.
                                    {' '}
                                    <span className='font-semibold text-[var(--erp-ink)]'>
                                        {myLimits.length
                                            ? `Your limit: ${myLimits.map((row) => `${formatInr(row.limitInr)} (${(CATEGORY_LABELS[row.category] || row.category).toLowerCase()})`).join(', ')}.`
                                            : 'No approval limit is set for your role, so you cannot approve requests yet.'}
                                    </span>
                                </>
                            ) : null}
                        </p>
                        <DataTable
                            caption='Finance approval limits'
                            rows={limits.rows}
                            columns={ruleColumns}
                            rowKey={(row) => `${row.roleCode}-${row.category}`}
                            emptyTitle={limits.status === 'loading' ? 'Loading approval limits…' : 'No approval limits configured'}
                            emptyDescription='Until a limit is set for a role, that role cannot approve Finance requests.'
                        />
                    </>
                ) : (
                    <>
                        <DataToolbar
                            query={search}
                            onQueryChange={(value) => { setSearch(value); setPage(1) }}
                            searchLabel='Search finance approval requests'
                            searchPlaceholder='Request, person, type or amount…'
                            resultCount={filteredRows.length}
                            onReset={() => { setSearch(''); setDepartment('All Departments'); setPage(1) }}
                            filters={(
                                <label className='grid gap-1 text-xs font-medium text-[var(--erp-slate)]'>Department
                                    <select value={department} onChange={(event) => { setDepartment(event.target.value); setPage(1) }} className='min-h-10 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm'>
                                        {departments.map((item) => <option key={item}>{item}</option>)}
                                    </select>
                                </label>
                            )}
                        />
                        <DataTable
                            caption={`${selectedStatus} finance requests`}
                            rows={financeStatus === 'ready' ? pagination.rows : []}
                            columns={columns}
                            rowKey='id'
                            emptyTitle={financeStatus === 'loading'
                                ? 'Loading approval requests…'
                                : financeStatus === 'error'
                                    ? 'Approval requests are unavailable'
                                    : `No ${selectedStatus.toLowerCase()} finance requests`}
                            emptyDescription={financeStatus === 'ready'
                                ? 'Change the search or department filter to see other records.'
                                : 'The Finance server records have not loaded.'}
                            renderActions={(row) => (
                                <>
                                    <button type='button' onClick={() => setHistoryId(row.id)} className='inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--erp-line-strong)] px-3 text-sm font-semibold text-[var(--erp-ink)]'><History aria-hidden='true' size={15} /> History</button>
                                    {row.status === 'Pending' ? (
                                        <>
                                            <button type='button' onClick={() => openDecision(row, 'returned')} className='inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--erp-amber)] px-3 text-sm font-semibold text-[var(--erp-amber)]'><Undo2 aria-hidden='true' size={15} /> Return</button>
                                            <button type='button' onClick={() => openDecision(row, 'rejected')} className='inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--erp-red)] px-3 text-sm font-semibold text-[var(--erp-red)]'><X aria-hidden='true' size={15} /> Reject</button>
                                            <button type='button' onClick={() => openDecision(row, 'approved')} className='inline-flex min-h-9 items-center gap-1.5 rounded-md bg-[var(--erp-green)] px-3 text-sm font-semibold text-white'><Check aria-hidden='true' size={15} /> Approve</button>
                                        </>
                                    ) : null}
                                </>
                            )}
                        />
                        <Pagination {...pagination} onPageChange={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1) }} pageSizeOptions={[10, 25, 50]} />
                    </>
                )}
            </div>

            {historyRow && activeTab !== 'approval-rules' ? (
                <section aria-label={`History of ${historyRow.id}`} className='rounded-[var(--erp-radius-surface)] border border-[var(--erp-line)] bg-white p-4'>
                    <div className='flex items-start justify-between gap-3'>
                        <div>
                            <h2 className='text-base font-semibold text-[var(--erp-ink)]'>History of {historyRow.id}</h2>
                            <p className='text-sm text-[var(--erp-slate)]'>{historyRow.type} · {historyRow.amount} · <StatusBadge status={historyRow.status} /></p>
                        </div>
                        <button type='button' onClick={() => setHistoryId(null)} className='inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--erp-line-strong)] px-3 text-sm font-semibold text-[var(--erp-ink)]'><X aria-hidden='true' size={15} /> Close</button>
                    </div>
                    <ol className='mt-3 space-y-2'>
                        {timelineFor(historyRow).map((entry) => (
                            <li key={entry.key} className='rounded-lg bg-[var(--erp-canvas)] px-3 py-2 text-sm'>
                                <p className='font-semibold text-[var(--erp-ink)]'>{entry.label}{entry.at ? <span className='font-normal text-[var(--erp-muted)]'> · {formatWhen(entry.at)}</span> : null}</p>
                                <p className='text-[var(--erp-slate)]'>
                                    {entry.by || 'Not recorded'}{entry.role ? ` (${entry.role})` : ''}
                                    {entry.limit !== undefined && entry.limit !== null ? ` · limit ${formatInr(entry.limit)}` : ''}
                                </p>
                                {entry.remarks ? <p className='text-[var(--erp-slate)]'>“{entry.remarks}”</p> : null}
                            </li>
                        ))}
                    </ol>
                </section>
            ) : null}

            <ConfirmAction
                open={Boolean(decision)}
                onClose={closeDecision}
                onConfirm={confirmDecision}
                busy={busy}
                title={decision ? `${decisionMeta.verb} ${decision.row.id}?` : ''}
                description={decision ? DECISION_COPY[decision.kind] : ''}
                confirmLabel={decisionMeta?.confirm}
                tone={decisionMeta?.tone}
                confirmDisabled={Boolean(decisionMeta?.needsRemarks && !remarks.trim())}
            >
                {decision ? (
                    <div className='space-y-3'>
                        {decisionError ? (
                            <p role='alert' className='rounded-lg border border-[#F5C2C0] bg-[#FDECEC] px-3 py-2 text-sm font-medium text-[var(--erp-red)]'>
                                Not {decisionMeta.done}: {decisionError}
                            </p>
                        ) : null}
                        <dl className='grid grid-cols-2 gap-2 rounded-lg bg-[var(--erp-canvas)] p-3 text-xs'>
                            <div><dt className='text-[var(--erp-muted)]'>Raised by</dt><dd className='font-semibold text-[var(--erp-ink)]'>{decision.row.raisedBy}</dd></div>
                            <div><dt className='text-[var(--erp-muted)]'>Amount</dt><dd className='font-semibold text-[var(--erp-ink)]'>{decision.row.amount}</dd></div>
                            <div><dt className='text-[var(--erp-muted)]'>Type</dt><dd className='font-semibold text-[var(--erp-ink)]'>{decision.row.type}</dd></div>
                            <div><dt className='text-[var(--erp-muted)]'>Department</dt><dd className='font-semibold text-[var(--erp-ink)]'>{decision.row.department || 'Not recorded'}</dd></div>
                        </dl>
                        <label htmlFor='finance-decision-remarks' className='block font-semibold text-[var(--erp-ink)]'>
                            {decisionMeta.needsRemarks ? `Reason (required, shared with the requester)` : 'Approval remarks (optional)'}
                        </label>
                        <textarea id='finance-decision-remarks' rows={3} value={remarks} disabled={busy} onChange={(event) => setRemarks(event.target.value)} placeholder={decisionMeta.needsRemarks ? 'Explain what must be corrected…' : 'Add an optional approval note…'} className='w-full rounded-lg border border-[var(--erp-line-strong)] px-3 py-2 text-sm' />
                    </div>
                ) : null}
            </ConfirmAction>
        </section>
    )
}

export default Approvals
