import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, Download, RefreshCw } from 'lucide-react'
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
import { canUseActivitiesApi } from '../../../services/activitiesApi'
import {
    APPROVAL_STATUSES,
    filterApprovalRequests,
    formatAmount,
    getAllApprovalRequests,
    getApprovalSummary,
    hydrateApprovalsFromApi,
    includeDemoApprovalSeeds,
    liveApprovalCategories,
    ROUTE_BASE,
} from './approvalsData'

const ApprovalsList = () => {
    const [urlParams, setUrlParams] = useSearchParams()
    const initialTableState = parseTableState(urlParams)
    const api = canUseActivitiesApi()
    const [records, setRecords] = useState(() => getAllApprovalRequests())
    const [loading, setLoading] = useState(false)
    const [exportModal, setExportModal] = useState(false)
    const [search, setSearch] = useState(initialTableState.query)
    const [category, setCategory] = useState(initialTableState.filters.category || '')
    const [status, setStatus] = useState(initialTableState.filters.status || '')
    const [page, setPage] = useState(initialTableState.page)
    const [pageSize, setPageSize] = useState(urlParams.has('pageSize') ? initialTableState.pageSize : 10)

    const categories = liveApprovalCategories()
    const summary = useMemo(() => getApprovalSummary(records), [records])
    const filteredRecords = useMemo(
        () => filterApprovalRequests(records, { search, category, status }),
        [records, search, category, status],
    )
    const pagination = paginateRows(filteredRecords, { page, pageSize })

    const refreshRequests = useCallback(async () => {
        setLoading(true)
        try {
            const rows = await hydrateApprovalsFromApi()
            setRecords(rows)
        } catch {
            setRecords(getAllApprovalRequests())
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        refreshRequests()
    }, [refreshRequests])

    useEffect(() => {
        setUrlParams(serializeTableState({
            query: search,
            page: pagination.page,
            pageSize,
            filters: { category, status },
        }), { replace: true })
    }, [category, pageSize, pagination.page, search, setUrlParams, status])

    const columns = [
        {
            key: 'requestId',
            label: 'Request',
            required: true,
            render: (request) => (
                <span>
                    <span className='block font-semibold text-[var(--erp-ink)]'>{request.title}</span>
                    <span className='block text-xs text-[var(--erp-muted)]'>{request.requestId}</span>
                </span>
            ),
        },
        { key: 'requestDate', label: 'Received' },
        {
            key: 'category',
            label: 'Category',
            render: (request) => (
                <div className='flex flex-wrap items-center gap-1.5'>
                    <StatusBadge status='info' label={request.category} />
                    {(request.isDemo || request.source === 'demo') && (
                        <StatusBadge status='warning' label='Demo' />
                    )}
                </div>
            ),
        },
        {
            key: 'requestedBy',
            label: 'Requester',
            render: (request) => (
                <span>
                    <span className='block text-[var(--erp-ink)]'>{request.requestedBy}</span>
                    <span className='block text-xs text-[var(--erp-muted)]'>{request.department}</span>
                </span>
            ),
        },
        { key: 'amount', label: 'Amount', render: (request) => formatAmount(request.amount) },
        {
            key: 'priority',
            label: 'Priority',
            render: (request) => (
                <StatusBadge
                    status={request.priority === 'High' ? 'overdue' : request.priority === 'Low' ? 'closed' : 'info'}
                    label={request.priority}
                />
            ),
        },
        { key: 'status', label: 'Status', render: (request) => <StatusBadge status={request.status} /> },
    ]

    return (
        <section className='space-y-5'>
            <PageHeader
                title='Approval inbox'
                description='Activity approvals from GET /activities (cultural, sports, competitions) and governance review queue.'
                context={`${summary.pending} pending · ${summary.highPriority} high-priority pending`}
            />

            <IntegrationNotice
                state={api ? 'live' : 'demo'}
                title={api ? 'Live Activity Approvals (PostgreSQL)' : 'Browser-stored approval queue'}
                description={
                    api
                        ? 'Cultural, sports, and competition activity approvals sync directly with the school server.'
                        : 'Requests and decisions are local demo records when signed out or in offline demo mode.'
                }
            />

            <div className='grid grid-cols-2 gap-3 lg:grid-cols-5'>
                {[
                    ['Total', summary.total],
                    ['Pending', summary.pending],
                    ['Approved', summary.approved],
                    ['Rejected', summary.rejected],
                    ['High priority', summary.highPriority],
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
                    searchPlaceholder='Search request, title, requester or department'
                    resultCount={filteredRecords.length}
                    onReset={() => { setSearch(''); setCategory(''); setStatus(''); setPage(1) }}
                    filters={(
                        <>
                            <label className='grid gap-1 text-xs font-medium text-[var(--erp-slate)]'>Category
                                <select
                                    value={category}
                                    onChange={(event) => { setCategory(event.target.value); setPage(1) }}
                                    className='min-h-10 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm'
                                >
                                    <option value=''>All categories</option>
                                    {categories.map((item) => <option key={item} value={item}>{item}</option>)}
                                </select>
                            </label>
                            <label className='grid gap-1 text-xs font-medium text-[var(--erp-slate)]'>Status
                                <select
                                    value={status}
                                    onChange={(event) => { setStatus(event.target.value); setPage(1) }}
                                    className='min-h-10 rounded-lg border border-[var(--erp-line-strong)] bg-white px-3 text-sm'
                                >
                                    <option value=''>All statuses</option>
                                    {APPROVAL_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}
                                </select>
                            </label>
                        </>
                    )}
                    actions={(
                        <>
                            <button
                                type='button'
                                onClick={refreshRequests}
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
                    caption='Approval requests'
                    rows={pagination.rows}
                    columns={columns}
                    rowKey='id'
                    emptyTitle={loading ? 'Loading approval requests…' : 'No approval requests found'}
                    emptyDescription={
                        includeDemoApprovalSeeds()
                            ? 'No requests match the current search, category and status filters.'
                            : 'No activity approvals yet. When Admin submits a cultural, sports, or competition activity it appears here for decision.'
                    }
                    renderActions={(request) => (
                        <NavLink
                            to={request.viewPath || `${ROUTE_BASE}/view/${request.id}`}
                            className='inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--erp-line-strong)] px-3 text-xs font-semibold text-[var(--erp-ink)]'
                        >
                            Review <ArrowUpRight aria-hidden='true' size={14} />
                        </NavLink>
                    )}
                />
                <Pagination
                    {...pagination}
                    pageSizeOptions={[5, 10, 25]}
                    onPageChange={setPage}
                    onPageSizeChange={(value) => { setPageSize(value); setPage(1) }}
                />
            </div>

            <ExportModal
                exportModal={exportModal}
                setExportModal={setExportModal}
                filename='super-admin-approvals'
                title='Received Approval Requests'
                rows={filteredRecords.map((row) => ({
                    request_id: row.requestId,
                    date: row.requestDate,
                    category: row.category,
                    title: row.title,
                    requested_by: row.requestedBy,
                    department: row.department,
                    amount: formatAmount(row.amount),
                    priority: row.priority,
                    status: row.status,
                }))}
                exportDescription={<>You are exporting {filteredRecords.length} record(s).</>}
            />
        </section>
    )
}

export default ApprovalsList
