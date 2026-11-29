import {
    getCampusLoadState,
    hydrateCampusKey,
    loadCampusJson,
    persistCampusJson,
    usesCampusApiForKey,
} from '../../services/campusJsonStore.js'
import { LOAD_STATUS } from '../../services/campusLoadGuard.js'
import { issueLibraryBookApi, returnLibraryBookApi } from '../../services/opsApi.js'

const STORAGE_ISSUED_KEY = 'schoolerp-library-issued-books'
const STORAGE_REQUESTS_KEY = 'schoolerp-library-book-requests'
const STORAGE_CATALOG_KEY = 'schoolerp-library-catalog-books'

export const BORROWING_RULES = {
    Student: { maxBooks: 1, loanPeriodDays: 14, finePerDay: 5 },
    Staff: { maxBooks: 5, loanPeriodDays: 30, finePerDay: 2 },
    Teacher: { maxBooks: 5, loanPeriodDays: 30, finePerDay: 2 },
    Coordinator: { maxBooks: 5, loanPeriodDays: 30, finePerDay: 2 },
}

export const CATALOG_BOOKS = [
    {
        id: 'BK-1001',
        title: 'Concepts of Physics (Vol 1)',
        author: 'H.C. Verma',
        isbn: '978-8177091877',
        publisher: 'Bharati Bhawan',
        category: 'Science',
        shelf: 'Rack A-04',
        totalCopies: 12,
        availableCopies: 8,
        price: 450
    },
    {
        id: 'BK-1002',
        title: 'Higher Engineering Mathematics',
        author: 'B.S. Grewal',
        isbn: '978-8193328491',
        publisher: 'Khanna Publishers',
        category: 'Mathematics',
        shelf: 'Rack M-02',
        totalCopies: 15,
        availableCopies: 6,
        price: 680
    },
    {
        id: 'BK-1003',
        title: 'A Brief History of Time',
        author: 'Stephen Hawking',
        isbn: '978-0553380163',
        publisher: 'Bantam Books',
        category: 'Science / Cosmology',
        shelf: 'Rack G-01',
        totalCopies: 8,
        availableCopies: 5,
        price: 399
    },
    {
        id: 'BK-1004',
        title: 'Wings of Fire: An Autobiography',
        author: 'Dr. A.P.J. Abdul Kalam',
        isbn: '978-8173711466',
        publisher: 'Universities Press',
        category: 'Biography',
        shelf: 'Rack B-03',
        totalCopies: 10,
        availableCopies: 3,
        price: 295
    },
    {
        id: 'BK-1005',
        title: 'Computer Science with Python (Class 12)',
        author: 'Sumita Arora',
        isbn: '978-9389332156',
        publisher: 'Dhanpat Rai & Co.',
        category: 'Computer Science',
        shelf: 'Rack CS-01',
        totalCopies: 20,
        availableCopies: 14,
        price: 520
    },
    {
        id: 'BK-1006',
        title: 'Oxford Advanced Learner Dictionary (10th Ed)',
        author: 'A.S. Hornby',
        isbn: '978-0194798792',
        publisher: 'Oxford University Press',
        category: 'Languages & Reference',
        shelf: 'Rack R-01',
        totalCopies: 6,
        availableCopies: 4,
        price: 850
    },
    {
        id: 'BK-1007',
        title: 'To Kill a Mockingbird',
        author: 'Harper Lee',
        isbn: '978-0060935467',
        publisher: 'Harper Perennial',
        category: 'English Literature',
        shelf: 'Rack L-02',
        totalCopies: 9,
        availableCopies: 2,
        price: 350
    }
]

