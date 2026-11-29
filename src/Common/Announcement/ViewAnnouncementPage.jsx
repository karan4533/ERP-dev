import { useState } from 'react'
import { ArrowLeft, FileText } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import FeedbackState from '../ui/FeedbackState'
import FormField from '../ui/FormField'
import IntegrationNotice from '../ui/IntegrationNotice'
import PageHeader from '../ui/PageHeader'
import StatusBadge from '../ui/StatusBadge'
import Surface from '../ui/Surface'
import WorkflowContextBar from '../ui/WorkflowContextBar'
import WorkflowTimeline from '../ui/WorkflowTimeline'
import { parseWorkflowDate } from '../ui/workflow'
import { ensureSeed, saveJson } from '../demoDomain/storage'
import { openStoredDocument } from '../../services/documentsApi'
import {
    acknowledgeAnnouncementViaApi,
    getAnnouncementById,
    replyToAnnouncementViaApi,
    usesAnnouncementsApi,
} from './announcementData'
import { getAnnouncementRoutes } from './announcementConfigs'
import { useAnnouncementDetail } from './useAnnouncementRecords'

const Field = ({ label, value }) => (
    <div>
        <dt className='text-xs font-medium text-[var(--erp-muted)]'>{label}</dt>
        <dd className='mt-1 whitespace-pre-wrap break-words text-sm font-medium text-[var(--erp-ink)]'>{value || '—'}</dd>
    </div>
)

const NO_ANNOUNCEMENT = { acknowledged: false, replies: [], attachmentUrl: '', createdAt: '', announcementDate: '', sentBy: '', category: '' }
const NO_UPDATE = { at: '', row: { id: '' } }

