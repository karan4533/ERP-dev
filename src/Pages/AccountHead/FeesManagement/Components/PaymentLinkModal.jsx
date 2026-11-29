import React, { useState } from 'react'
import { toast } from 'react-toastify'
import { Copy, Mail, MessageCircle } from 'lucide-react'
import { formatCurrency } from '../../financeDomain/financeHelpers'
import { DELIVERY_TONE_CLASSES, channelLabel, describeDelivery } from '../../financeDomain/financeDelivery'
import IntegrationNotice from '../../../../Common/ui/IntegrationNotice'
import Dialog from '../../../../Common/ui/Dialog'

const defaultRecipient = (student, channel) => (
    channel === 'email'
        ? student?.guardianEmail || student?.email || ''
        : student?.guardianPhone || student?.phone || ''
)

/** A server-created payment link; sending goes through the Finance server and reports what really happened. */
const PaymentLinkModal = ({ isOpen, onClose, link, student, onSend }) => {
    const [channel, setChannel] = useState('email')
    const [recipient, setRecipient] = useState(null)
    const [sending, setSending] = useState(false)
    const [outcome, setOutcome] = useState(null)
    if (!isOpen || !link) return null

    const to = recipient ?? defaultRecipient(student, channel)
    const open = (link.status || 'OPEN') === 'OPEN'
    const url = /^https?:/i.test(link.url || '') ? link.url : `${window.location.origin}${link.url || ''}`

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(url)
            toast.success('Payment link copied.')
        } catch {
            toast.info(url)
        }
    }

    const chooseChannel = (next) => {
        setChannel(next)
        setRecipient(null)
        setOutcome(null)
    }

    const send = async () => {
        if (sending || !to.trim()) return
        setSending(true)
        setOutcome(null)
        const result = await onSend({ linkId: link.id, channel, to })
        setSending(false)
        setOutcome(result.success
            ? describeDelivery(result.delivery, channel)
            : { tone: 'error', text: `Not sent: ${result.message}` })
    }

    return (
        <Dialog open={isOpen} onClose={sending ? () => {} : onClose} title='Payment link' description={`Reference ${link.reference}`} size='md'>
                <div className='space-y-4'>
                    {link.demo ? (
                        <IntegrationNotice
                            state='demo'
                            title='Demo payment order'
                            description='The gateway is in demo mode. This link is recorded on the Finance server, but it is not a live merchant charge.'
                        />
                    ) : (
                        <IntegrationNotice
                            state='connected'
                            title='Payment link created on the Finance server'
                            description='The instalments are marked paid only when the gateway confirms the payment.'
                        />
                    )}
                    <p className='text-sm text-[#667085]'>
                        Reference <span className='font-mono text-[#515DEF]'>{link.reference}</span> for {formatCurrency(link.amount)} · Status {link.status || 'OPEN'}.
                        Student IDs are not exposed in the link.
                    </p>
                    <div className='rounded-xl bg-[#F9F9F9] p-3 text-sm break-all'>{url}</div>
                    <button type='button' onClick={copyLink} className='inline-flex items-center gap-2 text-sm border border-[#515DEF] text-[#515DEF] px-3 py-2 rounded-md cursor-pointer'>
                        <Copy size={14} /> Copy link
                    </button>

                    <section aria-label='Send payment link' className='space-y-3 rounded-lg border border-[var(--erp-line)] p-3'>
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
                        <button type='button' onClick={send} disabled={sending || !open || !to.trim()} className='inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-[#515DEF] px-3 text-sm font-semibold text-white disabled:opacity-50'>
                            {sending ? 'Sending…' : `Send by ${channelLabel(channel)}`}
                        </button>
                        {!open ? <p className='text-xs text-[var(--erp-muted)]'>This link is {link.status}. Only open links can be sent.</p> : null}
                        {outcome ? (
                            <p role={outcome.tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-3 py-2 text-sm font-medium ${DELIVERY_TONE_CLASSES[outcome.tone]}`}>
                                {outcome.text}
                            </p>
                        ) : null}
                    </section>
                </div>
        </Dialog>
    )
}

export default PaymentLinkModal