export const REGISTERED_MEMBERS = [
    {
        id: 'STU-2024-1042',
        name: 'Aarav Sharma',
        memberType: 'Student',
        role: 'Student',
        classSection: 'Class 10-A',
        admissionNumber: 'ADM-2024-1042',
        email: 'aarav.sharma@school.edu',
        currentlyBorrowedCount: 0,
        maxBorrowLimit: 1
    },
    {
        id: 'STU-2024-1087',
        name: 'Diya Nair',
        memberType: 'Student',
        role: 'Student',
        classSection: 'Class 10-A',
        admissionNumber: 'ADM-2024-1087',
        email: 'diya.nair@school.edu',
        currentlyBorrowedCount: 1,
        maxBorrowLimit: 1
    },
    {
        id: 'STU-2024-1156',
        name: 'Rohan Verma',
        memberType: 'Student',
        role: 'Student',
        classSection: 'Class 10-A',
        admissionNumber: 'ADM-2024-1156',
        email: 'rohan.verma@school.edu',
        currentlyBorrowedCount: 0,
        maxBorrowLimit: 1
    },
    {
        id: 'TEA-1001',
        name: 'Anita Verma',
        memberType: 'Staff',
        role: 'Teacher',
        classSection: 'Mathematics Dept',
        admissionNumber: 'TEA-1001',
        email: 'anita.verma@school.edu',
        currentlyBorrowedCount: 2,
        maxBorrowLimit: 5
    },
    {
        id: 'TEA-1002',
        name: 'Dr. Subramanian',
        memberType: 'Staff',
        role: 'Teacher',
        classSection: 'Physics Dept',
        admissionNumber: 'TEA-1002',
        email: 'subramanian@school.edu',
        currentlyBorrowedCount: 5,
        maxBorrowLimit: 5
    },
    {
        id: 'COORD-2001',
        name: 'Priya Nair',
        memberType: 'Staff',
        role: 'Coordinator',
        classSection: 'Secondary Wing',
        admissionNumber: 'COORD-2001',
        email: 'priya.nair@school.edu',
        currentlyBorrowedCount: 1,
        maxBorrowLimit: 5
    }
]

export const INITIAL_ISSUED_BOOKS = [
    {
        id: 'ISS-201',
        bookId: 'BK-1001',
        bookTitle: 'Concepts of Physics (Vol 1)',
        author: 'H.C. Verma',
        memberId: 'STU-2024-1087',
        memberName: 'Diya Nair',
        memberType: 'Student',
        admissionNumber: 'ADM-2024-1087',
        issuedDate: '15-03-2026',
        dueDate: '29-03-2026',
        returnDate: null,
        status: 'Overdue',
        daysOverdue: 8,
        lateFee: 40,
        returnComment: 'Book renewal requested'
    },
    {
        id: 'ISS-202',
        bookId: 'BK-1002',
        bookTitle: 'Higher Engineering Mathematics',
        author: 'B.S. Grewal',
        memberId: 'TEA-1001',
        memberName: 'Anita Verma',
        memberType: 'Staff',
        admissionNumber: 'TEA-1001',
        issuedDate: '20-03-2026',
        dueDate: '20-04-2026',
        returnDate: null,
        status: 'Issued',
        daysOverdue: 0,
        lateFee: 0,
        returnComment: 'In active use for Class 10/12 syllabus'
    },
    {
        id: 'ISS-203',
        bookId: 'BK-1005',
        bookTitle: 'Computer Science with Python (Class 12)',
        author: 'Sumita Arora',
        memberId: 'TEA-1001',
        memberName: 'Anita Verma',
        memberType: 'Staff',
        admissionNumber: 'TEA-1001',
        issuedDate: '22-03-2026',
        dueDate: '22-04-2026',
        returnDate: null,
        status: 'Issued',
        daysOverdue: 0,
        lateFee: 0,
        returnComment: 'Practical reference'
    },
    {
        id: 'ISS-204',
        bookId: 'BK-1004',
        bookTitle: 'Wings of Fire: An Autobiography',
        author: 'Dr. A.P.J. Abdul Kalam',
        memberId: 'COORD-2001',
        memberName: 'Priya Nair',
        memberType: 'Staff',
        admissionNumber: 'COORD-2001',
        issuedDate: '01-03-2026',
        dueDate: '31-03-2026',
        returnDate: '28-03-2026',
        status: 'Returned',
        daysOverdue: 0,
        lateFee: 0,
        returnComment: 'Returned in excellent condition'
    }
]

