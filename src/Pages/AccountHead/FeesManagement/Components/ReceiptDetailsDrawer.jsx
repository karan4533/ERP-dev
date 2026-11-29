import React, { useState } from 'react'
import { toast } from 'react-toastify'
import { Download, Mail, MessageCircle, Printer, RotateCcw } from 'lucide-react'
import { paymentModeLabel } from '../../financeDomain/financeConstants'
import { formatCurrency, formatDisplayDate } from '../../financeDomain/financeHelpers'
import { DELIVERY_TONE_CLASSES, channelLabel, describeDelivery } from '../../financeDomain/financeDelivery'
import IntegrationNotice from '../../../../Common/ui/IntegrationNotice'
import Drawer from '../../../../Common/ui/Drawer'

const Field = ({ label, value }) => (
    <div className='flex items-center justify-between py-2 border-b border-[#F2F4F7] text-sm'>
        <span className='text-[#667085]'>{label}</span>
        <span className='font-medium text-[#1E1E1E] text-right'>{value || '—'}</span>
    </div>
)

const defaultRecipient = (student, channel) => (
    channel === 'email'
        ? student?.guardianEmail || student?.email || ''
        : student?.guardianPhone || student?.phone || ''
)

/** Receipt details; `canSend` turns on server delivery (Finance desk only). */
const ReceiptDetailsDrawer = ({
    isOpen,
    onClose,
    receipt,
    student,
    onReprint,
    onPrint,
    canSend = false,
    onSend,
}) => {
    const [reason, setReason] = useState('')
    const [channel, setChannel] = useState('email')
    const [recipient, setRecipient] = useState(null)
    const [sending, setSending] = useState(false)
    const [outcome, setOutcome] = useState(null)
    if (!isOpen || !receipt) return null

    const to = recipient ?? defaultRecipient(student, channel)
    const issued = (receipt.status || 'Issued') === 'Issued'

    const reprint = () => {
        const result = onReprint({ receiptId: receipt.id, reason })
        if (result?.success) toast.success(`Reprinted ${result.receiptNo}. Original number preserved.`)
        else if (result?.message) toast.error(result.message)
    }

    const send = async () => {
        if (sending || !to.trim()) return
        setSending(true)
        setOutcome(null)
        const result = await onSend({ receiptId: receipt.id, channel, to })
        setSending(false)
        setOutcome(result.success
            ? describeDelivery(result.delivery, channel)
            : { tone: 'error', text: `Not sent: ${result.message}` })
    }

    const chooseChannel = (next) => {
        setChannel(next)
        setRecipient(null)
        setOutcome(null)
    }

    return (
        <Drawer open={isOpen} onClose={onClose} title={`Receipt ${receipt.receiptNo}`} description='Payment record and delivery actions'>
                {canSend ? (
                    <IntegrationNotice
                        state='connected'
                        title='Receipt delivery through the Finance server'
                        description='The server sends the receipt by email or WhatsApp and records every attempt. PDF download needs the document service and is not connected.'
                        className='mb-4'
                    />
                ) : (
                    <IntegrationNotice
                        state='disconnected'
                        title='Delivery unavailable'
                        description='Dedicated browser printing is available. PDF download, email and WhatsApp delivery require connected document and messaging services.'
                        className='mb-4'
                    />
                )}
                <Field label='Student' value={student?.name} />
                <Field label='Admission No.' value={student?.admissionNo || receipt.admissionNo} />
                <Field label='Academic Year' value={receipt.academicYear} />
                <Field label='Class' value={receipt.className} />
                <Field label='Payment Date' value={formatDisplayDate(receipt.paymentDate)} />
                <Field label='Fee Heads' value={(receipt.feeHeads || []).join(', ')} />
                <Field label='Gross Fee' value={formatCurrency(receipt.grossFee)} />
                <Field label='Concession' value={formatCurrency(receipt.concession)} />
                <Field label='Fine' value={formatCurrency(receipt.fine)} />
                <Field label='Amount Paid' value={formatCurrency(receipt.amountPaid)} />
                <Field label='Payment Mode' value={paymentModeLabel(receipt.paymentMode)} />
                <Field label='Transaction Reference' value={receipt.transactionReference} />
                <Field label='Balance' value={formatCurrency(receipt.balance)} />
                <Field label='Collected By' value={receipt.collectedBy} />
                <Field label='Status' value={receipt.status} />
                <Field label='Last email' value={receipt.emailStatus ? `${receipt.emailStatus} · ${formatDisplayDate(receipt.lastEmailAt)}` : ''} />
                <Field label='Last WhatsApp' value={receipt.whatsappStatus ? `${receipt.whatsappStatus} · ${formatDisplayDate(receipt.lastWhatsappAt)}` : ''} />
                <Field label='Reprints' value={String(receipt.reprintCount || 0)} />

                <textarea
                    rows={2}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder='Reprint reason (optional)'
                    className='mt-4 w-full text-sm border border-[#D9D9D9] rounded-md px-3 py-2'
                />

                <div className='grid grid-cols-2 gap-2 mt-4'>
                    <button type='button' onClick={() => onPrint?.(receipt)} className='inline-flex items-center justify-center gap-2 text-sm border border-[#515DEF] text-[#515DEF] px-3 py-2 rounded-md cursor-pointer'>
                        <Printer size={14} /> Print
                    </button>
                    <button type='button' disabled title='PDF download requires the connected document service.' className='inline-flex items-center justify-center gap-2 rounded-md border border-[var(--erp-line-strong)] px-3 py-2 text-sm text-[var(--erp-muted)] opacity-60'>
                        <Download size={14} /> PDF unavailable
                    </button>
                    <button type='button' onClick={reprint} className='col-span-2 inline-flex items-center justify-center gap-2 text-sm border border-[#515DEF] text-[#515DEF] px-3 py-2 rounded-md cursor-pointer'>
                        <RotateCcw size={14} /> Reprint
                    </button>
                </div>

                {canSend ? (
                    <section aria-label='Send receipt' className='mt-5 space-y-3 rounded-lg border border-[var(--erp-line)] p-3'>
                        <div className='flex gap-2' role='group' aria-label='Delivery channel'>
                            {[['email', <Mail key='icon' size={14} />], ['whatsapp', <MessageCircle key='icon' size={14} />]].map(([value, icon]) => (
                                <button key={value} type='button' aria-pressed={channel === value} onClick={() => chooseChannel(value)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-semibold ${channel === value ? 'border-[#515DEF] bg-[#EEF0FE] text-[#515DEF]' : 'border-[var(--erp-line-strong)] text-[var(--erp-slate)]'}`}>
                                    {icon} {channelLabel(value)}
                                </button>
                            ))}
                        </div>
                        <label className='grid gap-1 text-xs font-semibold text-[var(--erp-slate)]'>
                            {channel === 'email' ? 'Recipient email' : 'Recipient WhatsApp number'}
                            <input
                                type={channel === 'email' ? 'email' : 'tel'}
                                value={to}
                                disabled={sending}
                                onChange={(event) => setRecipient(event.target.value)}
                                placeholder={channel === 'email' ? 'parent@example.com' : '10-digit mobile number'}
                                className='min-h-10 rounded-md border border-[#D9D9D9] px-3 text-sm font-normal text-[var(--erp-ink)]'
                            />
                        </label>
                        <button type='button' onClick={send} disabled={sending || !issued || !to.trim()} className='inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-[#515DEF] px-3 text-sm font-semibold text-white disabled:opacity-50'>
                            {sending ? 'Sending…' : `Send by ${channelLabel(channel)}`}
                        </button>
                        {!issued ? <p className='text-xs text-[var(--erp-muted)]'>This receipt is {receipt.status}. Only issued receipts can be sent.</p> : null}
                        {outcome ? (
                            <p role={outcome.tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-3 py-2 text-sm font-medium ${DELIVERY_TONE_CLASSES[outcome.tone]}`}>
                                {outcome.text}
                            </p>
                        ) : null}
                    </section>
                ) : null}
        </Drawer>
    )
}

export default ReceiptDetailsDrawer
