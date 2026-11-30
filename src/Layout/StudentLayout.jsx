import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import StudentRoutes from '../Routes/StudentRoutes'
import { ActiveStudentProvider } from '../context/ActiveStudentContext'
import { DEFAULT_STUDENT_PROFILE } from '../Pages/Student/studentPortalConfig'
import { isApiStudentsEnabled } from '../services/apiClient'
import { getMyStudentApi, mapMyStudentProfile } from '../services/studentsApi'
import AppShell from './AppShell'

const PortalMessage = ({ children, role = 'status' }) => (
    <div className='flex min-h-screen items-center justify-center bg-[var(--erp-canvas)] px-6 text-center text-sm text-[var(--erp-slate)]' role={role}>
        {children}
    </div>
)

/**
 * With the server connected the signed-in student is loaded from the database (the student linked to this
 * login). The built-in demo profile is used only when the API is off, so a real student never sees another
 * student's details.
 */
const StudentLayout = () => {
    const navigate = useNavigate()
    const { logout } = useAuth()
    const apiMode = isApiStudentsEnabled()
    const [state, setState] = useState(() => ({
        status: apiMode ? 'loading' : 'ready',
        profile: DEFAULT_STUDENT_PROFILE,
        message: '',
    }))

    useEffect(() => {
        if (!apiMode) return undefined
        let cancelled = false
        getMyStudentApi()
            .then((row) => {
                if (cancelled) return
                const profile = mapMyStudentProfile(row)
                setState(profile
                    ? { status: 'ready', profile, message: '' }
                    : { status: 'error', profile: null, message: 'No student profile is linked to this login.' })
            })
            .catch((error) => {
                if (!cancelled) {
                    setState({
                        status: 'error',
                        profile: null,
                        message: error?.message || 'Could not load your student profile.',
                    })
                }
            })
        return () => { cancelled = true }
    }, [apiMode])

    if (state.status === 'loading') return <PortalMessage>Loading your student workspace…</PortalMessage>
    if (state.status === 'error') {
        return (
            <PortalMessage role='alert'>
                <div className='space-y-4'>
                    <p>{state.message}</p>
                    <button
                        type='button'
                        onClick={() => { logout(); navigate('/signin') }}
                        className='rounded-md border border-[#515DEF] px-4 py-2 text-[#515DEF] hover:bg-[#515DEF] hover:text-white'
                    >
                        Sign out
                    </button>
                </div>
            </PortalMessage>
        )
    }

    return (
        <ActiveStudentProvider student={state.profile} portalMode='student' routePrefix='/student'>
            <AppShell roleKey='student'>
                <StudentRoutes />
            </AppShell>
        </ActiveStudentProvider>
    )
}

export default StudentLayout
