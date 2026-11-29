import { ensureCampusSeed, saveCampusJson, hydrateCampusKey, usesCampusApiForKey } from '../../../services/campusJsonStore.js'
export const SEVERITY_OPTIONS = ['Low', 'Medium', 'High', 'Critical']

export const FINDING_STATUSES = ['Open', 'In Progress', 'Closed']

export const COMPLIANCE_STATUSES = ['Pending', 'Complied', 'Overdue']

export const DEPARTMENTS = [
    'Operations',
    'HR',
    'Academic',
    'Finance',
    'Transport',
    'IT Support',
    'Canteen',
    'Housekeeping',
    'Stationery Store',
]

const DEFAULT_FINDINGS = [
    {
        id: 'FND-2026-041',
        auditId: 'AUD-2026-021',
        department: 'IT Support',
        title: 'Network switch failure — Block C labs offline',
        severity: 'Critical',
        responsiblePerson: 'Karthik Rajan',
        dueDate: '12-06-2026',
        status: 'In Progress',
        complianceStatus: 'Overdue',
        observation:
            'Core switch in Block C server rack experienced intermittent port failures affecting 42 lab terminals during practical examination scheduling.',
        correctiveAction:
            'Replace faulty core switch with hot standby unit and verify redundant uplink failover within 48 hours.',
        actionTaken:
            'Temporary patch cable routed to secondary rack switch restoring 24 systems. Replacement managed switch ordered from approved vendor.',
        closureNotes: 'Pending arrival and installation of replacement Cisco Catalyst switch (ETA 14-06-2026).',
        raisedDate: '08-06-2026',
        auditTitle: 'IT Infrastructure & Lab Readiness Audit',
    },
    {
        id: 'FND-2026-038',
        auditId: 'AUD-2026-021',
        department: 'Finance',
        title: 'Unreconciled fee portal settlement batch',
        severity: 'High',
        responsiblePerson: 'Suresh Menon',
        dueDate: '14-06-2026',
        status: 'Open',
        complianceStatus: 'Overdue',
        observation:
            'Three UPI fee settlement batches totaling ₹1,42,500 remained unmatched between payment gateway statement and daily ERP cashbook.',
        correctiveAction:
            'Reconcile gateway settlement IDs with ERP receipt ledger and implement automated daily settlement check.',
        actionTaken: 'Account Assistant assigned to trace settlement batch references with payment gateway support.',
        closureNotes: 'Awaiting bank settlement confirmation log from payment processor.',
        raisedDate: '09-06-2026',
        auditTitle: 'Quarterly Fee Collection Reconciliation',
    },
    {
        id: 'FND-2026-035',
        auditId: 'AUD-2026-019',
        department: 'Stationery Store',
        title: 'Reorder threshold breach on A4 paper stock',
        severity: 'Medium',
        responsiblePerson: 'Vignesh Kumar',
        dueDate: '16-06-2026',
        status: 'In Progress',
        complianceStatus: 'Pending',
        observation:
            'A4 paper inventory dropped to 8 reams against minimum reorder buffer of 20 reams ahead of unit test printing schedule.',
        correctiveAction:
            'Issue emergency purchase order for 100 reams and update automated low-stock notification threshold.',
        actionTaken: 'Purchase request PR-2026-118 raised and approved by Finance. Delivery expected in 2 working days.',
        closureNotes: 'Stock receipt verification scheduled upon vendor delivery.',
        raisedDate: '10-06-2026',
        auditTitle: 'Store Inventory & Stock Control Audit',
    },
    {
        id: 'FND-2026-032',
        auditId: 'AUD-2026-018',
        department: 'Housekeeping',
        title: 'Sanitization log gaps in senior block restrooms',
        severity: 'Medium',
        responsiblePerson: 'Lakshmi Devi',
        dueDate: '15-06-2026',
        status: 'Closed',
        complianceStatus: 'Complied',
        observation:
            'Afternoon shift sanitization sign-off sheets were missing for 3 consecutive days in Block B ground floor restrooms.',
        correctiveAction:
            'Conduct shift supervisor briefing and institute mandatory QR/register sign-off verification twice daily.',
        actionTaken:
            'Floor supervisor briefed all shift staff on 06-06-2026. Digital checklist sign-off enforced from 07-06-2026.',
        closureNotes: 'Verified 5 consecutive days of complete inspection logs. Compliance confirmed.',
        raisedDate: '05-06-2026',
        auditTitle: 'Campus Hygiene & Sanitation Process Review',
    },
    {
        id: 'FND-2026-029',
        auditId: 'AUD-2026-017',
        department: 'Transport',
        title: 'Expired first-aid kit items on Route 4 bus',
        severity: 'High',
        responsiblePerson: 'Murugan Pillai',
        dueDate: '11-06-2026',
        status: 'Closed',
        complianceStatus: 'Complied',
        observation:
            'First-aid box inspection on TN-58-AB-4412 found expired antiseptic solution and missing sterile gauze packs.',
        correctiveAction:
            'Replace complete first-aid kit on Route 4 bus and inspect all remaining 11 fleet buses immediately.',
        actionTaken: 'All 12 school buses inspected and restocked with fresh first-aid kits on 10-06-2026.',
        closureNotes: 'Photographic and inventory receipt verification completed by Transport Manager.',
        raisedDate: '07-06-2026',
        auditTitle: 'Fleet Safety & Statutory Readiness Audit',
    },
    {
        id: 'FND-2026-024',
        auditId: 'AUD-2026-015',
        department: 'Academic',
        title: 'Delayed moderation sign-off on Grade 10 unit test marks',
        severity: 'Low',
        responsiblePerson: 'Anitha Krishnan',
        dueDate: '20-06-2026',
        status: 'Closed',
        complianceStatus: 'Complied',
        observation:
            'Three answer scripts showed mark totaling discrepancies between physical sheets and entered mark register prior to moderation.',
        correctiveAction:
            'Re-verify mark totals across all Grade 10 sections and mandate dual-check sign-off by Subject Coordinator.',
        actionTaken: 'All 3 discrepancies corrected in ERP on 04-06-2026. HOD verification completed same day.',
        closureNotes: 'Closed on 05-06-2026 with signed moderation reconciliation sheet on file.',
        raisedDate: '03-06-2026',
        auditTitle: 'Academic Assessment Quality Review',
    },
    {
        id: 'FND-2026-021',
        auditId: 'AUD-2026-016',
        department: 'HR',
        title: 'Missing leave policy acknowledgment forms',
        severity: 'Medium',
        responsiblePerson: 'HR Coordinator',
        dueDate: '22-06-2026',
        status: 'In Progress',
        complianceStatus: 'Pending',
        observation:
            '12 non-teaching staff files missing signed leave policy acknowledgment forms as required by HR compliance checklist.',
        correctiveAction:
            'Collect signed acknowledgment forms from all affected staff and update personnel files within audit timeline.',
        actionTaken: 'HR circulated reminder on 19-06-2026. 8 of 12 forms collected and filed.',
        closureNotes: '4 outstanding forms pending collection from contract staff on leave.',
        raisedDate: '18-06-2026',
        auditTitle: 'Staff Attendance & HR Compliance',
    },
    {
        id: 'FND-2026-018',
        auditId: 'AUD-2026-019',
        department: 'Canteen',
        title: 'Incomplete kitchen hygiene checklist',
        severity: 'Low',
        responsiblePerson: 'Kitchen Supervisor',
        dueDate: '17-06-2026',
        status: 'Open',
        complianceStatus: 'Pending',
        observation:
            'Daily kitchen hygiene checklist incomplete for 4 of 7 days in the current audit week.',
        correctiveAction:
            'Reinstate daily checklist completion with supervisor sign-off and weekly audit spot checks.',
        actionTaken: 'Checklist template updated with mandatory end-of-shift sign-off field. Training reminder issued to kitchen staff.',
        closureNotes: 'Monitoring daily completion from 12-06-2026 onward.',
        raisedDate: '12-06-2026',
        auditTitle: 'Canteen Food Safety Process Audit',
    },
]

