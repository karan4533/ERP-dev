import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
    clearActiveAdminSession,
    findActiveAdminByEmail,
    getAdminUserByEmail,
    setActiveAdminSession,
} from '../Pages/SuperAdmin/UserCreation/adminUsersData'
import {
    clearActiveCreatedUserSession,
    findActiveCreatedUserByEmail,
    getCreatedUserByEmail,
    setActiveCreatedUserSession,
    CREATABLE_ROLES,
} from '../Common/RBAC/createdUsersData'
import { findActiveParentByEmail } from '../Common/ParentAccounts/parentAccountsData'
import { ROLES } from '../constants/roles'
import { deviceLabel, logActivity } from '../Common/demoDomain/activityLog'
import { findUserByIdentifier, ENTERPRISE_USER_DIRECTORY } from '../Pages/Authentication/enterpriseUserDirectory'
import {
    SESSION_EXPIRED_EVENT,
    clearAccessToken,
    getAccessToken,
    isApiAuthEnabled,
    isDemoLoginEnabled,
} from '../services/apiClient'
import { apiChangePassword, apiLogin, apiLogout, apiMe } from '../services/authApi'
import { clearLeaveRequestMemory } from '../Common/LeaveRequest/leaveRequestData'
import { clearEscalationMemory } from '../Common/EscalationManagement/escalationData'
import { clearAnnouncementsMemory } from '../Common/Announcement/announcementData'
import { clearCalendarMemory } from '../Common/AcademicCalendar/academicCalendarData'
import { clearActivitiesMemory } from '../Common/Activities/activitiesData'
import { clearTcRequestMemory } from '../Common/TcRequest/tcRequestData'
import { clearEmployeeDocumentsMemory } from '../Pages/Admin/Documents/EmployeeDocuments/employeeDocumentsData'
import { clearStudentDocumentsMemory } from '../Pages/Admin/Documents/StudentDocuments/studentDocumentsData'
import { ensureClassCatalogHydrated } from '../services/classDetailsApi'

export const ROLE_HOME_PATHS = Object.freeze({
    [ROLES.SUPER_ADMIN]: '/super-admin/dashboard',
    [ROLES.ADMIN]: '/admin/dashboard',
    [ROLES.STUDENT]: '/student/dashboard',
    [ROLES.PARENT]: '/parent/select-child',
    [ROLES.LIBRARIAN]: '/librarian/dashboard',
    [ROLES.PRM]: '/front-office/dashboard',
    [ROLES.GATEKEEPER]: '/gate-keeper/dashboard',
    [ROLES.GATEKEEPER_MANAGER]: '/gatekeeper-manager/assign-duty-list',
    [ROLES.DIRECTOR]: '/director/dashboard',
    [ROLES.MANAGING_DIRECTOR]: '/director/dashboard',
    [ROLES.PRINCIPAL]: '/principal/dashboard',
    [ROLES.CANTEEN_MANAGER]: '/canteen-manager/dashboard',
    [ROLES.IT_SUPPORT_MANAGER]: '/it-support-manager/dashboard',
    [ROLES.STATIONERY_STORE_MANAGER]: '/stationery-store-manager/dashboard',
    [ROLES.HOUSEKEEPING_MANAGER]: '/housekeeping-manager/dashboard',
    [ROLES.MAINTENANCE_MANAGER]: '/maintenance-manager/dashboard',
    [ROLES.TRANSPORT_MANAGER]: '/transport-manager/dashboard',
    [ROLES.TEACHER]: '/teacher/dashboard',
    [ROLES.COORDINATOR]: '/coordinator/dashboard',
    [ROLES.JOINT_DIRECTOR]: '/joint-director/dashboard',
    [ROLES.JOINT_DIRECTOR_ASSISTANT]: '/joint-director-assistant/dashboard',
    [ROLES.JOINT_DIRECTOR_AUDIT]: '/joint-director-audit/dashboard',
    [ROLES.PROCESS_AUDITOR]: '/process-auditor/dashboard',
    [ROLES.QUALITY_AUDITOR]: '/quality-auditor/dashboard',
    [ROLES.HR]: '/hr/dashboard',
    [ROLES.ACCOUNT_HEAD]: '/account-head/dashboard',
    [ROLES.FINANCE_MANAGER]: '/account-head/dashboard',
    [ROLES.ACCOUNT_ASSISTANT]: '/account-head/dashboard',
    [ROLES.FINANCE_ASSISTANT]: '/account-head/dashboard',
    [ROLES.DRIVER]: '/driver/dashboard',
    [ROLES.PRO]: '/pro/dashboard',
    [ROLES.FILE_ROOM]: '/file-room/dashboard',
    [ROLES.CCTV]: '/cctv/dashboard',
    [ROLES.HOSTEL_WARDEN]: '/hostel-warden/dashboard',
})

