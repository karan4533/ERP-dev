import React from 'react'
import { AlertTriangle } from 'lucide-react'
import { DataTable, Dialog, IntegrationNotice, StatusBadge } from '../../../../Common/ui'
import { useFinance } from '../../financeDomain/FinanceContext'
import { CHEQUE_STATUSES } from '../../financeDomain/financeConstants'
import { formatCurrency, formatDisplayDate } from '../../financeDomain/financeHelpers'

/** Bounced fee cheques as recorded on the Finance server. Bounces are recorded in Bank reconciliation. */
const ChequeBounceTrackerModal = ({ isOpen, onClose }) => {
    const { cheques, getStudentById } = useFinance()
    if (!isOpen) return null

    const bounced = cheques.filter((cheque) => cheque.status === CHEQUE_STATUSES.BOUNCED)
    const columns = [
        { key: 'chequeNo', label: 'Cheque', required: true, render: (row) => <span className='font-mono text-xs font-semibold text-[var(--erp-ink)]'>#{row.chequeNo}</span> },
        {
            key: 'studentId',
            label: 'Student',
            render: (row) => {
                const student = getStudentById(row.studentId)
                return (
                    <span>
                        <span className='block font-semibold text-[var(--erp-ink)]'>{student?.name || '—'}</span>
                        <span className='text-[11px] text-[var(--erp-muted)]'>{student?.admissionNo || ''}</span>
                    </span>
                )
            },
        },
        { key: 'bank', label: 'Bank' },
        { key: 'amount', label: 'Amount', render: (row) => <span className='font-semibold'>{formatCurrency(row.amount)}</span> },
        {
            key: 'statusReason',
            label: 'Bounce reason',
            render: (row) => (row.statusReason ? (
                <span className='inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700'>
                    <AlertTriangle aria-hidden='true' size={11} /> {row.statusReason}
                </span>
            ) : '—'),
        },
        { key: 'statusChangedAt', label: 'Marked bounced', render: (row) => (row.statusChangedAt ? `${formatDisplayDate(row.statusChangedAt)} · ${row.statusChangedBy || ''}` : '—') },
        { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    ]

    return (
        <Dialog open={isOpen} onClose={onClose} title='Cheque bounces' description='Bounced fee cheques recorded on the Finance server' size='xl'>
            <div className='space-y-4'>
                <IntegrationNotice
                    state='disconnected'
                    title='Bounce penalties are not connected'
                    description='Mark a cheque bounced from Accounting → Bank reconciliation; that updates the receipt and the instalment balance on the server. Bank return penalties are not levied automatically.'
                />
                <DataTable
                    caption='Bounced fee cheques'
                    rows={bounced}
                    columns={columns}
                    rowKey='id'
                    emptyTitle='No bounced cheques'
                    emptyDescription='Cheques marked bounced in Bank reconciliation appear here.'
                />
            </div>
        </Dialog>
    )
}

export default ChequeBounceTrackerModal
