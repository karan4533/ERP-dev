import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react'
import { ROLES, useAuth } from './AuthContext'
import { isApiStudentsEnabled } from '../services/apiClient'
import { listMyChildrenApi } from '../services/parentsApi'
import { getParentByEmail } from '../Pages/Parent/parentData'
import {
    getMappedStudentsForParent,
    getStudentProfileById,
    isStudentMappedToParent,
} from '../Pages/Parent/parentStudentMappingData'

const STORAGE_PREFIX = 'schoolerp_parent_active_child'

const ParentChildContext = createContext(null)

const readStoredChildId = (parentId) => {
    try {
        return sessionStorage.getItem(`${STORAGE_PREFIX}_${parentId}`)
    } catch {
        return null
    }
}

const writeStoredChildId = (parentId, studentId) => {
    try {
        if (studentId) {
            sessionStorage.setItem(`${STORAGE_PREFIX}_${parentId}`, studentId)
        } else {
            sessionStorage.removeItem(`${STORAGE_PREFIX}_${parentId}`)
        }
    } catch {
        /* ignore */
    }
}

export const ParentChildProvider = ({ children }) => {
    const { role, email, name: authName } = useAuth()
    // With the server connected the signed-in parent's children come from the database, not browser storage.
    const apiMode = isApiStudentsEnabled()
    const [apiChildren, setApiChildren] = useState(null)

    useEffect(() => {
        if (!apiMode || role !== ROLES.PARENT) return undefined
        let cancelled = false
        listMyChildrenApi()
            .then((rows) => { if (!cancelled) setApiChildren(rows) })
            .catch(() => { if (!cancelled) setApiChildren([]) })
        return () => { cancelled = true }
    }, [apiMode, role, email])

    const parentAccount = useMemo(() => {
        if (role !== ROLES.PARENT || !email) return null
        if (apiMode) return { id: String(email).toLowerCase(), name: authName || '', email }
        return getParentByEmail(email)
    }, [role, email, apiMode, authName])

    const [activeStudentId, setActiveStudentId] = useState(null)
    const [initialized, setInitialized] = useState(false)

    const mappedChildren = useMemo(() => {
        if (!parentAccount) return []
        if (apiMode) return apiChildren || []
        return getMappedStudentsForParent(parentAccount.id)
    }, [parentAccount, apiMode, apiChildren])

    const isChildMapped = useCallback(
        (studentId) => (apiMode
            ? mappedChildren.some((child) => String(child.id) === String(studentId))
            : isStudentMappedToParent(parentAccount.id, studentId)),
        [apiMode, mappedChildren, parentAccount],
    )

    useEffect(() => {
        if (role !== ROLES.PARENT) {
            setActiveStudentId(null)
            setInitialized(true)
            return
        }

        if (!parentAccount) {
            setActiveStudentId(null)
            setInitialized(true)
            return
        }

        // Still waiting for the server's list of children.
        if (apiMode && apiChildren === null) return

        const storedId = readStoredChildId(parentAccount.id)
        if (storedId && isChildMapped(storedId)) {
            setActiveStudentId(storedId)
        } else if (mappedChildren.length === 1) {
            setActiveStudentId(mappedChildren[0].id)
            writeStoredChildId(parentAccount.id, mappedChildren[0].id)
        } else {
            setActiveStudentId(null)
        }

        setInitialized(true)
    }, [role, parentAccount, mappedChildren, apiMode, apiChildren, isChildMapped])

    const selectChild = useCallback(
        (studentId) => {
            if (!parentAccount) return false
            if (!isChildMapped(studentId)) return false

            setActiveStudentId(studentId)
            writeStoredChildId(parentAccount.id, studentId)
            return true
        },
        [parentAccount, isChildMapped],
    )

    const clearActiveChild = useCallback(() => {
        if (!parentAccount) return
        setActiveStudentId(null)
        writeStoredChildId(parentAccount.id, null)
    }, [parentAccount])

    const activeStudent = useMemo(() => {
        if (!activeStudentId) return null
        if (apiMode) {
            return mappedChildren.find((child) => String(child.id) === String(activeStudentId)) ?? null
        }
        return getStudentProfileById(activeStudentId)
    }, [activeStudentId, apiMode, mappedChildren])

    const value = useMemo(
        () => ({
            parentAccount,
            mappedChildren,
            activeStudentId,
            activeStudent,
            selectChild,
            clearActiveChild,
            initialized,
            hasMultipleChildren: mappedChildren.length > 1,
        }),
        [
            parentAccount,
            mappedChildren,
            activeStudentId,
            activeStudent,
            selectChild,
            clearActiveChild,
            initialized,
        ],
    )

    return (
        <ParentChildContext.Provider value={value}>
            {children}
        </ParentChildContext.Provider>
    )
}

export const useParentChild = () => {
    const context = useContext(ParentChildContext)
    if (!context) {
        throw new Error('useParentChild must be used within ParentChildProvider')
    }
    return context
}

export const useOptionalParentChild = () => useContext(ParentChildContext)
