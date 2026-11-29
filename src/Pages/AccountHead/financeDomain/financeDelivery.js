const CHANNEL_LABELS = { email: 'Email', whatsapp: 'WhatsApp' }

export const channelLabel = (channel) => CHANNEL_LABELS[channel] || channel

/** Plain-language outcome of a server delivery attempt. Only a provider-confirmed send counts as sent. */
export const describeDelivery = (delivery, channel) => {
    const label = channelLabel(channel)
    const status = String(delivery?.status || '').toUpperCase()
    if (delivery?.delivered) return { tone: 'success', text: `${label} sent.` }
    if (delivery?.demo || status === 'MOCK_QUEUED') {
        return { tone: 'info', text: `Demo mode: the ${label} message was written to the server's test outbox. Nobody received it.` }
    }
    if (status === 'NOT_CONFIGURED' || status === 'QUEUED_STUB') {
        return { tone: 'warning', text: `Not sent: ${label} delivery is not configured on the server.` }
    }
    return { tone: 'error', text: `Not sent: ${delivery?.message || `${label} delivery failed.`}` }
}

export const DELIVERY_TONE_CLASSES = {
    success: 'border-[#B7E1C1] bg-[#EFFAF2] text-[#176B35]',
    info: 'border-[#C7D2FE] bg-[#EEF2FF] text-[#3730A3]',
    warning: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
    error: 'border-[#F5C2C0] bg-[#FDECEC] text-[var(--erp-red)]',
}
