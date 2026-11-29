import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { toast } from 'react-toastify'
import {
    CHEQUE_STATUSES,
    SOURCE_MODULES,
    TRANSACTION_DIRECTIONS,
    TRANSACTION_STATUSES,
} from './financeConstants'
import {
    calculateStudentOutstanding,
    hydrateInstallment,
    resolveConcessionAmount,
    sameAcademicYear,
    summarizeStudentFees,
    toIsoDate,
    validatePaymentInput,
} from './financeHelpers'
import { getFineRuleForCategory } from './financeMasters'
import { FINANCE_LEDGER_ROLES } from './financeRoleAccess'
import {
    collectPaymentApi,
    decideApprovalApi,
    gatewayIntentApi,
    pullFinanceState,
    putFinanceCollection,
    editNarrationApi,
    reverseTransactionApi,
    sendPaymentLinkApi,
    sendReceiptApi,
    settleChequeApi,
} from '../../../services/financeApi'
import { getAccessToken, isApiFinanceEnabled } from '../../../services/apiClient'
import { useAuth } from '../../../context/AuthContext'

/**
 * Finance state for Account Head screens.
 *
 * PostgreSQL (through /api/v1/finance) is the only store. Nothing is kept in browser storage.
 *
 * Server-authoritative records: transactions, receipts, cheques, instalment balances, ledgers and
 * the audit log are written only by the server's finance actions. This provider never sends them
 * to the server and never changes them locally. Approval decisions likewise go only through the
 * server's decide-approval action, which checks the approver's role and approval limit.
 *
 * Master configuration the UI may edit (saved with PUT /finance/{collection}): fee categories, fee
 * structures, fine rules, bank accounts, POS terminals and the annual budget.
 */

const FinanceContext = createContext(null)

const CONFIG_KEYS = ['feeCategories', 'feeStructures', 'fineRules', 'bankAccounts', 'posTerminals', 'annualBudget']

const LIST_KEYS = [
    'students',
    ...CONFIG_KEYS,
    'concessions',
    'installments',
    'transactions',
    'receipts',
    'cheques',
    'paymentLinks',
    'approvals',
    'auditLog',
    'glEntries',
    'dayBookEntries',
    'cashBookEntries',
    'bankBookEntries',
    'onlineBookEntries',
    'reconciliationItems',
]

const buildEmptyData = () => Object.fromEntries(LIST_KEYS.map((key) => [key, []]))

const EMPTY_DATA = Object.freeze(buildEmptyData())

/** Keep only the collections this provider uses, each as a list. */
const normalizeData = (raw) => {
    const source = raw && typeof raw === 'object' ? raw : {}
    return Object.fromEntries(LIST_KEYS.map((key) => [key, Array.isArray(source[key]) ? source[key] : []]))
}

const NOT_CONNECTED = (what) => `${what} is not connected to the Finance server yet. Nothing was saved.`

const blocked = (what) => {
    const message = NOT_CONNECTED(what)
    return { success: false, message, errors: [message] }
}

const resolveUpdate = (updater, previous) => (typeof updater === 'function' ? updater(previous) : updater)

