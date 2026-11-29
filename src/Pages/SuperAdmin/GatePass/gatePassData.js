import { getStudentGatePasses } from '../../FrontOffice/GatePass/gatePassData.js'
import { getHostelGatePasses } from '../../FrontOffice/HostelGatePass/hostelGatePassData.js'
import { getMaterialGatePasses } from '../../FrontOffice/MaterialGatePass/materialGatePassData.js'
import {
    frontOfficeApiOn,
    hydrateFrontOfficeCollection,
    peekFrontOfficeCollection,
} from '../../FrontOffice/frontOfficeStore.js'

export const ROUTE_BASE = '/super-admin/gate-pass'

export const getGatePassRouteBase = () => {
    const path = typeof window !== 'undefined' ? String(window.location.pathname || '') : ''
    if (path.startsWith('/joint-director-assistant')) return '/joint-director-assistant/gate-pass'
    return ROUTE_BASE
}

export const PASS_CATEGORIES = ['Student', 'Hostel', 'Material']

export const statusBadgeColor = {
    Approved: 'bg-[#4CAF5033] text-[#4CAF50]',
    Pending: 'bg-[#FF980033] text-[#FF9800]',
    Rejected: 'bg-[#FF000033] text-[#FF0000]',
    'Partially Approved': 'bg-[#2196F333] text-[#2196F3]',
    'Checked Out': 'bg-[#2196F333] text-[#2196F3]',
    Returned: 'bg-[#4CAF5033] text-[#4CAF50]',
    Cancelled: 'bg-[#FF000033] text-[#FF0000]',
}

export const passCategoryBadgeColor = {
    Student: 'bg-[#515DEF33] text-[#515DEF]',
    Hostel: 'bg-[#9C27B033] text-[#9C27B0]',
    Material: 'bg-[#FF980033] text-[#FF9800]',
}

const getHostelApprovalStatus = (record) => {
    if (['Pending', 'Approved', 'Rejected'].includes(record?.approvalStatus)) {
        return record.approvalStatus
    }
    if (record?.parentApproval === 'Approved' || record?.parentApproval === 'Rejected') {
        return record.parentApproval
    }
    return record?.principalApproval
        || (record?.wardenApproval && record.wardenApproval !== 'Pending' ? record.wardenApproval : null)
        || 'Pending'
}

const toListItem = (record) => ({
    id: record.id,
    passCategory: record.passCategory,
    passId: record.passId ?? record.gatePassId ?? record.mgpNo,
    subjectName: record.studentName ?? record.driverName ?? '—',
    subjectDetail: record.classSection ?? record.vehicleNo ?? record.hostel ?? '—',
    date: record.date ?? record.outDate,
    status: record.status,
    createdBy: record.createdBy ?? 'Front Office',
    createdAt: record.createdAt ?? record.date ?? record.outDate,
    details: record,
})

export const hydrateAllGatePassesFromApi = async () => {
    if (frontOfficeApiOn()) {
        await Promise.all([
            hydrateFrontOfficeCollection('student-gate-passes'),
            hydrateFrontOfficeCollection('hostel-gate-passes'),
            hydrateFrontOfficeCollection('material-gate-passes'),
        ])
    }
    return getAllGatePasses()
}

export const getAllGatePasses = () => {
    const api = frontOfficeApiOn()
    const rawStudents = api ? peekFrontOfficeCollection('student-gate-passes') : getStudentGatePasses()
    const rawHostels = api ? peekFrontOfficeCollection('hostel-gate-passes') : getHostelGatePasses()
    const rawMaterials = api ? peekFrontOfficeCollection('material-gate-passes') : getMaterialGatePasses()

    const studentItems = rawStudents.map((record) =>
        toListItem({
            ...record,
            id: `student-${record.id}`,
            passCategory: 'Student',
            passId: record.gatePassId || record.passId || record.id,
            createdBy: record.createdBy || 'Front Office',
        }),
    )
    const hostelItems = rawHostels.map((record) =>
        toListItem({
            ...record,
            id: `hostel-${record.id}`,
            passCategory: 'Hostel',
            passId: record.gatePassId || record.id,
            status: record.status && record.status !== 'Pending' ? record.status : getHostelApprovalStatus(record),
        }),
    )
    const materialItems = rawMaterials.map((record) =>
        toListItem({
            ...record,
            id: `material-${record.id}`,
            passCategory: 'Material',
            passId: record.mgpNo || record.id,
        }),
    )

    return [...studentItems, ...hostelItems, ...materialItems].sort((a, b) => {
        const dateA = a.createdAt ?? a.date ?? ''
        const dateB = b.createdAt ?? b.date ?? ''
        return String(dateB).localeCompare(String(dateA))
    })
}

export const getGatePassById = (id) =>
    getAllGatePasses().find((record) => record.id === id) ?? null

export const filterGatePasses = (
    records,
    { search = '', status = '', passCategory = '', fromDate = null, toDate = null } = {},
) => {
    const query = search.trim().toLowerCase()

    return records.filter((record) => {
        if (passCategory && record.passCategory !== passCategory) return false
        if (status && record.status !== status) return false

        if (fromDate || toDate) {
            const raw = record.date || record.createdAt || ''
            const parts = String(raw).match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/)
            const itemDate = parts
                ? new Date(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1]))
                : (raw ? new Date(raw) : null)
            if (itemDate && !Number.isNaN(itemDate.getTime())) {
                const day = new Date(itemDate.getFullYear(), itemDate.getMonth(), itemDate.getDate())
                if (fromDate) {
                    const from = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate())
                    if (day < from) return false
                }
                if (toDate) {
                    const to = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate(), 23, 59, 59, 999)
                    if (day > to) return false
                }
            } else if (fromDate || toDate) {
                return false
            }
        }

        if (!query) return true

        const haystack = [
            record.passCategory,
            record.passId,
            record.subjectName,
            record.subjectDetail,
            record.status,
            record.createdBy,
        ]
            .join(' ')
            .toLowerCase()

        return haystack.includes(query)
    })
}

export const getGatePassStatusOptions = (records) =>
    [...new Set(records.map((record) => record.status).filter(Boolean))].sort()