export const ROLE_PREFIX = Object.freeze({
    [ROLES.SUPER_ADMIN]: '/super-admin',
    [ROLES.ADMIN]: '/admin',
    [ROLES.STUDENT]: '/student',
    [ROLES.PARENT]: '/parent',
    [ROLES.LIBRARIAN]: '/librarian',
    [ROLES.PRM]: '/front-office',
    [ROLES.GATEKEEPER]: '/gate-keeper',
    [ROLES.GATEKEEPER_MANAGER]: '/gatekeeper-manager',
    [ROLES.DIRECTOR]: '/director',
    [ROLES.MANAGING_DIRECTOR]: '/director',
    [ROLES.PRINCIPAL]: '/principal',
    [ROLES.CANTEEN_MANAGER]: '/canteen-manager',
    [ROLES.IT_SUPPORT_MANAGER]: '/it-support-manager',
    [ROLES.STATIONERY_STORE_MANAGER]: '/stationery-store-manager',
    [ROLES.HOUSEKEEPING_MANAGER]: '/housekeeping-manager',
    [ROLES.MAINTENANCE_MANAGER]: '/maintenance-manager',
    [ROLES.TRANSPORT_MANAGER]: '/transport-manager',
    [ROLES.TEACHER]: '/teacher',
    [ROLES.COORDINATOR]: '/coordinator',
    [ROLES.JOINT_DIRECTOR]: '/joint-director',
    [ROLES.JOINT_DIRECTOR_ASSISTANT]: '/joint-director-assistant',
    [ROLES.JOINT_DIRECTOR_AUDIT]: '/joint-director-audit',
    [ROLES.PROCESS_AUDITOR]: '/process-auditor',
    [ROLES.QUALITY_AUDITOR]: '/quality-auditor',
    [ROLES.HR]: '/hr',
    [ROLES.ACCOUNT_HEAD]: '/account-head',
    [ROLES.FINANCE_MANAGER]: '/account-head',
    [ROLES.ACCOUNT_ASSISTANT]: '/account-head',
    [ROLES.FINANCE_ASSISTANT]: '/account-head',
    [ROLES.DRIVER]: '/driver',
    [ROLES.PRO]: '/pro',
    [ROLES.FILE_ROOM]: '/file-room',
    [ROLES.CCTV]: '/cctv',
    [ROLES.HOSTEL_WARDEN]: '/hostel-warden',
})

export { ROLES }

export const FAKE_CREDENTIALS = Object.fromEntries(
    ENTERPRISE_USER_DIRECTORY.map((entry) => [
        entry.role,
        { email: entry.apiEmail || entry.email, id: entry.id },
    ])
)

const STORAGE_KEY = 'schoolerp_auth'
const PERSISTENT_STORAGE_KEY = 'schoolerp_auth_persistent'
const CREATABLE_LOGIN_ROLES = new Set(CREATABLE_ROLES)

const SUPER_ADMIN_EMAILS = [
    'superadmin@qmis.edu',
    'superadmin@school.com',
    'superadmin2@school.com',
    'superadminerp@gmail.com',
]

const demoPassword = () => String(import.meta.env.VITE_DEMO_PASSWORD || '')

const emptyAuthState = () => ({
    isAuthenticated: false,
    role: null,
    email: null,
    name: null,
    employeeId: null,
    department: null,
    designation: null,
    user: null,
    mustChangePassword: false,
})

