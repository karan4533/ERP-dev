import { CLASSES, SECTIONS, SUBJECTS } from '../AssignedClass/assignedClassData'
import {
    canUseAcademicsApi,
    listAcademicsCollectionApi,
    replaceAcademicsCollectionApi,
    stripAcademicsMeta,
} from '../../../services/academicsApi'
import { REPLACE_BLOCKED_MESSAGE } from '../../../services/campusLoadGuard'
import { newExtraClassId, normalizeExtraClass } from './extraClassRules'

export { CLASSES, SECTIONS, SUBJECTS }

export {
    EXTRA_CLASS_REQUIRED_FIELDS,
    formatExtraClassDate,
    getExtraClassValidationError,
    newExtraClassId,
    normalizeExtraClass,
} from './extraClassRules'

export const VENUES = [
    'Room 204 — Science Block',
    'Room 112 — Main Building',
    'Computer Lab — Block B',
    'Seminar Hall — Admin Wing',
    'Library Conference Room',
]

// Demo rows, used only when the academics API is off (browser-only mode).
export const EXTRA_CLASSES = [
    {
        id: 'EC-1001',
        extraClassId: 'EC-1001',
        subject: 'Mathematics',
        className: '10',
        section: 'A',
        classSection: '10-A',
        topic: 'Quadratic Equations — Problem Solving',
        date: '12-06-2026',
        startTime: '03:30 PM',
        endTime: '04:30 PM',
        venue: 'Room 204 — Science Block',
        reason: 'Board exam preparation for weak performers',
    },
    {
        id: 'EC-1002',
        extraClassId: 'EC-1002',
        subject: 'Mathematics',
        className: '10',
        section: 'B',
        classSection: '10-B',
        topic: 'Trigonometry — Identity Proofs',
        date: '14-06-2026',
        startTime: '04:00 PM',
        endTime: '05:00 PM',
        venue: 'Room 112 — Main Building',
        reason: 'Revision before unit test',
    },
    {
        id: 'EC-1003',
        extraClassId: 'EC-1003',
        subject: 'Mathematics',
        className: '9',
        section: 'A',
        classSection: '9-A',
        topic: 'Algebra — Factorisation Techniques',
        date: '16-06-2026',
        startTime: '03:00 PM',
        endTime: '04:00 PM',
        venue: 'Room 204 — Science Block',
        reason: 'Catch-up session after sports day holiday',
    },
    {
        id: 'EC-1004',
        extraClassId: 'EC-1004',
        subject: 'Mathematics',
        className: '11',
        section: 'A',
        classSection: '11-A',
        topic: 'Calculus — Limits & Continuity',
        date: '18-06-2026',
        startTime: '02:30 PM',
        endTime: '03:45 PM',
        venue: 'Seminar Hall — Admin Wing',
        reason: 'Advanced learners enrichment session',
    },
    {
        id: 'EC-1005',
        extraClassId: 'EC-1005',
        subject: 'Mathematics',
        className: '10',
        section: 'A',
        classSection: '10-A',
        topic: 'Statistics — Mean, Median & Mode',
        date: '20-06-2026',
        startTime: '03:30 PM',
        endTime: '04:30 PM',
        venue: 'Computer Lab — Block B',
        reason: 'Practical worksheet completion',
    },
]

const COLLECTION = 'extra-classes'
const STORAGE_KEY = 'school-erp-extra-classes-v1'
export const EXTRA_CLASSES_UPDATED_EVENT = 'schoolerp-extra-classes-updated'

let apiMemory = null
let loaded = false

const emitUpdated = () => {
    try {
        window.dispatchEvent(new CustomEvent(EXTRA_CLASSES_UPDATED_EVENT))
    } catch {
        /* ignore */
    }
}

const cleanList = (rows) => (Array.isArray(rows) ? rows.map(stripAcademicsMeta) : [])

const normalizeList = (rows) =>
    cleanList(rows)
        .map(normalizeExtraClass)
        .filter((item) => item.id)

const purgeBrowserCopies = () => {
    try {
        localStorage.removeItem(STORAGE_KEY)
        sessionStorage.removeItem(STORAGE_KEY)
    } catch {
        /* ignore */
    }
}

const readBrowserCopy = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (stored) {
            const parsed = JSON.parse(stored)
            if (Array.isArray(parsed) && parsed.length > 0) return normalizeList(parsed)
        }
    } catch {
        /* ignore */
    }
    return normalizeList(EXTRA_CLASSES)
}

/** Subscribe to list changes (server refresh, save, status change). Returns an unsubscribe function. */
export const subscribeExtraClasses = (listener) => {
    window.addEventListener(EXTRA_CLASSES_UPDATED_EVENT, listener)
    return () => window.removeEventListener(EXTRA_CLASSES_UPDATED_EVENT, listener)
}

/** Loads the campus list from the server. Resolves false when the API is off; rejects when the load fails. */
export const hydrateExtraClassesFromApi = async () => {
    if (!canUseAcademicsApi()) return false
    const rows = await listAcademicsCollectionApi(COLLECTION)
    apiMemory = normalizeList(rows)
    loaded = true
    purgeBrowserCopies()
    emitUpdated()
    return true
}

export const getExtraClasses = () => {
    if (canUseAcademicsApi()) {
        return Array.isArray(apiMemory) ? apiMemory.map((item) => ({ ...item })) : []
    }
    return readBrowserCopy()
}

export const getExtraClassById = (id) => {
    const key = String(id || '')
    return getExtraClasses().find((item) => item.id === key) ?? null
}

const saveAll = async (records) => {
    const list = normalizeList(records)
    if (!canUseAcademicsApi()) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
        } catch {
            /* ignore */
        }
        emitUpdated()
        return list
    }
    // A whole-list save before the server copy is loaded could overwrite campus rows, so it is refused.
    if (!loaded) throw new Error(REPLACE_BLOCKED_MESSAGE)
    const previous = apiMemory
    apiMemory = list
    emitUpdated()
    try {
        const rows = await replaceAcademicsCollectionApi(COLLECTION, cleanList(list))
        apiMemory = normalizeList(rows)
        emitUpdated()
        return apiMemory.map((item) => ({ ...item }))
    } catch (error) {
        apiMemory = previous
        emitUpdated()
        throw error
    }
}

/** Creates an extended class. Resolves with the saved record; rejects with the server message on failure. */
export const createExtraClass = async (input) => {
    const id = newExtraClassId()
    const record = normalizeExtraClass({
        ...input,
        id,
        extraClassId: id,
        status: 'Scheduled',
        sessionNotes: '',
    })
    const list = await saveAll([record, ...getExtraClasses()])
    return list.find((item) => item.id === id) ?? record
}

/** Marks an extended class as conducted with session notes. Resolves with the refreshed list. */
export const updateExtraClassStatus = async (id, status, notes = '') => {
    const key = String(id || '')
    const list = getExtraClasses()
    if (!list.some((item) => item.id === key)) {
        throw new Error('Extended class not found. Refresh the list and try again.')
    }
    const updated = list.map((item) =>
        item.id === key ? { ...item, status, sessionNotes: notes } : item
    )
    return saveAll(updated)
}