export const INITIAL_BOOK_REQUESTS = [
    {
        id: 'REQ-101',
        title: 'Ignited Minds: Unleashing the Power Within India',
        author: 'Dr. A.P.J. Abdul Kalam',
        isbn: '978-0143424123',
        category: 'Inspirational / Science',
        requestedBy: 'Anita Verma',
        requestedByRole: 'Teacher',
        memberId: 'TEA-1001',
        requestDate: '02-04-2026',
        reason: 'Required for Student Reading Club & Morning Assembly inspiration',
        status: 'Pending Review',
        librarianRemarks: ''
    },
    {
        id: 'REQ-102',
        title: 'NCERT Exemplar Problems - Mathematics Class 10',
        author: 'NCERT Editorial',
        isbn: '978-9352920251',
        category: 'Mathematics',
        requestedBy: 'Aarav Sharma',
        requestedByRole: 'Student',
        memberId: 'STU-2024-1042',
        requestDate: '04-04-2026',
        reason: 'Preparation for National Talent Search Examination (NTSE)',
        status: 'Approved & Reserved',
        librarianRemarks: 'Copy ordered from central distributor; arriving next Tuesday.'
    },
    {
        id: 'REQ-103',
        title: 'Cosmos',
        author: 'Carl Sagan',
        isbn: '978-0345539434',
        category: 'Science / Astronomy',
        requestedBy: 'Dr. Subramanian',
        requestedByRole: 'Teacher',
        memberId: 'TEA-1002',
        requestDate: '28-03-2026',
        reason: 'Reference for Astronomy and Space Science Club members',
        status: 'Ready for Pickup',
        librarianRemarks: 'Procured 2 copies; available at Circulation Counter Shelf 1.'
    }
]

/* ---------------------------------------------------------------------------
 * Storage
 *
 * Signed in (API reachable): every read and write goes to PostgreSQL, through
 * the campus collections (books, members, book requests) and the /library
 * workflow endpoints (issue and return). The server enforces availability and
 * the borrowing limit.
 *
 * Not signed in (unit tests, offline development): the original browser-storage
 * path is used. It is never used for a signed-in user.
 * ------------------------------------------------------------------------- */
export const BOOKS_KEY = 'schoolerp-library-books-v1'
export const ISSUES_KEY = 'schoolerp-library-issues-v1'
export const MEMBERS_KEY = 'schoolerp-library-members-v1'
export const REQUESTS_KEY = 'schoolerp-library-book-requests-v1'
const API_KEYS = [BOOKS_KEY, ISSUES_KEY, MEMBERS_KEY, REQUESTS_KEY]

export const libraryApiMode = () => usesCampusApiForKey(BOOKS_KEY)

const num = (value, fallback = 0) => {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : fallback
}
const pad = (value) => String(value).padStart(2, '0')
const ruleFor = (type) => (/student/i.test(String(type || '')) ? BORROWING_RULES.Student : BORROWING_RULES.Staff)

/** Accepts ISO (yyyy-mm-dd) or dd/mm/yyyy or dd-mm-yyyy and returns a local Date, or null. */
const parseDate = (value) => {
    if (!value) return null
    const text = String(value).trim()
    let match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text)
    if (match) return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]))
    return null
}
const toIsoDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const toDisplayDate = (value) => {
    const date = parseDate(value)
    return date ? `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}` : String(value || '')
}
const newId = (prefix) => `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`

const normalizeBook = (row) => {
    const available = num(row.available ?? row.availableCopies, num(row.totalCopies ?? row.total ?? row.copies, 0))
    const total = num(row.totalCopies ?? row.total ?? row.copies, available)
    return {
        ...row,
        id: String(row.id),
        title: row.title || '',
        author: row.author || '',
        isbn: row.isbn || '',
        publisher: row.publisher || '',
        category: row.category || '',
        shelf: row.shelf || '',
        totalCopies: Math.max(total, available),
        availableCopies: available,
    }
}
// The server's issue/return endpoints read and update `available`; keep it in step with the UI field.
const toBackendBook = (book) => ({ ...book, available: num(book.availableCopies), total: num(book.totalCopies), copies: num(book.totalCopies) })