const readStoredAuth = () => {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(PERSISTENT_STORAGE_KEY)
        if (!raw) return emptyAuthState()
        const parsed = JSON.parse(raw)
        if (isApiAuthEnabled() && !getAccessToken()) {
            sessionStorage.removeItem(STORAGE_KEY)
            localStorage.removeItem(PERSISTENT_STORAGE_KEY)
            return emptyAuthState()
        }
        if (parsed?.isAuthenticated && parsed?.role) {
            const role = parsed.role === 'vandriver' ? ROLES.DRIVER : parsed.role
            return {
                isAuthenticated: true,
                role,
                email: parsed.email || null,
                name: parsed.name || null,
                employeeId: parsed.employeeId || null,
                department: parsed.department || null,
                designation: parsed.designation || null,
                user: parsed.user || null,
                mustChangePassword: Boolean(parsed.mustChangePassword),
            }
        }
    } catch {
        // ignore invalid storage
    }
    return emptyAuthState()
}

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
    const [stored] = useState(readStoredAuth)
    const [isAuthenticated, setIsAuthenticated] = useState(stored.isAuthenticated)
    const [role, setRole] = useState(stored.role)
    const [email, setEmail] = useState(stored.email)
    const [name, setName] = useState(stored.name)
    const [employeeId, setEmployeeId] = useState(stored.employeeId)
    const [department, setDepartment] = useState(stored.department)
    const [designation, setDesignation] = useState(stored.designation)
    const [user, setUser] = useState(stored.user)
    const [mustChangePassword, setMustChangePassword] = useState(Boolean(stored.mustChangePassword))
    const [pendingRole, setPendingRole] = useState(null)
    const [isSessionReady, setIsSessionReady] = useState(false)

    const endLocalSession = useCallback(() => {
        clearAccessToken()
        sessionStorage.removeItem(STORAGE_KEY)
        localStorage.removeItem(PERSISTENT_STORAGE_KEY)
        clearActiveAdminSession()
        clearActiveCreatedUserSession()
        setIsAuthenticated(false)
        setRole(null)
        setEmail(null)
        setName(null)
        setEmployeeId(null)
        setDepartment(null)
        setDesignation(null)
        setUser(null)
        setMustChangePassword(false)
        setPendingRole(null)
    }, [])

    useEffect(() => {
        if (!isApiAuthEnabled()) return undefined
        window.addEventListener(SESSION_EXPIRED_EVENT, endLocalSession)
        return () => window.removeEventListener(SESSION_EXPIRED_EVENT, endLocalSession)
    }, [endLocalSession])

    useEffect(() => {
        if (stored.isAuthenticated && stored.email && CREATABLE_LOGIN_ROLES.has(stored.role)) {
            const existing = getCreatedUserByEmail(stored.email)
            if (existing && existing.status === 'Active') {
                setActiveCreatedUserSession(existing)
            }
        }
        if (!isApiAuthEnabled() || !stored.isAuthenticated || !getAccessToken()) {
            setIsSessionReady(true)
            return undefined
        }
        let cancelled = false
        apiMe()
            .then((me) => {
                if (cancelled) return
                const sameRole = me?.role === stored.role
                const sameEmail = String(me?.email || '').toLowerCase() === String(stored.email || '').toLowerCase()
                if (!sameRole || !sameEmail) {
                    endLocalSession()
                    setIsSessionReady(true)
                    return
                }
                setMustChangePassword(Boolean(me.must_change_password))
                ensureClassCatalogHydrated()
                setIsSessionReady(true)
            })
            .catch((error) => {
                if (!cancelled && error?.status === 401) endLocalSession()
                if (!cancelled) setIsSessionReady(true)
            })
        return () => {
            cancelled = true
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const persistAuth = useCallback((sessionPayload, rememberMe = false) => {
        const serialized = JSON.stringify(sessionPayload)
        sessionStorage.setItem(STORAGE_KEY, serialized)
        if (rememberMe) {
            localStorage.setItem(PERSISTENT_STORAGE_KEY, serialized)
        } else {
            localStorage.removeItem(PERSISTENT_STORAGE_KEY)
        }
    }, [])

    const establishSession = useCallback((
        expectedRole,
        normalizedEmail,
        sessionName,
        createdUser,
        createdAdmin,
        nextMustChange = false,
        profileMeta = null,
        rememberMe = false,
    ) => {
        const directoryMatch = profileMeta || findUserByIdentifier(normalizedEmail)
        const resolvedName = sessionName || directoryMatch?.name || normalizedEmail
        const resolvedEmpId = directoryMatch?.employeeId || directoryMatch?.id || null
        const resolvedDept = directoryMatch?.department || null
        const resolvedDesig = directoryMatch?.designation || directoryMatch?.roleLabel || null
        const resolvedUser = {
            ...(directoryMatch || {}),
            email: normalizedEmail,
            name: resolvedName,
            role: expectedRole,
            roleLabel: directoryMatch?.roleLabel || resolvedDesig || expectedRole,
            employeeId: resolvedEmpId,
            department: resolvedDept,
            designation: resolvedDesig,
        }

        const sessionPayload = {
            isAuthenticated: true,
            role: expectedRole,
            email: normalizedEmail,
            name: resolvedName,
            employeeId: resolvedEmpId,
            department: resolvedDept,
            designation: resolvedDesig,
            user: resolvedUser,
            mustChangePassword: Boolean(nextMustChange),
        }

        setIsAuthenticated(true)
        setRole(expectedRole)
        setEmail(normalizedEmail)
        setName(resolvedName)
        setEmployeeId(resolvedEmpId)
        setDepartment(resolvedDept)
        setDesignation(resolvedDesig)
        setUser(resolvedUser)
        setMustChangePassword(Boolean(nextMustChange))
        setPendingRole(null)

        persistAuth(sessionPayload, rememberMe)

        logActivity({
            actor: resolvedName || normalizedEmail,
            role: expectedRole,
            action: 'LOGIN',
            module: 'Authentication',
            details: `${deviceLabel()} · ${navigator.userAgent.split(' ').slice(-2).join(' ')}`,
            recordId: crypto.randomUUID?.() || `SES-${Date.now()}`,
        })

        clearActiveCreatedUserSession()

        if (expectedRole === ROLES.ADMIN) {
            if (isApiAuthEnabled()) {
                clearActiveAdminSession()
            } else {
                const createdAdminUser = createdAdmin || getAdminUserByEmail(normalizedEmail)
                if (createdAdminUser && !createdAdminUser.isSystem) {
                    setActiveAdminSession(createdAdminUser)
                } else {
                    clearActiveAdminSession()
                }
            }
        } else {
            clearActiveAdminSession()
            if (createdUser) {
                setActiveCreatedUserSession(createdUser)
            }
        }

        if (isApiAuthEnabled() && getAccessToken()) {
            ensureClassCatalogHydrated()
        }

        return {
            success: true,
            user: resolvedUser,
            role: expectedRole,
            mustChangePassword: Boolean(nextMustChange),
            homePath: ROLE_HOME_PATHS[expectedRole] ?? '/dashboard',
        }
    }, [persistAuth])

    const passwordMatches = (storedPassword, enteredPassword) => {
        const storedSecret = String(storedPassword || '').trim()
        if (storedSecret) return storedSecret === enteredPassword
        const shared = demoPassword()
        return Boolean(shared) && enteredPassword === shared
    }

    const resolveAccount = (normalizedEmail) => {
        const directoryUser = findUserByIdentifier(normalizedEmail)
        if (directoryUser) {
            return {
                role: directoryUser.role,
                sessionName: directoryUser.name || null,
                profileMeta: directoryUser,
            }
        }
        if (SUPER_ADMIN_EMAILS.includes(normalizedEmail)) {
            return { role: ROLES.SUPER_ADMIN, sessionName: null }
        }
        const seededRole = Object.entries(FAKE_CREDENTIALS).find(
            ([, creds]) => creds.email.toLowerCase() === normalizedEmail
        )?.[0]
        if (seededRole) {
            return { role: seededRole, sessionName: null }
        }
        const createdAdmin = findActiveAdminByEmail(normalizedEmail)
        if (createdAdmin) {
            return {
                role: ROLES.ADMIN,
                sessionName: createdAdmin.name || null,
                createdAdmin,
                storedPassword: createdAdmin.password,
            }
        }
        const createdUser = findActiveCreatedUserByEmail(normalizedEmail)
        if (createdUser) {
            return {
                role: createdUser.role,
                sessionName: createdUser.name || null,
                createdUser,
                storedPassword: createdUser.password,
            }
        }
        const registeredParent = findActiveParentByEmail(normalizedEmail)
        if (registeredParent) {
            return {
                role: ROLES.PARENT,
                sessionName: registeredParent.name || null,
                storedPassword: registeredParent.password,
            }
        }
        return null
    }

    const loginWithCredentials = useCallback(async (identifierInput, enteredPassword, rememberMe = false) => {
        const rawIdentifier = String(identifierInput || '').trim()
        const passwordText = String(enteredPassword || '')

        if (!rawIdentifier) {
            return { success: false, message: 'Please enter your Email Address or Employee ID.' }
        }
        if (!passwordText) {
            return { success: false, message: 'Please enter your password.' }
        }

        const directoryMatch = findUserByIdentifier(rawIdentifier)
        const normalizedEmail = (
            rawIdentifier.includes('@')
                ? rawIdentifier
                : directoryMatch?.apiEmail || directoryMatch?.email || rawIdentifier
        ).toLowerCase()

        if (isApiAuthEnabled()) {
            try {
                const data = await apiLogin(normalizedEmail, enteredPassword)
                const apiRole = data?.user?.role
                const apiName = data?.user?.full_name || null
                if (!apiRole) {
                    clearAccessToken()
                    return { success: false, message: 'Login succeeded but role was missing.' }
                }
                return establishSession(
                    apiRole,
                    normalizedEmail,
                    apiName,
                    null,
                    null,
                    Boolean(data?.must_change_password),
                    directoryMatch,
                    rememberMe,
                )
            } catch (error) {
                clearAccessToken()
                return {
                    success: false,
                    message: error?.message || 'Invalid email or password.',
                }
            }
        }

        if (!isDemoLoginEnabled()) {
            return { success: false, message: 'Sign-in is unavailable: the API sign-in service is turned off.' }
        }

        const account = resolveAccount(normalizedEmail)
        if (!account || !passwordMatches(account.storedPassword, passwordText)) {
            return { success: false, message: 'Invalid email or password.' }
        }

        return establishSession(
            account.role,
            normalizedEmail,
            account.sessionName,
            account.createdUser,
            account.createdAdmin,
            false,
            account.profileMeta,
            rememberMe,
        )
    }, [establishSession])

    const logout = useCallback(async () => {
        logActivity({ actor: email || 'Enterprise User', role, action: 'LOGOUT', module: 'Authentication' })
        if (isApiAuthEnabled()) {
            await apiLogout()
        } else {
            clearAccessToken()
        }
        sessionStorage.removeItem(STORAGE_KEY)
        localStorage.removeItem(PERSISTENT_STORAGE_KEY)
        clearLeaveRequestMemory()
        clearEscalationMemory()
        clearStudentDocumentsMemory()
        clearEmployeeDocumentsMemory()
        clearAnnouncementsMemory()
        clearCalendarMemory()
        clearActivitiesMemory()
        clearTcRequestMemory()
        clearActiveAdminSession()
        clearActiveCreatedUserSession()
        setIsAuthenticated(false)
        setRole(null)
        setEmail(null)
        setName(null)
        setEmployeeId(null)
        setDepartment(null)
        setDesignation(null)
        setUser(null)
        setMustChangePassword(false)
        setPendingRole(null)
    }, [email, role])

    const completePasswordChange = useCallback(async (currentPassword, newPassword) => {
        await apiChangePassword(currentPassword, newPassword)
        setMustChangePassword(false)
        const currentStored = readStoredAuth()
        persistAuth({ ...currentStored, isAuthenticated: true, role, email, name, employeeId, department, designation, user, mustChangePassword: false })
        return { success: true }
    }, [department, designation, email, employeeId, name, persistAuth, role, user])

    const value = useMemo(
        () => ({
            isAuthenticated,
            isSessionReady,
            role,
            email,
            name,
            employeeId,
            department,
            designation,
            user,
            mustChangePassword,
            pendingRole,
            setPendingRole,
            loginWithCredentials,
            completePasswordChange,
            logout,
        }),
        [
            isAuthenticated,
            isSessionReady,
            role,
            email,
            name,
            employeeId,
            department,
            designation,
            user,
            mustChangePassword,
            pendingRole,
            loginWithCredentials,
            completePasswordChange,
            logout,
        ]
    )

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
    const context = useContext(AuthContext)
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider')
    }
    return context
}