export default function ViewAnnouncementPage({ roleKey }) {
    const { id } = useParams()
    const navigate = useNavigate()
    const routes = getAnnouncementRoutes(roleKey)
    const api = usesAnnouncementsApi(roleKey)
    const location = useLocation()
    const { status, error, notFound } = useAnnouncementDetail(roleKey, id)
    // The copy the server sent back after this person acknowledged or replied; it wins over the loaded one
    // for this visit. (Never null, so the compiler's early reads of its fields are safe.)
    const [updated, setUpdated] = useState(NO_UPDATE)
    const loaded = status === 'ready' ? getAnnouncementById(id, roleKey) : null
    const announcement = updated.at === location.key && updated.row.id === id ? updated.row : loaded
    const storageKey = 'schoolerp-announcement-responses-v1'
    const [responses, setResponses] = useState(() => (api ? {} : ensureSeed(storageKey, {})))
    const [reply, setReply] = useState('')
    const [busy, setBusy] = useState(false)
    // (`shown` is never null: the React Compiler reads its fields before the null check would run.)
    const shown = announcement ?? NO_ANNOUNCEMENT
    const thread = api
        ? { acknowledged: Boolean(shown.acknowledged), acknowledgedAt: shown.acknowledgedAt || null, replies: shown.replies ?? [] }
        : responses[id] || { acknowledged: false, replies: [] }
    const acknowledgementRequired = shown.requireAcknowledgement !== false

    const failMessage = (fallback) => (caught) =>
        toast.error(caught?.status === 404 ? 'This announcement is no longer available.' : caught?.message || fallback)

    const acknowledge = async () => {
        if (api) {
            if (busy) return
            setBusy(true)
            try {
                setUpdated({ at: location.key, row: await acknowledgeAnnouncementViaApi(id) })
                toast.success('Announcement acknowledged.')
            } catch (caught) {
                failMessage('The acknowledgement could not be saved.')(caught)
            }
            setBusy(false)
            return
        }
        const next = { ...responses, [id]: { ...thread, acknowledged: true, acknowledgedAt: new Date().toISOString() } }
        setResponses(next)
        saveJson(storageKey, next)
        toast.success('Announcement acknowledged in this browser.')
    }

    const sendReply = async () => {
        if (!reply.trim()) return
        if (api) {
            if (busy) return
            setBusy(true)
            try {
                setUpdated({ at: location.key, row: await replyToAnnouncementViaApi(id, reply.trim()) })
                setReply('')
                toast.success('Reply saved on this announcement.')
            } catch (caught) {
                failMessage('The reply could not be saved.')(caught)
            }
            setBusy(false)
            return
        }
        const nextThread = { ...thread, replies: [...thread.replies, { text: reply.trim(), at: new Date().toISOString(), by: roleKey }] }
        const next = { ...responses, [id]: nextThread }
        setResponses(next)
        saveJson(storageKey, next)
        setReply('')
        toast.success('Reply saved in this browser.')
    }

    const openAttachment = () => {
        openStoredDocument(shown.attachmentUrl).catch((caught) =>
            toast.error(caught?.status === 404 ? 'The attachment is no longer available.' : 'The attachment could not be opened.'),
        )
    }

    const publishedAt = parseWorkflowDate(shown.createdAt || shown.announcementDate)?.toISOString() || null
    const timelineEvents = [
        {
            id: 'published',
            label: 'Announcement published',
            actor: shown.sentBy,
            timestamp: publishedAt,
            description: shown.category,
            tone: 'info',
            current: acknowledgementRequired && !thread.acknowledged && thread.replies.length === 0,
        },
        ...(acknowledgementRequired && thread.acknowledged ? [{
            id: 'acknowledged',
            label: 'Acknowledged',
            actor: roleKey,
            timestamp: thread.acknowledgedAt || null,
            description: '',
            tone: 'success',
            current: thread.replies.length === 0,
        }] : []),
        ...thread.replies.map((item, index) => ({
            id: `reply-${index}`,
            label: 'Reply saved',
            actor: item.by,
            timestamp: item.at,
            description: item.text,
            tone: 'info',
            current: index === thread.replies.length - 1,
        })),
    ]

    if (status === 'loading') {
        return (
            <section className='space-y-5'>
                <button type='button' onClick={() => navigate(routes.list)} className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm font-semibold text-[var(--erp-ink)]'>
                    <ArrowLeft aria-hidden='true' size={17} /> Back to announcements
                </button>
                <Surface className='p-8 text-center text-sm text-[var(--erp-muted)]'>Loading announcement…</Surface>
            </section>
        )
    }

    if (status === 'error' && !notFound) {
        return (
            <section className='space-y-5'>
                <button type='button' onClick={() => navigate(routes.list)} className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm font-semibold text-[var(--erp-ink)]'>
                    <ArrowLeft aria-hidden='true' size={17} /> Back to announcements
                </button>
                <FeedbackState kind='error' title='Unable to load announcement' description={error} />
            </section>
        )
    }

    if (!announcement) {
        return (
            <section className='space-y-5'>
                <button type='button' onClick={() => navigate(routes.list)} className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm font-semibold text-[var(--erp-ink)]'>
                    <ArrowLeft aria-hidden='true' size={17} /> Back to announcements
                </button>
                <FeedbackState kind='permission' title='Announcement unavailable' description='This announcement does not exist or is not addressed to your role.' />
            </section>
        )
    }

    return (
        <section className='space-y-5'>
            <PageHeader
                title={announcement.title}
                description={`${announcement.id} · ${announcement.category}`}
                status='published'
                context={`Published by ${announcement.sentBy}`}
                meta={!acknowledgementRequired ? <StatusBadge status='neutral' label='Acknowledgement not required' /> : thread.acknowledged ? <StatusBadge status='complete' label={api ? 'Acknowledged' : 'Acknowledged locally'} /> : <StatusBadge status='pending' label='Acknowledgement pending' />}
                actions={(
                    <button type='button' onClick={() => navigate(routes.list)} className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm font-semibold text-[var(--erp-ink)]'>
                        <ArrowLeft aria-hidden='true' size={17} /> Back to announcements
                    </button>
                )}
            />

            {!api && (
                <IntegrationNotice
                    state='demo'
                    title='Acknowledgements and replies are local'
                    description='This screen does not deliver acknowledgements or replies to the sender. Production messaging and receipt tracking require the backend communication service.'
                />
            )}

            <WorkflowContextBar
                owner={announcement.sentBy}
                due={announcement.announcementDate}
                nextAction={!acknowledgementRequired ? 'Read or add a reply' : thread.acknowledged ? 'Review or add a reply' : 'Read and acknowledge'}
            />

            <div className='grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,0.6fr)]'>
                <div className='space-y-5'>
                    <Surface title='Announcement details' contentClassName='p-4 sm:p-5'>
                        <dl className='grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'>
                            <Field label='Category' value={announcement.category} />
                            <Field label='Published by' value={announcement.sentBy} />
                            <Field label='Published date' value={announcement.announcementDate} />
                            <Field label='Priority' value={announcement.priority || 'Normal'} />
                            <Field label='Audience' value={announcement.audienceLabel || 'Campus audience'} />
                            <Field label='Acknowledgement' value={acknowledgementRequired ? 'Requested' : 'Not required'} />
                            <div className='sm:col-span-2 lg:col-span-3'><Field label='Message' value={announcement.message} /></div>
                            <div className='sm:col-span-2 lg:col-span-3'>
                                <dt className='text-xs font-medium text-[var(--erp-muted)]'>Attachment</dt>
                                <dd className='mt-1'>
                                    {announcement.attachmentName ? (
                                        <span className='inline-flex items-center gap-2 text-sm font-medium text-[var(--erp-ink)]'>
                                            <FileText aria-hidden='true' size={18} /> {announcement.attachmentName}
                                            {shown.attachmentUrl ? (
                                                <button
                                                    type='button'
                                                    onClick={openAttachment}
                                                    className='text-xs font-semibold text-[var(--erp-indigo)] underline cursor-pointer'
                                                >
                                                    View file
                                                </button>
                                            ) : null}
                                        </span>
                                    ) : <span className='text-sm text-[var(--erp-muted)]'>No attachment</span>}
                                </dd>
                            </div>
                        </dl>
                    </Surface>

                    <Surface title='Your response' description={api ? 'Responses and acknowledgements are saved to the server.' : 'Responses below stay in this browser until the communication API is connected.'} contentClassName='p-4 sm:p-5'>
                        <div className='flex flex-col gap-4'>
                            {acknowledgementRequired && (
                                <div className='flex flex-wrap items-center justify-between gap-3'>
                                    <StatusBadge status={thread.acknowledged ? 'complete' : 'pending'} label={thread.acknowledged ? 'Acknowledged' : 'Not acknowledged'} />
                                    <button
                                        type='button'
                                        onClick={acknowledge}
                                        disabled={thread.acknowledged || busy}
                                        className='min-h-10 rounded-lg bg-[var(--erp-indigo)] px-4 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer'
                                    >
                                        {thread.acknowledged ? 'Acknowledged' : 'Acknowledge announcement'}
                                    </button>
                                </div>
                            )}
                            <FormField id='announcement-reply' label='Reply' hint={api ? 'Saved on this announcement thread.' : 'Saved locally; it is not delivered to the sender.'}>
                                <textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} className='w-full rounded-lg border border-[var(--erp-line-strong)] px-3 py-2 text-sm text-[var(--erp-ink)]' placeholder='Add a concise response…' />
                            </FormField>
                            <div className='flex justify-end'>
                                <button
                                    type='button'
                                    onClick={sendReply}
                                    disabled={!reply.trim() || busy}
                                    className='min-h-10 rounded-lg border border-[var(--erp-indigo)] px-4 text-sm font-semibold text-[var(--erp-indigo)] disabled:opacity-50 cursor-pointer'
                                >
                                    {api ? 'Send reply' : 'Save local reply'}
                                </button>
                            </div>
                        </div>
                    </Surface>
                </div>

                <WorkflowTimeline events={timelineEvents} description={api ? 'Publication, acknowledgement, and reply activity from the server.' : 'Publication and local response activity recorded for this browser.'} />
            </div>
        </section>
    )
}
