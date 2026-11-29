import React, { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, UserPlus } from 'lucide-react'
import ExportModal from '../../../Common/CommonComponents/ExportModal'
import { registerLibraryMember } from '../libraryData'
import useLibraryData from '../useLibraryData'

const TABS = [
    { id: 'Student', label: 'Student', nameHeader: 'Student Name', idHeader: 'Admission No', groupHeader: 'Class & Section' },
    { id: 'Teacher', label: 'Teacher', nameHeader: 'Teacher Name', idHeader: 'Employee ID', groupHeader: 'Department' },
    { id: 'Employee', label: 'Employee', nameHeader: 'Employee Name', idHeader: 'Employee ID', groupHeader: 'Designation' },
]

const EMPTY_FORM = { name: '', role: 'Student', admissionNumber: '', classSection: '', mobile: '', email: '' }
const fieldClass = 'text-sm font-normal text-[#1E1E1E] border border-[#D9D9D9] rounded-md px-2 py-2 w-full'
const thClass = 'px-2 py-3.5 text-[#0C1E5B] font-medium uppercase'

const MembersList = () => {
    const { members, issued, loading, error, reload } = useLibraryData()
    const [activeTab, setActiveTab] = useState('Student')
    const [search, setSearch] = useState('')
    const [status, setStatus] = useState('')
    const [pageSize, setPageSize] = useState(10)
    const [page, setPage] = useState(1)
    const [exportModal, setExportModal] = useState(false)
    const [formOpen, setFormOpen] = useState(false)
    const [form, setForm] = useState(EMPTY_FORM)
    const [saving, setSaving] = useState(false)
    const [notice, setNotice] = useState(null)

    const tab = TABS.find((item) => item.id === activeTab)

    const activeLoans = useMemo(() => {
        const counts = {}
        issued.forEach((loan) => {
            if (loan.status !== 'Returned') counts[loan.memberId] = (counts[loan.memberId] || 0) + 1
        })
        return counts
    }, [issued])

    const filtered = useMemo(() => {
        const needle = search.trim().toLowerCase()
        return members.filter((member) => {
            const role = member.role || member.memberType || ''
            if (role !== activeTab) return false
            if (status && (member.status || 'Active') !== status) return false
            if (!needle) return true
            return [member.name, member.admissionNumber, member.classSection, member.mobile, member.email]
                .some((value) => String(value || '').toLowerCase().includes(needle))
        })
    }, [members, activeTab, search, status])

    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
    const currentPage = Math.min(page, pageCount)
    const start = (currentPage - 1) * pageSize
    const rows = filtered.slice(start, start + pageSize)

    const clearFilters = () => {
        setSearch('')
        setStatus('')
        setPage(1)
    }

    const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

    const onRegister = async (event) => {
        event.preventDefault()
        if (saving) return
        setSaving(true)
        setNotice(null)
        const saved = await registerLibraryMember(form)
        setSaving(false)
        if (saved.success) {
            await reload()
            setNotice({ ok: true, message: saved.message })
            setActiveTab(form.role)
            setForm(EMPTY_FORM)
            setFormOpen(false)
        } else {
            setNotice({ ok: false, message: saved.message })
        }
    }

    return (
        <section>
            <div className='bg-white rounded-2xl shadow-md p-4'>
                <div className='flex justify-between md:items-center sm:items-stretch md:flex-row sm:flex-col flex-col gap-y-4'>
                    <button
                        type='button'
                        onClick={clearFilters}
                        className='bg-[#515DEF] text-white uppercase text-sm px-6 py-2 border border-[#515DEF] rounded-lg hover:opacity-90 transition-all duration-200 cursor-pointer'
                    >
                        Clear Filters
                    </button>
                    <button
                        type='button'
                        onClick={() => setFormOpen((open) => !open)}
                        className='bg-white text-[#515DEF] text-sm px-4 py-2 border border-[#515DEF] rounded-lg hover:bg-[#515DEF] hover:text-white transition-all duration-200 cursor-pointer flex items-center justify-center gap-x-2'
                    >
                        <UserPlus size={16} />
                        {formOpen ? 'Close' : 'Register Member'}
                    </button>
                </div>
                <div className='grid grid-cols-1 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:mt-8 mt-2'>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='member-search' className='text-base font-medium text-[#808080]'>Search</label>
                        <input
                            id='member-search'
                            type='text'
                            value={search}
                            onChange={(event) => { setSearch(event.target.value); setPage(1) }}
                            placeholder='Name, ID, class, mobile, email'
                            className='text-sm font-normal text-[#1E1E1E] border border-[#D9D9D9] rounded-md px-2 py-2 w-full'
                        />
                    </div>
                    <div className='flex flex-col gap-y-2'>
                        <label htmlFor='member-status' className='text-base font-medium text-[#808080]'>Status</label>
                        <select
                            id='member-status'
                            value={status}
                            onChange={(event) => { setStatus(event.target.value); setPage(1) }}
                            className='text-sm font-normal text-[#1E1E1E] border border-[#D9D9D9] rounded-md px-2 py-2 w-full'
                        >
                            <option value=''>All</option>
                            <option value='Active'>Active</option>
                            <option value='Inactive'>Inactive</option>
                            <option value='Suspended'>Suspended</option>
                        </select>
                    </div>
                </div>

                {formOpen && (
                    <form onSubmit={onRegister} className='mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t pt-4'>
                        <div className='flex flex-col gap-y-2'>
                            <label htmlFor='reg-name' className='text-base font-medium text-[#808080]'>Name *</label>
                            <input id='reg-name' required value={form.name} onChange={update('name')} className={fieldClass} />
                        </div>
                        <div className='flex flex-col gap-y-2'>
                            <label htmlFor='reg-role' className='text-base font-medium text-[#808080]'>Member Type *</label>
                            <select id='reg-role' value={form.role} onChange={update('role')} className={fieldClass}>
                                {TABS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                            </select>
                        </div>
                        <div className='flex flex-col gap-y-2'>
                            <label htmlFor='reg-id' className='text-base font-medium text-[#808080]'>Admission No / Employee ID</label>
                            <input id='reg-id' value={form.admissionNumber} onChange={update('admissionNumber')} className={fieldClass} />
                        </div>
                        <div className='flex flex-col gap-y-2'>
                            <label htmlFor='reg-group' className='text-base font-medium text-[#808080]'>Class & Section / Department / Designation</label>
                            <input id='reg-group' value={form.classSection} onChange={update('classSection')} className={fieldClass} />
                        </div>
                        <div className='flex flex-col gap-y-2'>
                            <label htmlFor='reg-mobile' className='text-base font-medium text-[#808080]'>Mobile Number</label>
                            <input id='reg-mobile' value={form.mobile} onChange={update('mobile')} className={fieldClass} />
                        </div>
                        <div className='flex flex-col gap-y-2'>
                            <label htmlFor='reg-email' className='text-base font-medium text-[#808080]'>Email</label>
                            <input id='reg-email' type='email' value={form.email} onChange={update('email')} className={fieldClass} />
                        </div>
                        <div className='sm:col-span-2 lg:col-span-3 flex justify-end'>
                            <button
                                type='submit'
                                disabled={saving}
                                className='bg-[#515DEF] text-white text-sm px-8 py-2 rounded-md hover:opacity-90 transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                            >
                                {saving ? 'Saving…' : 'Register Member'}
                            </button>
                        </div>
                    </form>
                )}
            </div>

            {loading && (
                <div role='status' className='mt-4 p-4 rounded-xl text-sm border bg-slate-50 text-slate-700 border-slate-200'>
                    Loading library members from the server…
                </div>
            )}
            {error && (
                <div role='alert' className='mt-4 p-4 rounded-xl text-sm flex items-center justify-between border bg-rose-50 text-rose-800 border-rose-200'>
                    <span className='font-medium'>{error}</span>
                    <button type='button' onClick={reload} className='font-bold underline'>Retry</button>
                </div>
            )}
            {notice && (
                <div
                    role={notice.ok ? 'status' : 'alert'}
                    className={`mt-4 p-4 rounded-xl text-sm font-medium border ${
                        notice.ok ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                >
                    {notice.message}
                </div>
            )}

            <div className='bg-white rounded-2xl shadow-md p-4 mt-8'>
                <div className='flex justify-between items-center sm:flex-row flex-col gap-y-2 mb-4'>
                    <h2 className='text-xl font-medium text-black'>Library Members</h2>
                    <div className='flex gap-x-2'>
                        <button
                            type='button'
                            onClick={() => setExportModal(true)}
                            className='bg-[#515DEF] text-white text-sm px-4 py-2 rounded-md hover:opacity-90 transition-all duration-200 cursor-pointer flex items-center gap-x-2'
                        >
                            <Download size={16} />
                            Export
                        </button>
                    </div>
                </div>
                <div className='flex gap-x-2 items-center my-2'>
                    <select
                        value={pageSize}
                        onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1) }}
                        className='px-2 py-1.5 bg-white text-[#515DEF] border border-[#515DEF] rounded-md'
                    >
                        {[10, 20, 30, 40, 50].map((size) => <option key={size} value={size}>{size}</option>)}
                    </select>
                    <span className='text-sm font-normal text-[#515DEF]'>Entries Per Page</span>
                </div>

                <div className='flex gap-4 overflow-x-auto no-scrollbar my-6'>
                    {TABS.map((item) => (
                        <button
                            key={item.id}
                            type='button'
                            onClick={() => { setActiveTab(item.id); setPage(1) }}
                            className={`whitespace-nowrap px-2 pb-1 text-sm md:text-lg font-medium cursor-pointer transition-all duration-200 ${activeTab === item.id
                                ? 'text-[#515DEF] border-b-2 border-[#515DEF] font-semibold'
                                : 'text-[#808080]'
                                }`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                <div className='relative overflow-x-auto'>
                    <table className='w-full text-sm text-left rtl:text-right'>
                        <thead className='text-xs bg-[#EDEEF5] whitespace-nowrap rounded-lg'>
                            <tr className='rounded-lg'>
                                <th className={`${thClass} rounded-s-lg`}>{tab.nameHeader}</th>
                                <th className={thClass}>{tab.idHeader}</th>
                                <th className={thClass}>{tab.groupHeader}</th>
                                <th className={thClass}>Mobile Number</th>
                                <th className={thClass}>Email</th>
                                <th className={thClass}>Status</th>
                                <th className={`${thClass} rounded-e-lg`}>Books Borrowed</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((member) => (
                                <tr key={member.id} className='border-b text-[#667085] border-[#f2f4f7] hover:bg-[#f2f4f7] rounded-lg'>
                                    <td className='px-2 py-4 rounded-s-lg'>{member.name}</td>
                                    <td className='px-2 py-4'>{member.admissionNumber || '—'}</td>
                                    <td className='px-2 py-4'>{member.classSection || '—'}</td>
                                    <td className='px-2 py-4'>{member.mobile || '—'}</td>
                                    <td className='px-2 py-4'>{member.email || '—'}</td>
                                    <td className='px-2 py-4'>{member.status || 'Active'}</td>
                                    <td className='px-2 py-4 rounded-e-lg'>{activeLoans[member.id] || 0}</td>
                                </tr>
                            ))}
                            {!loading && rows.length === 0 && (
                                <tr>
                                    <td colSpan={7} className='px-2 py-8 text-center text-[#808080]'>
                                        {members.length === 0
                                            ? 'No library members are registered yet. Use Register Member to add one.'
                                            : `No ${activeTab.toLowerCase()} members match the current filters.`}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className='flex justify-between items-center px-4 mt-4'>
                <p className='text-sm font-medium text-[#515DEF]'>
                    {filtered.length === 0
                        ? 'Showing 0 entries'
                        : `Showing ${start + 1} to ${start + rows.length} of ${filtered.length} entries`}
                </p>

                <div className='flex justify-center gap-x-2 flex-wrap'>
                    <button
                        type='button'
                        aria-label='Previous page'
                        disabled={currentPage <= 1}
                        onClick={() => setPage(currentPage - 1)}
                        className='size-8 flex justify-center items-center p-2 bg-white text-[#515DEF] border border-[#E2E8F0] hover:bg-[#515DEF] hover:text-white rounded-full cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <span className='size-8 flex justify-center items-center bg-[#EDEDF5] text-[#515DEF] border border-[#E2E8F0] rounded-full text-sm'>
                        {currentPage}
                    </span>
                    <button
                        type='button'
                        aria-label='Next page'
                        disabled={currentPage >= pageCount}
                        onClick={() => setPage(currentPage + 1)}
                        className='size-8 flex justify-center items-center p-2 bg-white text-[#515DEF] border border-[#E2E8F0] hover:bg-[#515DEF] hover:text-white rounded-full cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
                    >
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>

            <ExportModal exportModal={exportModal} setExportModal={setExportModal} />
        </section>
    )
}

export default MembersList
