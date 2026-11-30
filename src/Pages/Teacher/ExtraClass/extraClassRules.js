// Pure helpers for extended classes (no imports, so they can be unit tested without the app runtime).

export const EXTRA_CLASS_REQUIRED_FIELDS = [
    ['subject', 'Subject'],
    ['className', 'Class'],
    ['section', 'Section'],
    ['topic', 'Topic'],
    ['date', 'Date'],
    ['startTime', 'Start time'],
    ['endTime', 'End time'],
    ['venue', 'Venue'],
]

/** DOM id shared by the form and the page's Save button (button `form` attribute). */
export const EXTRA_CLASS_FORM_ID = 'extra-class-form'

const text = (value) => String(value ?? '').trim()

export const buildExtraClassSection = (className, section) => {
    const cls = text(className)
    const sec = text(section)
    return cls && sec ? `${cls}-${sec}` : cls || sec
}

/** Local calendar date as DD-MM-YYYY (never toISOString, which shifts by a day in some time zones). */
export const formatExtraClassDate = (date) => {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    return `${day}-${month}-${date.getFullYear()}`
}

/** Returns a user-facing message for the first missing required field, or '' when the form is complete. */
export const getExtraClassValidationError = (values) => {
    const missing = EXTRA_CLASS_REQUIRED_FIELDS
        .filter(([key]) => !text(values?.[key]))
        .map(([, label]) => label)
    if (missing.length === 0) return ''
    return `Please fill in: ${missing.join(', ')}.`
}

export const normalizeExtraClass = (raw) => {
    const id = text(raw?.id) || text(raw?.extraClassId)
    const className = text(raw?.className)
    const section = text(raw?.section)
    return {
        ...raw,
        id,
        extraClassId: text(raw?.extraClassId) || id,
        subject: text(raw?.subject),
        className,
        section,
        classSection: buildExtraClassSection(className, section),
        topic: text(raw?.topic),
        date: text(raw?.date),
        startTime: text(raw?.startTime),
        endTime: text(raw?.endTime),
        venue: text(raw?.venue),
        reason: text(raw?.reason),
        status: text(raw?.status) || 'Scheduled',
        sessionNotes: text(raw?.sessionNotes),
    }
}

/**
 * Unique id for a new extended class. It must not depend on the visible list: teachers only
 * receive their own rows, so a counter could collide with a row the server keeps out of scope.
 */
export const newExtraClassId = () => {
    const random = globalThis.crypto?.randomUUID?.().replace(/-/g, '')
        ?? `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`
    return `EC-${random.slice(0, 8).toUpperCase()}`
}