const normalizeMember = (row) => {
    const role = row.role || row.memberType || 'Student'
    return {
        ...row,
        id: String(row.id),
        name: row.name || row.studentName || row.memberName || '',
        memberType: row.memberType || role,
        role,
        classSection: row.classSection || '',
        admissionNumber: row.admissionNumber || row.membershipNo || '',
        mobile: row.mobile || '',
        email: row.email || '',
        status: row.status || 'Active',
        currentlyBorrowedCount: num(row.booksIssued ?? row.currentlyBorrowedCount),
        maxBorrowLimit: ruleFor(role).maxBooks,
    }
}

const normalizeIssue = (row) => {
    const memberType = row.memberType || row.memberRole || 'Student'
    const open = row.status !== 'Returned'
    const due = parseDate(row.dueDate)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const late = open && due ? Math.max(0, Math.floor((today - due) / 86400000)) : 0
    // Loans created by the server carry ids only; fill author and admission number from the book and member rows.
    const book = apiRows(BOOKS_KEY).find((item) => String(item.id) === String(row.bookId))
    const member = apiRows(MEMBERS_KEY).find((item) => String(item.id) === String(row.memberId))
    return {
        ...row,
        id: String(row.id),
        bookId: row.bookId || '',
        bookTitle: row.bookTitle || '',
        author: row.author || book?.author || '',
        memberId: row.memberId || '',
        memberName: row.memberName || row.studentName || '',
        memberType,
        admissionNumber: row.admissionNumber || member?.admissionNumber || '',
        issuedDate: toDisplayDate(row.issuedDate || row.issueDate),
        dueDate: toDisplayDate(row.dueDate),
        returnDate: row.returnDate ? toDisplayDate(row.returnDate) : null,
        status: open ? (late > 0 ? 'Overdue' : 'Issued') : 'Returned',
        daysOverdue: late,
        lateFee: late * ruleFor(memberType).finePerDay,
        returnComment: row.returnComment || '',
    }
}

const normalizeRequest = (row) => ({
    ...row,
    id: String(row.id),
    title: row.title || '',
    author: row.author || '',
    isbn: row.isbn || '',
    category: row.category || 'General',
    requestedBy: row.requestedBy || '',
    requestedByRole: row.requestedByRole || '',
    memberId: row.memberId || '',
    requestDate: row.requestDate || '',
    reason: row.reason || '',
    status: row.status || 'Pending Review',
    librarianRemarks: row.librarianRemarks || '',
})

const apiRows = (key) => {
    const rows = loadCampusJson(key, [])
    return Array.isArray(rows) ? rows.filter((row) => row && typeof row === 'object' && row.id) : []
}

/** Pull books, loans, members and requests from PostgreSQL. Throws when any of them cannot be loaded. */
export const hydrateLibraryFromApi = async () => {
    if (!libraryApiMode()) return false
    await Promise.all(API_KEYS.map((key) => hydrateCampusKey(key, [])))
    const failed = API_KEYS.map((key) => getCampusLoadState(key)).find((state) => state.status === LOAD_STATUS.FAILED)
    if (failed) throw new Error(failed.error || 'Library data could not be loaded from the server.')
    return true
}

const savedOk = (result, fallback) =>
    result && result.success ? { success: true } : { success: false, message: result?.message || fallback }

/** Re-read one collection from the server, apply `change` to the fresh rows, then save the list. */
const changeCollection = async (key, change, failure) => {
    try {
        await hydrateCampusKey(key, [])
        const state = getCampusLoadState(key)
        if (state.status === LOAD_STATUS.FAILED) return { success: false, message: state.error || failure }
        const next = change(apiRows(key))
        if (next && next.error) return { success: false, message: next.error }
        return savedOk(await persistCampusJson(key, next.rows), failure)
    } catch (error) {
        return { success: false, message: error?.message || failure }
    }
}