export const FinanceProvider = ({ children }) => {
    const { isAuthenticated, role, email } = useAuth()

    const wantsLedger = Boolean(isAuthenticated && FINANCE_LEDGER_ROLES.has(role))
    const sessionKey = wantsLedger ? `${role}:${email || ''}` : null

    // `key` records which session the data belongs to, so data never leaks across sign-ins.
    const [store, setStore] = useState({ key: null, error: null, data: EMPTY_DATA, savedAt: null })

    const submittingRef = useRef(false)
    const decidingRef = useRef(false)
    const syncedRef = useRef({})
    const saveQueueRef = useRef(Promise.resolve())

    const ownsData = Boolean(sessionKey) && store.key === sessionKey
    const data = ownsData ? store.data : EMPTY_DATA
    const lastSavedAt = ownsData ? store.savedAt : null

    const apiOn = isApiFinanceEnabled()
    const financeStatus = !wantsLedger
        ? 'ready'
        : !apiOn
            ? 'error'
            : store.key !== sessionKey
                ? 'loading'
                : store.error
                    ? 'error'
                    : 'ready'
    const financeError = !wantsLedger
        ? null
        : !apiOn
            ? 'The Finance API is switched off (VITE_USE_API_FINANCE).'
            : ownsData
                ? store.error
                : null

    const markSynced = useCallback((next) => {
        CONFIG_KEYS.forEach((key) => {
            syncedRef.current[key] = JSON.stringify(next[key])
        })
    }, [])

    const loadFromServer = useCallback(async (key) => {
        const remote = await pullFinanceState()
        const next = normalizeData(remote?.data)
        markSynced(next)
        setStore({ key, error: null, data: next, savedAt: remote?.savedAt ?? null })
        return next
    }, [markSynced])

    // Load the campus snapshot when a Finance-ledger role is signed in. Never uploads anything.
    useEffect(() => {
        if (!wantsLedger || !apiOn || !getAccessToken()) return undefined
        let cancelled = false
        pullFinanceState()
            .then((remote) => {
                if (cancelled) return
                const next = normalizeData(remote?.data)
                markSynced(next)
                setStore({ key: sessionKey, error: null, data: next, savedAt: remote?.savedAt ?? null })
            })
            .catch((error) => {
                if (cancelled) return
                console.error(error)
                setStore({ key: sessionKey, error: error?.message || 'Finance API failed to load', data: EMPTY_DATA, savedAt: null })
            })
        return () => { cancelled = true }
    }, [apiOn, markSynced, sessionKey, wantsLedger])

    const reloadFinance = useCallback(async () => {
        if (!sessionKey) return null
        return loadFromServer(sessionKey)
    }, [loadFromServer, sessionKey])

    // Save edited master configuration, one collection at a time and in order.
    useEffect(() => {
        if (!ownsData || financeStatus !== 'ready') return
        CONFIG_KEYS.forEach((key) => {
            const value = store.data[key]
            const json = JSON.stringify(value)
            if (syncedRef.current[key] === json) return
            syncedRef.current[key] = json
            saveQueueRef.current = saveQueueRef.current.then(async () => {
                try {
                    await putFinanceCollection(key, value)
                    setStore((prev) => ({ ...prev, error: null, savedAt: new Date().toISOString() }))
                    // Only reported once the server has accepted the change.
                    toast.success('Saved to the Finance server.', { toastId: 'finance-config-saved' })
                } catch (error) {
                    const message = error?.message || 'The Finance server did not accept the change.'
                    toast.error(`Not saved: ${message}`)
                    // Show the server's records again so the screen never presents an unsaved edit as saved.
                    await loadFromServer(sessionKey).catch(() => {})
                    setStore((prev) => ({ ...prev, error: message }))
                }
            })
        })
    }, [financeStatus, loadFromServer, ownsData, sessionKey, store.data])

    const updateConfig = useCallback((key, updater) => {
        setStore((prev) => ({
            ...prev,
            data: { ...prev.data, [key]: resolveUpdate(updater, prev.data[key]) },
        }))
    }, [])

    const {
        students,
        feeCategories,
        feeStructures,
        fineRules,
        bankAccounts,
        posTerminals,
        concessions,
        installments,
        annualBudget,
        transactions,
        receipts,
        cheques,
        paymentLinks,
        approvals,
        auditLog,
        glEntries,
        dayBookEntries,
        cashBookEntries,
        bankBookEntries,
        onlineBookEntries,
        reconciliationItems,
    } = data

    const hydratedInstallments = useMemo(() => (
        installments.map((row) => hydrateInstallment({
            ...row,
            concessionAmount: resolveConcessionAmount(row, concessions),
        }, {
            fineRule: getFineRuleForCategory(fineRules, row.feeCategoryId),
            asOfDate: new Date(),
        }))
    ), [concessions, fineRules, installments])

    const getStudentById = useCallback(
        (id) => students.find((student) => student.id === id) ?? null,
        [students],
    )

    const getInstallmentsForStudent = useCallback(
        (studentId, academicYear) => hydratedInstallments.filter((row) => (
            row.studentId === studentId
            && (!academicYear || sameAcademicYear(row.academicYear, academicYear))
        )),
        [hydratedInstallments],
    )

    const getSiblings = useCallback((studentId) => {
        const student = getStudentById(studentId)
        if (!student?.familyId) return []
        return students.filter((item) => item.familyId === student.familyId && item.id !== studentId)
    }, [getStudentById, students])

    const getStudentSummary = useCallback((studentId, academicYear) => {
        const rows = getInstallmentsForStudent(studentId, academicYear)
        return summarizeStudentFees(rows)
    }, [getInstallmentsForStudent])

    /**
     * Record a fee collection on the server. The server checks the amounts against the live
     * instalment balances, allocates the receipt / transaction numbers, updates the instalments and
     * ledgers, and returns the new snapshot. Nothing is recorded in the browser.
     */
    const collectFeePayment = useCallback(async (payload) => {
        if (submittingRef.current) {
            return { success: false, errors: ['A payment is already being processed.'] }
        }
        if (!wantsLedger) {
            return blocked('Online fee payment for students and parents')
        }
        if (store.key !== sessionKey || store.error) {
            return {
                success: false,
                errors: ['Finance records have not loaded from the server. Nothing was recorded; refresh and try again.'],
            }
        }

        const { studentId, allocations, paymentMode, details = {}, paymentDate, narration } = payload
        const student = getStudentById(studentId)
        if (!student) return { success: false, errors: ['Student not found.'] }

        const selected = (allocations || []).filter((item) => Number(item.amount) > 0)
        if (!selected.length) return { success: false, errors: ['Select at least one payable instalment.'] }

        const totalAmount = selected.reduce((sum, item) => sum + Number(item.amount), 0)
        const liveRows = getInstallmentsForStudent(studentId, student.academicYear)
        const selectedBalance = selected.reduce((sum, item) => {
            const row = liveRows.find((entry) => entry.id === item.installmentId)
            return sum + (row?.balanceAmount || 0)
        }, 0)
        const errors = validatePaymentInput({
            amount: totalAmount,
            balanceAmount: selectedBalance,
            mode: paymentMode,
            details,
        })
        if (errors.length) return { success: false, errors }

        submittingRef.current = true
        try {
            // `collectedBy` is deliberately not sent: the server records the signed-in user.
            const result = await collectPaymentApi({
                studentId,
                allocations: selected,
                paymentMode,
                details,
                paymentDate: toIsoDate(paymentDate || details.transactionDate || new Date()),
                narration: narration || details.narration,
            })
            if (result?.state?.data) {
                // Take the server's ledger records. Configuration the user may be editing is kept.
                const next = normalizeData(result.state.data)
                setStore((prev) => ({
                    ...prev,
                    error: null,
                    savedAt: result.state.savedAt ?? prev.savedAt,
                    data: {
                        ...next,
                        ...Object.fromEntries(CONFIG_KEYS.map((key) => [key, prev.data[key]])),
                    },
                }))
            }
            return {
                success: true,
                transaction: result?.transaction,
                receipt: result?.receipt,
                paymentReference: result?.transaction?.paymentReference,
                held: result?.transaction?.status === TRANSACTION_STATUSES.PENDING_CLEARANCE,
            }
        } catch (error) {
            return { success: false, errors: [error?.message || 'The Finance server did not record the payment.'] }
        } finally {
            submittingRef.current = false
        }
    }, [getInstallmentsForStudent, getStudentById, sessionKey, store.error, store.key, wantsLedger])

    /**
     * Run one server action (approval decision, cheque settlement, receipt or link delivery).
     * The server validates, records history and audit, and returns the new snapshot; the screen
     * takes the server's records. On any failure nothing changes on screen.
     */
    const runServerAction = useCallback(async (call, body, nothingDone) => {
        if (!wantsLedger) return { success: false, message: NOT_CONNECTED('This Finance action') }
        if (decidingRef.current) {
            return { success: false, message: 'Another Finance action is still being recorded.' }
        }
        if (store.key !== sessionKey || store.error) {
            return { success: false, message: `Finance records have not loaded from the server. ${nothingDone}; refresh and try again.` }
        }
        decidingRef.current = true
        try {
            const result = await call(body)
            if (result?.state?.data) {
                const next = normalizeData(result.state.data)
                setStore((prev) => ({
                    ...prev,
                    error: null,
                    savedAt: result.state.savedAt ?? prev.savedAt,
                    data: {
                        ...next,
                        ...Object.fromEntries(CONFIG_KEYS.map((key) => [key, prev.data[key]])),
                    },
                }))
            }
            return { ...result, success: true }
        } catch (error) {
            const message = error?.status
                ? error.message
                : `The Finance server could not be reached. ${nothingDone}; try again.`
            return { success: false, message: message || `The Finance server refused the action. ${nothingDone}.`, status: error?.status }
        } finally {
            decidingRef.current = false
        }
    }, [sessionKey, store.error, store.key, wantsLedger])

    /** Approve, reject or return a Finance approval request; the server checks role and approval limit. */
    const decideApproval = useCallback(({ approvalId, decision, remarks = '' }) => (
        runServerAction(decideApprovalApi, { approvalId, decision, remarks: remarks.trim() }, 'Nothing was decided')
    ), [runServerAction])

    /** Mark a cheque cleared, bounced or cancelled; a bounce after clearance gives the instalment balance back. */
    const settleCheque = useCallback(({ chequeId, status, reason = '' }) => (
        runServerAction(settleChequeApi, { chequeId, status, reason: reason.trim() }, 'The cheque was not changed')
    ), [runServerAction])

    /** Send an issued receipt; `delivery` says whether it actually reached anyone. */
    const sendReceipt = useCallback(({ receiptId, channel, to }) => (
        runServerAction(sendReceiptApi, { receiptId, channel, to: String(to || '').trim() }, 'Nothing was sent')
    ), [runServerAction])

    /** Create a payment link (gateway order) for a student's selected instalments. */
    const generatePaymentLink = useCallback(({ studentId, amount, installmentIds }) => (
        runServerAction(gatewayIntentApi, { studentId, amount, installmentIds }, 'No payment link was created')
    ), [runServerAction])

    const sendPaymentLink = useCallback(({ linkId, channel, to }) => (
        runServerAction(sendPaymentLinkApi, { linkId, channel, to: String(to || '').trim() }, 'Nothing was sent')
    ), [runServerAction])

    const addFeeStructure = useCallback((structure) => {
        const id = structure.id || `FS-${Date.now()}`
        updateConfig('feeStructures', (prev) => [{ ...structure, id, status: structure.status || 'ACTIVE' }, ...prev])
        return id
    }, [updateConfig])

    const addFeeCategory = useCallback((name) => {
        const label = String(name || '').trim()
        if (!label) return ''
        const id = `CAT-${label.toUpperCase().replace(/\s+/g, '-')}`
        updateConfig('feeCategories', (prev) => (
            prev.some((item) => item.id === id)
                ? prev
                : [...prev, { id, name: label, code: id.replace('CAT-', ''), active: true }]
        ))
        return id
    }, [updateConfig])

    const setFeeStructures = useCallback((updater) => updateConfig('feeStructures', updater), [updateConfig])
    const setFineRules = useCallback((updater) => updateConfig('fineRules', updater), [updateConfig])
    const setBankAccounts = useCallback((updater) => updateConfig('bankAccounts', updater), [updateConfig])
    const setPosTerminals = useCallback((updater) => updateConfig('posTerminals', updater), [updateConfig])

    const updateAnnualBudget = useCallback((id, field, value) => {
        updateConfig('annualBudget', (prev) => prev.map((row) => (
            row.id === id ? { ...row, [field]: Number(value) || 0 } : row
        )))
    }, [updateConfig])

    // Ledger and receipt actions without a server connection in this release. They change nothing.
    const issueActivityFeeReceipt = useCallback(() => blocked('Activity fee receipts'), [])
    const waiveFine = useCallback(() => blocked('Fine waivers'), [])
    const reprintReceipt = useCallback(() => blocked('Receipt reprint tracking'), [])
    const addManualEntry = useCallback(() => blocked('Manual ledger entries'), [])
    const postManualEntry = useCallback(() => blocked('Posting ledger entries'), [])
    /** Change a posted entry's narration on the server; amounts never change. */
    const editNarration = useCallback(({ transactionId, narration, reason = '' }) => (
        runServerAction(editNarrationApi, { transactionId, narration: String(narration || '').trim(), reason: reason.trim() }, 'The narration was not changed')
    ), [runServerAction])

    /** Reverse a posted payout with contra entries on the server; the original entries stay in the books. */
    const reverseTransaction = useCallback(({ transactionId, reason = '' }) => (
        runServerAction(reverseTransactionApi, { transactionId, reason: reason.trim() }, 'Nothing was reversed')
    ), [runServerAction])
    const postExternalInflow = useCallback(() => blocked('External inflow posting'), [])
    const recordVoucherAction = useCallback(() => blocked('Voucher action tracking'), [])
    const resetFinanceDemoData = useCallback(() => blocked('Finance reset'), [])

    const moneyInTransactions = useMemo(
        () => transactions.filter((item) => item.direction === TRANSACTION_DIRECTIONS.IN),
        [transactions],
    )

    const postedInflow = useMemo(
        () => transactions.filter((item) => (
            item.direction === TRANSACTION_DIRECTIONS.IN
            && item.status === TRANSACTION_STATUSES.POSTED
        )),
        [transactions],
    )

    const dashboardMetrics = useMemo(() => {
        const today = toIsoDate(new Date())
        const todaysCollection = postedInflow
            .filter((item) => item.transactionDate === today && item.sourceModule === SOURCE_MODULES.FEES)
            .reduce((sum, item) => sum + item.amount, 0)
        const currentDue = hydratedInstallments
            .filter((row) => row.status === 'UNPAID' || row.status === 'PARTIALLY_PAID')
            .reduce((sum, row) => sum + row.balanceAmount, 0)
        const overdue = hydratedInstallments
            .filter((row) => row.status === 'OVERDUE')
            .reduce((sum, row) => sum + row.balanceAmount, 0)
        const chequePending = cheques
            .filter((item) => item.status !== CHEQUE_STATUSES.CLEARED && item.status !== CHEQUE_STATUSES.BOUNCED && item.status !== CHEQUE_STATUSES.CANCELLED)
            .reduce((sum, item) => sum + item.amount, 0)
        const netDemand = hydratedInstallments.reduce((sum, row) => sum + row.netAmount, 0)
        const collected = hydratedInstallments.reduce((sum, row) => sum + row.paidAmount, 0)
        const efficiency = netDemand > 0 ? (collected / netDemand) * 100 : 0

        return {
            todaysCollection,
            currentDue,
            overdue,
            chequePending,
            collectionEfficiency: efficiency,
            collected,
            netDemand,
        }
    }, [cheques, hydratedInstallments, postedInflow])

    const value = useMemo(() => ({
        students,
        feeCategories,
        feeStructures,
        fineRules,
        bankAccounts,
        posTerminals,
        concessions,
        installments: hydratedInstallments,
        rawInstallments: installments,
        annualBudget,
        updateAnnualBudget,
        recordVoucherAction,
        transactions,
        receipts,
        cheques,
        paymentLinks,
        approvals,
        decideApproval,
        auditLog,
        glEntries,
        dayBookEntries,
        cashBookEntries,
        bankBookEntries,
        onlineBookEntries,
        reconciliationItems,
        moneyInTransactions,
        postedInflow,
        dashboardMetrics,
        getStudentById,
        getInstallmentsForStudent,
        getSiblings,
        getStudentSummary,
        calculateStudentOutstanding: (studentId, academicYear) => (
            calculateStudentOutstanding(getInstallmentsForStudent(studentId, academicYear))
        ),
        collectFeePayment,
        issueActivityFeeReceipt,
        settleCheque,
        waiveFine,
        generatePaymentLink,
        sendPaymentLink,
        reprintReceipt,
        sendReceipt,
        addFeeStructure,
        addFeeCategory,
        setFeeStructures,
        setFineRules,
        setBankAccounts,
        setPosTerminals,
        addManualEntry,
        postManualEntry,
        editNarration,
        reverseTransaction,
        postExternalInflow,
        resetFinanceDemoData,
        reloadFinance,
        financeStatus,
        financeError,
        lastSavedAt,
        financePersistence: {
            enabled: true,
            apiEnabled: apiOn,
            lastSavedAt,
        },
    }), [
        addFeeCategory,
        addFeeStructure,
        addManualEntry,
        annualBudget,
        apiOn,
        approvals,
        auditLog,
        bankAccounts,
        bankBookEntries,
        cashBookEntries,
        cheques,
        collectFeePayment,
        concessions,
        dashboardMetrics,
        dayBookEntries,
        decideApproval,
        editNarration,
        feeCategories,
        feeStructures,
        financeError,
        financeStatus,
        fineRules,
        generatePaymentLink,
        getInstallmentsForStudent,
        getSiblings,
        getStudentById,
        getStudentSummary,
        glEntries,
        hydratedInstallments,
        installments,
        issueActivityFeeReceipt,
        lastSavedAt,
        moneyInTransactions,
        onlineBookEntries,
        paymentLinks,
        posTerminals,
        postExternalInflow,
        postManualEntry,
        postedInflow,
        receipts,
        reconciliationItems,
        recordVoucherAction,
        reloadFinance,
        reprintReceipt,
        resetFinanceDemoData,
        reverseTransaction,
        sendPaymentLink,
        sendReceipt,
        setBankAccounts,
        setFeeStructures,
        setFineRules,
        setPosTerminals,
        settleCheque,
        students,
        transactions,
        updateAnnualBudget,
        waiveFine,
    ])

    return (
        <FinanceContext.Provider value={value}>
            {children}
        </FinanceContext.Provider>
    )
}

// Hook lives with the provider so consumers share one context instance.
// eslint-disable-next-line react-refresh/only-export-components -- domain hook is the public API
export const useFinance = () => {
    const context = useContext(FinanceContext)
    if (!context) {
        throw new Error('useFinance must be used within FinanceProvider')
    }
    return context
}