export const getFindingById = (id) => getFindings().find((item) => item.id === id) ?? null

export const severityBadgeColor = {
    Low: 'bg-[#66708533] text-[#667085]',
    Medium: 'bg-[#2196F333] text-[#2196F3]',
    High: 'bg-[#FF980033] text-[#FF9800]',
    Critical: 'bg-[#FF000033] text-[#FF0000]',
}

export const statusBadgeColor = {
    Open: 'bg-[#FF980033] text-[#FF9800]',
    'In Progress': 'bg-[#515DEF33] text-[#515DEF]',
    Closed: 'bg-[#4CAF5033] text-[#4CAF50]',
}

export const complianceBadgeColor = {
    Pending: 'bg-[#FF980033] text-[#FF9800]',
    Complied: 'bg-[#4CAF5033] text-[#4CAF50]',
    Overdue: 'bg-[#FF000033] text-[#FF0000]',
}

export const FINDINGS_STORAGE_KEY = 'schoolerp-jd-audit-findings-v1'
export function getFindings() {
    // Never auto-seed DEFAULT_FINDINGS into the UI — empty until real rows / hydrate.
    return ensureCampusSeed('schoolerp-jd-audit-findings-v1', [])
}
export function saveFindings(rows) {
    return saveCampusJson('schoolerp-jd-audit-findings-v1', rows)
}
export function hydrateFindingsFromApi() {
    if (!usesCampusApiForKey('schoolerp-jd-audit-findings-v1')) return Promise.resolve(false)
    return hydrateCampusKey('schoolerp-jd-audit-findings-v1', [])
}
/** @deprecated Use getFindings() after hydrate — constant was the old mock seed. */
export const FINDINGS = []