const localLoad = (storageKey, seed) => {
    try {
        const stored = localStorage.getItem(storageKey)
        if (stored) return JSON.parse(stored)
    } catch {
        /* ignore */
    }
    return seed
}
const localSave = (storageKey, records) => {
    localStorage.setItem(storageKey, JSON.stringify(records))
}

export const getCatalogBooks = () =>
    libraryApiMode() ? apiRows(BOOKS_KEY).map(normalizeBook) : localLoad(STORAGE_CATALOG_KEY, CATALOG_BOOKS)

export const saveCatalogBooks = (records) => {
    if (libraryApiMode()) return persistCampusJson(BOOKS_KEY, records.map(toBackendBook))
    localSave(STORAGE_CATALOG_KEY, records)
    return true
}

export const getIssuedBooks = () =>
    libraryApiMode() ? apiRows(ISSUES_KEY).map(normalizeIssue) : localLoad(STORAGE_ISSUED_KEY, INITIAL_ISSUED_BOOKS)

export const saveIssuedBooks = (records) => {
    if (libraryApiMode()) {
        // Loans are created and closed only by the server (issue / return), never edited as a list.
        return Promise.resolve({ success: false, message: 'Loans change only by issuing or returning a book.' })
    }
    localSave(STORAGE_ISSUED_KEY, records)
    return true
}

export const getBookRequests = () =>
    libraryApiMode() ? apiRows(REQUESTS_KEY).map(normalizeRequest) : localLoad(STORAGE_REQUESTS_KEY, INITIAL_BOOK_REQUESTS)

export const saveBookRequests = (records) => {
    if (libraryApiMode()) return persistCampusJson(REQUESTS_KEY, records)
    localSave(STORAGE_REQUESTS_KEY, records)
    return true
}

export const getLibraryMembers = () =>
    libraryApiMode() ? apiRows(MEMBERS_KEY).map(normalizeMember) : REGISTERED_MEMBERS

const issueBookViaApi = async ({ bookId, memberId, returnDate }) => {
    const due = parseDate(returnDate)
    try {
        const issue = await issueLibraryBookApi({
            bookId,
            memberId,
            dueDate: due ? toIsoDate(due) : '',
            clientRequestId: newId('iss'),
        })
        await hydrateLibraryFromApi()
        return {
            success: true,
            message: `Book "${issue.bookTitle}" successfully issued to ${issue.memberName}.`,
            issue: normalizeIssue(issue),
        }
    } catch (error) {
        return { success: false, message: error?.message || 'The book could not be issued.' }
    }
}

const returnBookViaApi = async ({ issueId }) => {
    try {
        const issue = await returnLibraryBookApi(issueId)
        await hydrateLibraryFromApi()
        return { success: true, message: `Book "${issue.bookTitle}" returned successfully.`, issue: normalizeIssue(issue) }
    } catch (error) {
        return { success: false, message: error?.message || 'The book could not be returned.' }
    }
}

/** Adds one title to the catalogue. Always returns a Promise. */
export const addCatalogBook = async (input) => {
    const title = String(input.title || '').trim()
    if (!title) return { success: false, message: 'Enter the book title.' }
    const total = Math.max(0, Math.floor(num(input.totalCopies, 1)))
    const available = Math.min(total, Math.max(0, Math.floor(num(input.availableCopies, total))))
    const book = {
        id: String(input.id || '').trim() || newId('BK'),
        title,
        author: String(input.author || '').trim(),
        isbn: String(input.isbn || '').trim(),
        publisher: String(input.publisher || '').trim(),
        category: String(input.category || '').trim(),
        shelf: String(input.shelf || '').trim(),
        language: String(input.language || '').trim(),
        edition: String(input.edition || '').trim(),
        publishedYear: String(input.publishedYear || '').trim(),
        totalCopies: total,
        availableCopies: available,
        status: available > 0 ? 'Available' : 'Issued Out',
    }
    if (!libraryApiMode()) {
        const catalog = getCatalogBooks()
        if (catalog.some((item) => item.id === book.id)) return { success: false, message: `Book ID ${book.id} already exists.` }
        saveCatalogBooks([book, ...catalog])
        return { success: true, message: `"${title}" added to the catalogue.`, book }
    }
    const result = await changeCollection(
        BOOKS_KEY,
        (rows) =>
            rows.some((item) => String(item.id) === book.id)
                ? { error: `Book ID ${book.id} already exists.` }
                : { rows: [toBackendBook(book), ...rows] },
        'The book could not be saved.',
    )
    if (!result.success) return result
    await hydrateLibraryFromApi()
    return { success: true, message: `"${title}" added to the catalogue.`, book }
}

