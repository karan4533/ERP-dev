import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, Download, Plus, RefreshCw } from 'lucide-react'
import { NavLink, useSearchParams } from 'react-router-dom'
import ExportModal from '../../../Common/CommonComponents/ExportModal'
import {
    DataTable,
    DataToolbar,
    IntegrationNotice,
    PageHeader,
    Pagination,
    StatusBadge,
} from '../../../Common/ui'
import { paginateRows, parseTableState, serializeTableState } from '../../../Common/ui/dataTableState'
import { canUseAdminUsersApi } from '../../../services/adminUsersApi'
import {
    ADMIN_USER_STATUSES,
    filterAdminUsers,
    getAdminAccessLabel,
    getAdminUserSummary,
    getAllAdminUsers,
    hydrateAdminUsersFromApi,
    ROUTE_BASE,
} from './adminUsersData'

const AdminUsersList = () => {
    const [urlParams, setUrlParams] = useSearchParams()
    const initialTableState = parseTableState(urlParams)
    const api = canUseAdminUsersApi()
    const [records, setRecords] = useState(() => getAllAdminUsers())
    const [loading, setLoading] = useState(true)
    const [exportModal, setExportModal] = useState(false)
    const [search, setSearch] = useState(initialTableState.query)
    const [status, setStatus] = useState(initialTableState.filters.status || '')
    const [page, setPage] = useState(initialTableState.page)
    const [pageSize, setPageSize] = useState(initialTableState.pageSize)

    const summary = useMemo(() => getAdminUserSummary(records), [records])
    const filteredRecords = useMemo(
        () => filterAdminUsers(records, { search, status }),
        [records, search, status],
    )
    const pagination = paginateRows(filteredRecords, { page, pageSize })

    const refreshUsers = useCallback(async () => {
        setLoading(true)
        try {
            const rows = await hydrateAdminUsersFromApi()
            setRecords(rows)
        } catch {
            setRecords(getAllAdminUsers())
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        refreshUsers()
    }, [refreshUsers])

    useEffect(() => {
        setUrlParams(serializeTableState({
            query: search,
            page: pagination.page,
            pageSize,
            filters: { status },
        }), { replace: true })
    }, [pageSize, pagination.page, search, setUrlParams, status])

    const columns = [
        {
            key: 'name',
            label: 'User',
            required: true,
            render: (user) => (
                <span>
                    <span className='block font-semibold text-[var(--erp-ink)]'>{user.name}</span>
                    <span className='block text-xs text-[var(--erp-muted)]'>{user.id}</span>
                </span>
            ),
        },
        { key: 'email', label: 'Email' },
        { key: 'roleLabel', label: 'Role', render: (user) => user.roleLabel || 'Administrator' },
        { key: 'department', label: 'Department' },
        { key: 'permissions', label: 'Server access', render: () => getAdminAccessLabel() },
        { key: 'status', label: 'Status', render: (user) => <StatusBadge status={user.status} /> },
    ]

    return (
        <section className='space-y-5'>
            <PageHeader
                title='User Creation'
                description='Campus logins from the shared admin-users API — same identities Employee Database and Admin RBAC use.'
                context={`${summary.total} total · ${summary.active} active · ${summary.inactive} inactive`}
                actions={(
                    <NavLink
                        to={`${ROUTE_BASE}/add`}
                        className='inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--erp-indigo)] px-4 text-sm font-semibold text-white'
                    >
                        <Plus aria-hidden='true' size={16} /> Create User
                    </NavLink>
                )}
            />

            <IntegrationNotice
                state={api ? 'live' : 'demo'}
                title={api ? 'Connected to shared Admin Users API (PostgreSQL)' : 'Browser-stored administrator directory'}
                description={
                    api
                        ? 'Accounts created here sync directly with PostgreSQL and appear across Employee Database and Admin RBAC.'
                        : 'Profiles and module policies are local to this browser when signed out.'
                }
            />

            <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
                {[
                    ['Total accounts', summary.total],
                    ['Active', summary.active],
                    ['Inactive', summary.inactive],
                    ['Custom created', summary.custom],
                ].map(([label, value]) => (
                    <article key={label} className='rounded-xl border border-[var(--erp-line)] bg-white p-4'>
                        <p className='text-xs font-medium uppercase tracking-wide text-[var(--erp-muted)]'>{label}</p>
                        <p className='mt-2 text-2xl font-semibold text-[var(--erp-ink)]'>{value}</p>
                    </article>
                ))}
            </div>

            <div className='overflow-hidden rounded-[var(--erp-radius-surface)] border border-[var(--erp-line)] bg-white'>
                <DataToolbar
                    query={search}
                    onQueryChange={(value) => { setSearch(value); setPage(1) }}
                    searchPlaceholder='Search name, email, ID or department'
                    resultCount={filteredRecords.length}
                    onReset={() => { setSearch(''); setStatus(''); setPage(1) }}
                    filters={(
                        <label className='grid gap-1 text-xs font-medium text-[var(--erp-slate)]'>Status
                            <select
                                value={status}
                                onChange={(event) => { setStatus(event.target.value); setPage(1) }}
                                className='min-h-10 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm'
                            >
                                <option value=''>All statuses</option>
                                {ADMIN_USER_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
                            </select>
                        </label>
                    )}
                    actions={(
                        <>
                            <button
                                type='button'
                                onClick={refreshUsers}
                                disabled={loading}
                                className='inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--erp-line-strong)] px-4 text-sm font-semibold text-[var(--erp-ink)] cursor-pointer disabled:opacity-60'
                            >
                                <RefreshCw aria-hidden='true' size={16} className={loading ? 'animate-spin' : ''} />
                                {loading ? 'Loading…' : 'Refresh'}
                            </button>
                            <button
                                type='button'
                                onClick={() => setExportModal(true)}
                                className='inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--erp-indigo)] px-4 text-sm font-semibold text-white cursor-pointer hover:opacity-90'
                            >
                                <Download aria-hidden='true' size={16} /> Export
                            </button>
                        </>
                    )}
                />
                <DataTable
                    caption='Administrator accounts'
                    rows={pagination.rows}
                    columns={columns}
                    rowKey='id'
                    emptyTitle={loading ? 'Loading admin users…' : 'No administrator accounts found'}
                    emptyDescription='No accounts match the current search and status filter.'
                    renderActions={(user) => (
                        <NavLink
                            to={`${ROUTE_BASE}/view/${user.id}`}
                            className='inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--erp-line-strong)] px-3 text-xs font-semibold text-[var(--erp-ink)]'
                        >
                            Review access <ArrowUpRight aria-hidden='true' size={14} />
                        </NavLink>
                    )}
                />
                <Pagination {...pagination} onPageChange={setPage} onPageSizeChange={(value) => { setPageSize(value); setPage(1) }} />
            </div>

            <ExportModal
                exportModal={exportModal}
                setExportModal={setExportModal}
                filename='super-admin-users'
                title='Admin Users'
                rows={filteredRecords.map((row) => ({
                    name: row.name,
                    email: row.email,
                    role: row.roleLabel || 'Administrator',
                    permissions: getAdminAccessLabel(row),
                    status: row.status,
                }))}
                exportDescription={<>You are exporting {filteredRecords.length} record(s).</>}
            />
        </section>
    )
}

export default AdminUsersList
