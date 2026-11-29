import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, KeyRound, Save, ShieldCheck } from 'lucide-react'
import AdminPermissionsPanel from './Components/AdminPermissionsPanel'
import {
    ADMIN_ROLE_LABEL,
    ADMIN_USER_STATUSES,
    MODULE_PERMISSIONS_NOTICE,
    buildFullPermissions,
    fetchAdminUserViaApi,
    getAdminUserById,
    resetAdminUserPasswordViaApi,
    ROUTE_BASE,
    statusBadgeColor,
    updateAdminUserViaApi,
} from './adminUsersData'
import { canUseAdminUsersApi } from '../../../services/adminUsersApi'
import { ConfirmAction, IntegrationNotice, PageHeader, Surface } from '../../../Common/ui'

const Field = ({ label, value }) => (
    <div className='flex flex-col gap-y-1'>
        <span className='text-xs font-medium uppercase tracking-wide text-[var(--erp-muted)]'>{label}</span>
        <span className='text-sm text-[var(--erp-ink)] break-words'>{value || '—'}</span>
    </div>
)

const ViewAdminUser = () => {
    const { id } = useParams()
    const navigate = useNavigate()
    const [user, setUser] = useState(() => getAdminUserById(id))
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [isEditing, setIsEditing] = useState(false)
    const [confirmOpen, setConfirmOpen] = useState(false)
    const [form, setForm] = useState(() => ({
        status: user?.status ?? 'Active',
    }))
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const [tempPassword, setTempPassword] = useState('')

    useEffect(() => {
        let cancelled = false
        const load = async () => {
            setLoading(true)
            setError('')
            try {
                const next = await fetchAdminUserViaApi(id)
                if (cancelled) return
                setUser(next)
                if (next) {
                    setForm({ status: next.status ?? 'Active' })
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err?.message || 'Could not load administrator.')
                    setUser(getAdminUserById(id))
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        }
        load()
        return () => {
            cancelled = true
        }
    }, [id])

    const handleSave = async () => {
        if (!user) return
        setSaving(true)
        setError('')
        setMessage('')
        try {
            // ASA-03: only status is persisted. Module checkboxes are not sent.
            const result = await updateAdminUserViaApi(user, {
                status: form.status,
            })

            if (!result.success) {
                setError(result.message)
                return
            }

            setUser(result.user)
            setForm({ status: result.user.status ?? 'Active' })
            setIsEditing(false)
            setConfirmOpen(false)
            if (result.persistedOnServer) {
                setMessage('Administrator account status saved on the server.')
            } else {
                setMessage('Administrator updated in local session (API unavailable).')
            }
        } finally {
            setSaving(false)
        }
    }

    const handleResetPassword = async () => {
        if (!user) return
        setSaving(true)
        setError('')
        setMessage('')
        try {
            const result = await resetAdminUserPasswordViaApi(user)
            if (!result.success) {
                setError(result.message)
                return
            }
            setTempPassword(result.temporaryPassword || '')
            setMessage('Temporary password generated on the server.')
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <section className='space-y-5'>
                <button
                    type='button'
                    onClick={() => navigate(ROUTE_BASE)}
                    className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] bg-white px-4 text-sm font-semibold text-[var(--erp-ink)] cursor-pointer'
                >
                    <ArrowLeft aria-hidden='true' size={17} /> Back to list
                </button>
                <div className='rounded-xl border border-[var(--erp-line)] bg-white p-8 text-center text-sm text-[var(--erp-muted)]'>
                    Loading administrator…
                </div>
            </section>
        )
    }

    if (!user) {
        return (
            <section className='space-y-5'>
                <button
                    type='button'
                    onClick={() => navigate(ROUTE_BASE)}
                    className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] bg-white px-4 text-sm font-semibold text-[var(--erp-ink)] cursor-pointer'
                >
                    <ArrowLeft aria-hidden='true' size={17} /> Back to list
                </button>
                <div className='rounded-xl border border-[var(--erp-line)] bg-white p-8 text-center text-sm text-[var(--erp-muted)]'>
                    Administrator user not found.
                </div>
            </section>
        )
    }

    const apiMode = canUseAdminUsersApi()
    const previewPermissions = buildFullPermissions()
    const statusChanged = form.status !== user.status

    return (
        <section className='space-y-5'>
            <PageHeader
                title={user.name}
                description={`${user.email} · ${user.roleLabel || ADMIN_ROLE_LABEL}`}
                context={`ID ${user.id} · ${user.department}`}
                status={user.status}
                actions={(
                    <button
                        type='button'
                        onClick={() => navigate(ROUTE_BASE)}
                        className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] bg-white px-4 text-sm font-semibold text-[var(--erp-ink)] cursor-pointer'
                    >
                        <ArrowLeft aria-hidden='true' size={17} /> Back to list
                    </button>
                )}
            />

            <IntegrationNotice
                state={apiMode ? 'live' : 'demo'}
                title={apiMode ? 'Connected to PostgreSQL Admin Users API (ASA-02)' : 'Local session account'}
                description={
                    apiMode
                        ? 'Account status changes save directly via PATCH /admin/users/{id}. Module checkboxes below are informational only.'
                        : 'Status edits update only the current browser session when signed out.'
                }
            />

            <Surface title='Account Details'>
                <div className='grid grid-cols-1 gap-5 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5'>
                    <Field label='Admin ID' value={user.id} />
                    <Field label='Employee ID' value={user.employeeId} />
                    <Field label='Department' value={user.department} />
                    <Field label='Username' value={user.username} />
                    <Field label='Mobile Number' value={user.mobileNumber} />
                    <Field label='Created By' value={user.createdBy} />
                    <Field label='Created On' value={user.createdAt} />
                    <Field label='Role' value={user.roleLabel || ADMIN_ROLE_LABEL} />
                    <Field label='Login Email' value={user.email} />
                    <Field label='Server access' value='Full Admin role (matrix permissions)' />
                </div>
            </Surface>

            <Surface
                title='Account Status'
                description={apiMode ? 'Activate or deactivate this account on the server (ASA-02).' : undefined}
                actions={
                    !user.isSystem && (
                        <button
                            type='button'
                            onClick={() => {
                                if (isEditing) {
                                    setForm({ status: user.status })
                                    setIsEditing(false)
                                    setError('')
                                } else {
                                    setIsEditing(true)
                                    setMessage('')
                                }
                            }}
                            className='text-sm font-semibold text-[var(--erp-indigo)] hover:underline cursor-pointer'
                        >
                            {isEditing ? 'Cancel Edit' : 'Edit Status'}
                        </button>
                    )
                }
                contentClassName='p-4 sm:p-5 space-y-4'
            >
                {isEditing ? (
                    <div className='flex flex-wrap items-end gap-4'>
                        <div className='max-w-xs flex-1'>
                            <label htmlFor='status' className='text-sm font-medium text-[var(--erp-slate)] block mb-2'>Status</label>
                            <select
                                id='status'
                                value={form.status}
                                onChange={(event) => setForm({ status: event.target.value })}
                                className='text-sm border border-[var(--erp-line-strong)] rounded-lg px-3 py-2.5 w-full bg-white focus:outline-none'
                            >
                                {ADMIN_USER_STATUSES.map((item) => (
                                    <option key={item} value={item}>{item}</option>
                                ))}
                            </select>
                        </div>
                        <button
                            type='button'
                            onClick={() => setConfirmOpen(true)}
                            disabled={saving || !statusChanged}
                            className='inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--erp-indigo)] px-5 text-sm font-semibold text-white cursor-pointer disabled:opacity-60'
                        >
                            <Save aria-hidden='true' size={16} />
                            {saving ? 'Saving…' : 'Save Status'}
                        </button>
                    </div>
                ) : (
                    <div className='flex flex-wrap items-center justify-between gap-3'>
                        <p className='text-sm text-[var(--erp-ink)]'>
                            Current status:{' '}
                            <span className={`inline-flex px-2 py-1 rounded-lg text-xs font-semibold ${statusBadgeColor[user.status]}`}>
                                {user.status}
                            </span>
                        </p>
                        {apiMode && !user.isSystem && (
                            <button
                                type='button'
                                onClick={handleResetPassword}
                                disabled={saving}
                                className='inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--erp-line-strong)] px-3 text-xs font-semibold text-[var(--erp-ink)] cursor-pointer disabled:opacity-60'
                            >
                                <KeyRound aria-hidden='true' size={14} /> Reset Password
                            </button>
                        )}
                    </div>
                )}

                {tempPassword && (
                    <div role='status' className='rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900'>
                        New temporary password (shown once): <strong className='font-mono select-all'>{tempPassword}</strong>
                    </div>
                )}
            </Surface>

            <Surface title='Module Access (preview)' contentClassName='p-4 sm:p-5'>
                <div
                    role='status'
                    className='mb-4 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm text-amber-900'
                >
                    {MODULE_PERMISSIONS_NOTICE}
                </div>
                <AdminPermissionsPanel
                    permissions={previewPermissions}
                    onToggle={() => {}}
                    onToggleAll={() => {}}
                    disabled
                    previewOnly
                />
            </Surface>

            {message && (
                <div role='status' className='rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800'>
                    {message}
                </div>
            )}

            {error && (
                <div role='alert' className='rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800'>
                    {error}
                </div>
            )}

            <ConfirmAction
                open={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleSave}
                title='Apply status change?'
                description='This updates account access on the server.'
                confirmLabel='Apply change'
                tone={form.status === 'Inactive' ? 'danger' : 'primary'}
            >
                <div className='space-y-2'>
                    <p>Account status for <strong>{user.name}</strong> will change from <strong>{user.status}</strong> to <strong>{form.status}</strong>.</p>
                    {form.status === 'Inactive' && <p>The user will be blocked at the next sign-in check.</p>}
                </div>
            </ConfirmAction>
        </section>
    )
}

export default ViewAdminUser