/** Registers a library member (student, teacher or employee). Always returns a Promise. */
export const registerLibraryMember = async (input) => {
    const name = String(input.name || '').trim()
    if (!name) return { success: false, message: 'Enter the member name.' }
    const role = String(input.role || 'Student').trim() || 'Student'
    const member = {
        id: String(input.id || '').trim() || newId('MEM'),
        name,
        role,
        memberType: role,
        classSection: String(input.classSection || '').trim(),
        admissionNumber: String(input.admissionNumber || '').trim(),
        mobile: String(input.mobile || '').trim(),
        email: String(input.email || '').trim(),
        status: 'Active',
        booksIssued: 0,
    }
    if (!libraryApiMode()) return { success: false, message: 'Sign in to register library members.' }
    const result = await changeCollection(
        MEMBERS_KEY,
        (rows) =>
            rows.some((item) => String(item.id) === member.id)
                ? { error: `Member ID ${member.id} already exists.` }
                : { rows: [member, ...rows] },
        'The member could not be saved.',
    )
    if (!result.success) return result
    await hydrateLibraryFromApi()
    return { success: true, message: `${name} registered as a library member.`, member }
}

/** Updates one book request (status or librarian remarks). Always returns a Promise. */
export const updateBookRequest = async (requestId, patch) => {
    if (!libraryApiMode()) {
        saveBookRequests(getBookRequests().map((item) => (item.id === requestId ? { ...item, ...patch } : item)))
        return { success: true }
    }
    const result = await changeCollection(
        REQUESTS_KEY,
        (rows) =>
            rows.some((item) => String(item.id) === String(requestId))
                ? { rows: rows.map((item) => (String(item.id) === String(requestId) ? { ...item, ...patch } : item)) }
                : { error: 'That request was not found on the server.' },
        'The request could not be updated.',
    )
    if (!result.success) return result
    await hydrateLibraryFromApi()
    return { success: true }
}

