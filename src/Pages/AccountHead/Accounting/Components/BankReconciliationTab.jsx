import { useMemo, useState } from 'react'
import { Check, Undo2 } from 'lucide-react'
import { toast } from 'react-toastify'
import { ConfirmAction, DataTable, DataToolbar, StatusBadge } from '../../../../Common/ui'
import { useFinance } from '../../financeDomain/FinanceContext'
import { CHEQUE_STATUSES } from '../../financeDomain/financeConstants'
import { formatCurrency } from '../../financeDomain/financeHelpers'
import { BANK_RECONCILIATION_BANKS } from '../accountingData'
import { SummaryCards } from './AccountingShared'
import ReconciliationDrawer from './ReconciliationDrawer'

const STATUS_FILTERS = ['All Status', 'Matched', 'Unmatched', 'Pending Reconciliation']

const BankReconciliationTab = ({
    entries,
    summary,
    selectedId,
    onReview,
    drawerOpen,
    onCloseDrawer,
    onReconcile,
    selectedSuggestionId,
    onSelectSuggestion,
}) => {
    const [query, setQuery] = useState('')
    const [dateFilter, setDateFilter] = useState('')
    const [bankFilter, setBankFilter] = useState(BANK_RECONCILIATION_BANKS[0])
    const [statusFilter, setStatusFilter] = useState(STATUS_FILTERS[0])
    const [chequeDecision, setChequeDecision] = useState(null)
    const [chequeReason, setChequeReason] = useState('')
    const [chequeError, setChequeError] = useState('')
    const [settling, setSettling] = useState(false)
    const { cheques, settleCheque, getStudentById } = useFinance()

    const selectedEntry = useMemo(() => entries.find((row) => row.id === selectedId) ?? null, [entries, selectedId])
    const filteredEntries = useMemo(() => entries.filter((row) => {
        if (bankFilter !== 'All Banks' && row.bank !== bankFilter) return false
        if (statusFilter !== 'All Status' && row.status !== statusFilter) return false
        if (dateFilter && row.dateIso !== dateFilter) return false
        const normalizedQuery = query.trim().toLowerCase()
        if (!normalizedQuery) return true
        return [row.id, row.date, row.voucher, row.bank, row.erpAmount, row.bankAmount, row.status]
            .join(' ')
            .toLowerCase()
            .includes(normalizedQuery)
    }), [bankFilter, dateFilter, entries, query, statusFilter])

    const reconciliationColumns = [
        { key: 'date', label: 'Date', required: true },
        { key: 'voucher', label: 'Voucher', render: (row) => <span className='font-mono text-xs font-semibold text-[var(--erp-indigo)]'>{row.voucher}</span> },
        { key: 'erpAmount', label: 'ERP amount' },
        { key: 'bankAmount', label: 'Bank amount' },
        { key: 'difference', label: 'Difference', render: (row) => <span className={row.difference === '₹0' ? '' : 'font-semibold text-[var(--erp-red)]'}>{row.difference}</span> },
        { key: 'bank', label: 'Bank account' },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    ]

    const chequeColumns = [
        { key: 'chequeNo', label: 'Cheque', required: true, render: (row) => <span className='font-mono text-xs font-semibold text-[var(--erp-ink)]'>{row.chequeNo}</span> },
        { key: 'studentId', label: 'Student', render: (row) => getStudentById(row.studentId)?.name || '—' },
        { key: 'bank', label: 'Bank' },
        { key: 'chequeDate', label: 'Cheque date' },
        { key: 'amount', label: 'Amount', render: (row) => <span className='font-semibold text-[var(--erp-ink)]'>{formatCurrency(row.amount)}</span> },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    ]

    const isBounce = chequeDecision?.status === CHEQUE_STATUSES.BOUNCED
    const bounceAfterClear = isBounce && chequeDecision?.cheque?.status === CHEQUE_STATUSES.CLEARED

    const openChequeDecision = (cheque, status) => {
        setChequeReason('')
        setChequeError('')
        setChequeDecision({ cheque, status })
    }

    const closeChequeDecision = () => {
        if (settling) return
        setChequeDecision(null)
    }

    const confirmChequeDecision = async () => {
        if (!chequeDecision || settling) return
        if (isBounce && !chequeReason.trim()) {
            setChequeError('Enter the bank\'s reason for the bounce.')
            return
        }
        setSettling(true)
        setChequeError('')
        const { cheque, status } = chequeDecision
        const result = await settleCheque({
            chequeId: cheque.id,
            status,
            reason: isBounce ? chequeReason : 'Marked cleared in reconciliation review',
        })
        setSettling(false)
        if (!result.success) {
            setChequeError(result.message)
            return
        }
        setChequeDecision(null)
        toast.success(status === CHEQUE_STATUSES.CLEARED
            ? `Cheque ${cheque.chequeNo} cleared; the instalment payment is applied.`
            : `Cheque ${cheque.chequeNo} marked bounced; the receipt is now Bounced${cheque.status === CHEQUE_STATUSES.CLEARED ? ' and the instalment balance is due again' : ''}.`)
    }

    const resetFilters = () => {
        setQuery('')
        setDateFilter('')
        setBankFilter(BANK_RECONCILIATION_BANKS[0])
        setStatusFilter(STATUS_FILTERS[0])
    }

    return (
        <div className='space-y-5'>
            <SummaryCards cards={summary} />

            <section className='overflow-hidden rounded-[var(--erp-radius-surface)] border border-[var(--erp-line)] bg-white' aria-labelledby='reconciliation-register-title'>
                <div className='px-4 pt-4 sm:px-5'><h3 id='reconciliation-register-title' className='text-base font-semibold text-[var(--erp-ink)]'>Reconciliation register</h3></div>
                <DataToolbar
                    query={query}
                    onQueryChange={setQuery}
                    searchLabel='Search reconciliation entries'
                    searchPlaceholder='Voucher, bank, amount or status…'
                    resultCount={filteredEntries.length}
                    onReset={resetFilters}
                    filters={(
                        <>
                            <label className='grid gap-1 text-xs font-semibold text-[var(--erp-slate)]'>Statement date
                                <input type='date' value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} className='min-h-10 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm' />
                            </label>
                            <label className='grid gap-1 text-xs font-semibold text-[var(--erp-slate)]'>Bank account
                                <select value={bankFilter} onChange={(event) => setBankFilter(event.target.value)} className='min-h-10 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm'>
                                    {BANK_RECONCILIATION_BANKS.map((bank) => <option key={bank} value={bank}>{bank}</option>)}
                                </select>
                            </label>
                            <label className='grid gap-1 text-xs font-semibold text-[var(--erp-slate)]'>Match status
                                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className='min-h-10 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm'>
                                    {STATUS_FILTERS.map((status) => <option key={status} value={status}>{status}</option>)}
                                </select>
                            </label>
                        </>
                    )}
                />
                <DataTable
                    caption='Bank reconciliation entries'
                    rows={filteredEntries}
                    columns={reconciliationColumns}
                    rowKey='id'
                    emptyTitle='No reconciliation entries found'
                    emptyDescription='Reset the filters or wait for an authorised statement import.'
                    renderActions={(row) => (
                        <button type='button' onClick={() => onReview(row.id)} className='min-h-9 rounded-md border border-[var(--erp-indigo)] px-3 text-sm font-semibold text-[var(--erp-indigo)]'>
                            {row.status === 'Matched' ? 'View match' : 'Review match'}
                        </button>
                    )}
                />
            </section>

            <section className='overflow-hidden rounded-[var(--erp-radius-surface)] border border-[var(--erp-line)] bg-white' aria-labelledby='cheque-register-title'>
                <div className='px-4 py-4 sm:px-5'>
                    <h3 id='cheque-register-title' className='text-base font-semibold text-[var(--erp-ink)]'>Cheque and PDC lifecycle</h3>
                    <p className='mt-1 text-xs text-[var(--erp-muted)]'>Clearing and bounce decisions are recorded on the Finance server with an audit entry. A bounce after clearance makes the instalment balance due again and posts contra entries, so the original clearance stays visible in the books.</p>
                </div>
                <DataTable
                    caption='Cheque and post-dated cheque lifecycle'
                    rows={cheques}
                    columns={chequeColumns}
                    rowKey='id'
                    emptyTitle='No cheques in process'
                    emptyDescription='Cheque-backed receipts will appear here when they are recorded.'
                    renderActions={(cheque) => {
                        const pending = cheque.status === CHEQUE_STATUSES.RECEIVED || cheque.status === CHEQUE_STATUSES.PDC
                        if (!pending && cheque.status !== CHEQUE_STATUSES.CLEARED) return undefined
                        return (
                            <>
                                {pending ? <button type='button' onClick={() => openChequeDecision(cheque, CHEQUE_STATUSES.CLEARED)} className='inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--erp-green)] px-3 text-sm font-semibold text-[var(--erp-green)]'><Check aria-hidden='true' size={15} /> Mark cleared</button> : null}
                                <button type='button' onClick={() => openChequeDecision(cheque, CHEQUE_STATUSES.BOUNCED)} className='inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--erp-red)] px-3 text-sm font-semibold text-[var(--erp-red)]'><Undo2 aria-hidden='true' size={15} /> Mark bounced</button>
                            </>
                        )
                    }}
                />
            </section>

            <ReconciliationDrawer
                isOpen={drawerOpen}
                onClose={onCloseDrawer}
                entry={selectedEntry}
                onReconcile={onReconcile}
                selectedSuggestionId={selectedSuggestionId}
                onSelectSuggestion={onSelectSuggestion}
            />

            <ConfirmAction
                open={Boolean(chequeDecision)}
                onClose={closeChequeDecision}
                onConfirm={confirmChequeDecision}
                busy={settling}
                confirmDisabled={isBounce && !chequeReason.trim()}
                title={`${isBounce ? 'Mark bounced' : 'Mark cleared'}?`}
                description={isBounce
                    ? `Cheque ${chequeDecision?.cheque?.chequeNo || ''} for ${formatCurrency(chequeDecision?.cheque?.amount)} will be marked bounced and its receipt set to Bounced.${bounceAfterClear ? ' The amount it paid will be taken back from the instalment, so the balance is due again. Its ledger entries are reversed with contra entries.' : ''}`
                    : `Cheque ${chequeDecision?.cheque?.chequeNo || ''} for ${formatCurrency(chequeDecision?.cheque?.amount)} will be marked cleared. The payment is applied to the instalment and the receipt is issued.`}
                confirmLabel={isBounce ? 'Confirm bounce' : 'Confirm clearance'}
                tone={isBounce ? 'danger' : 'primary'}
            >
                {chequeError ? <p role='alert' className='mb-3 rounded-md border border-[#F5C2C0] bg-[#FDECEC] px-3 py-2 text-sm font-medium text-[var(--erp-red)]'>{chequeError}</p> : null}
                {isBounce ? (
                    <label className='grid gap-1 text-xs font-semibold text-[var(--erp-slate)]'>Bounce reason (required)
                        <textarea
                            rows={2}
                            value={chequeReason}
                            disabled={settling}
                            onChange={(event) => setChequeReason(event.target.value)}
                            placeholder='For example: insufficient funds'
                            className='rounded-md border border-[var(--erp-line-strong)] px-3 py-2 text-sm font-normal text-[var(--erp-ink)]'
                        />
                    </label>
                ) : null}
            </ConfirmAction>
        </div>
    )
}

export default BankReconciliationTab
