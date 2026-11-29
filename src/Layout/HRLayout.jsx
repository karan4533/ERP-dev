import { useEffect, useState } from 'react'
import HRRoutes from '../Routes/HRRoutes'
import { useLocation } from 'react-router-dom'
import FinancialContextBar from '../Common/Finance/FinancialContextBar'
import { IntegrationNotice } from '../Common/ui'
import AppShell from './AppShell'
import { getHrHydrateError, hydrateHrStore } from '../Pages/HR/domain/hrStore'

const HRLayout = () => {
    const { pathname } = useLocation()
    const isPayroll = pathname.startsWith('/hr/payroll')
    const [hrReady, setHrReady] = useState(false)
    const [hrError, setHrError] = useState(null)

    useEffect(() => {
        let live = true
        setHrReady(false)
        setHrError(null)
        hydrateHrStore()
            .then(() => {
                if (live) setHrReady(true)
            })
            .catch((error) => {
                if (live) setHrError(error?.message || getHrHydrateError() || 'HR API failed to load')
            })
        return () => {
            live = false
        }
    }, [])

    return (
        <AppShell roleKey='hr'>
            {hrError ? (
                <IntegrationNotice
                    state='failed'
                    title='HR data could not be loaded from the API'
                    description={`${hrError} Changes are not saved while the API is unavailable. Start the backend and refresh.`}
                    action={(
                        <button type='button' className='text-sm font-semibold underline' onClick={() => window.location.reload()}>
                            Retry
                        </button>
                    )}
                />
            ) : !hrReady ? (
                <IntegrationNotice state='syncing' title='Loading HR records' description='Fetching employees, leave and payroll from the QMIS API.' />
            ) : isPayroll ? (
                <FinancialContextBar
                    label='Payroll processing context'
                    period='September 2026'
                    lockState='Open'
                    source='QMIS API (PostgreSQL)'
                    integration='Connected'
                />
            ) : (
                <IntegrationNotice
                    state='connected'
                    title='HR workspace connected to the QMIS API'
                    description='Employees, leave, payroll and HR workflow records are read from and saved to the backend database.'
                />
            )}
            {hrReady ? <HRRoutes /> : null}
        </AppShell>
    )
}

export default HRLayout