/** Local path returns the result straight away; the API path returns a Promise. Always `await` it. */
export const issueBookToMember = ({ bookId, memberId, returnDate }) => {
    if (libraryApiMode()) return issueBookViaApi({ bookId, memberId, returnDate })
    const catalog = getCatalogBooks()
    const book = catalog.find((b) => b.id === bookId)
    const member = REGISTERED_MEMBERS.find((m) => m.id === memberId)

    if (!book) return { success: false, message: 'Selected book was not found in catalog.' }
    if (!member) return { success: false, message: 'Selected member was not found.' }
    if (book.availableCopies <= 0) return { success: false, message: `No copies currently available for "${book.title}".` }

    const isStudent = member.memberType === 'Student' || member.role === 'Student'
    const limit = isStudent ? BORROWING_RULES.Student.maxBooks : BORROWING_RULES.Staff.maxBooks

    // Check existing active issues
    const currentIssues = getIssuedBooks().filter(
        (item) => item.memberId === memberId && item.status !== 'Returned'
    )

    if (currentIssues.length >= limit) {
        return {
            success: false,
            message: `Borrowing limit exceeded! ${isStudent ? 'Students can only borrow up to 1 book' : 'Staff can borrow up to 5 books'}. Current active loans: ${currentIssues.length}.`
        }
    }

    // Decrement available copies in catalog
    const updatedCatalog = catalog.map((b) =>
        b.id === bookId ? { ...b, availableCopies: Math.max(0, b.availableCopies - 1) } : b
    )
    saveCatalogBooks(updatedCatalog)

    const loanDays = isStudent ? BORROWING_RULES.Student.loanPeriodDays : BORROWING_RULES.Staff.loanPeriodDays
    const newIssue = {
        id: `ISS-${200 + getIssuedBooks().length + 1}`,
        bookId: book.id,
        bookTitle: book.title,
        author: book.author,
        memberId: member.id,
        memberName: member.name,
        memberType: member.memberType || member.role,
        admissionNumber: member.admissionNumber,
        issuedDate: new Date().toLocaleDateString('en-GB'),
        dueDate: returnDate || new Date(Date.now() + loanDays * 86400000).toLocaleDateString('en-GB'),
        returnDate: null,
        status: 'Issued',
        daysOverdue: 0,
        lateFee: 0,
        returnComment: 'Standard circulation loan'
    }

    const updated = [newIssue, ...getIssuedBooks()]
    saveIssuedBooks(updated)
    return { success: true, message: `Book "${book.title}" successfully issued to ${member.name}.`, issue: newIssue }
}

/** Local path returns the result straight away; the API path returns a Promise. Always `await` it. */
export const returnBookIssue = ({ issueId, returnComment = 'Returned in good condition' }) => {
    if (libraryApiMode()) return returnBookViaApi({ issueId })
    const issues = getIssuedBooks()
    const target = issues.find((item) => item.id === issueId)
    if (!target) return { success: false, message: 'Issue record not found.' }

    const returnDateStr = new Date().toLocaleDateString('en-GB')
    const updatedIssues = issues.map((item) =>
        item.id === issueId
            ? { ...item, status: 'Returned', returnDate: returnDateStr, returnComment }
            : item
    )
    saveIssuedBooks(updatedIssues)

    // Restore available copy to catalog
    const catalog = getCatalogBooks()
    const updatedCatalog = catalog.map((b) =>
        b.id === target.bookId ? { ...b, availableCopies: Math.min(b.totalCopies, b.availableCopies + 1) } : b
    )
    saveCatalogBooks(updatedCatalog)

    return { success: true, message: `Book "${target.bookTitle}" returned successfully.`, issue: target }
}

/** Raises a book request. Always returns a Promise. Only the library desk may write requests on the server. */
export const submitBookRequest = async ({ title, author, isbn, category, reason, requestedBy, requestedByRole, memberId, requesterId, classSection, priority }) => {
    const cleanTitle = String(title || '').trim()
    if (!cleanTitle) return { success: false, message: 'Enter the book title.' }
    const newReq = {
        id: libraryApiMode() ? newId('REQ') : `REQ-${100 + getBookRequests().length + 1}`,
        title: cleanTitle,
        author,
        isbn: isbn || '',
        category: category || 'General',
        requestedBy: requestedBy || 'Staff Member',
        requestedByRole: requestedByRole || 'Staff',
        memberId: memberId || '',
        requestDate: new Date().toLocaleDateString('en-GB'),
        reason: reason || 'Academic reference',
        status: 'Pending Review',
        librarianRemarks: '',
        requesterId: requesterId || memberId || '',
        classSection: classSection || '',
        priority: priority || 'Standard',
    }
    if (!libraryApiMode()) {
        saveBookRequests([newReq, ...getBookRequests()])
        return { success: true, message: `Requisition for "${cleanTitle}" submitted to Library Desk.`, request: newReq }
    }
    const result = await changeCollection(
        REQUESTS_KEY,
        (rows) => ({ rows: [newReq, ...rows] }),
        'The request could not be saved.',
    )
    if (!result.success) return result
    return { success: true, message: `Requisition for "${cleanTitle}" submitted to Library Desk.`, request: newReq }
}
