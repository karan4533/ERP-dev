import { useEffect } from 'react'
import AppShell from './AppShell'

/**
 * `hydrate` (optional) is an async function that pulls the role's API-backed
 * data into the shared stores once when the portal mounts.
 */
const createPortalLayout = ({ roleKey, RoutesComponent, showBreadcrumb, hydrate }) => {
    const PortalLayout = () => {
        useEffect(() => {
            if (typeof hydrate !== 'function') return
            Promise.resolve()
                .then(hydrate)
                .catch((error) => console.error(`${roleKey} API hydrate failed`, error))
        }, [])

        return (
            <AppShell roleKey={roleKey} showBreadcrumb={showBreadcrumb}>
                <RoutesComponent />
            </AppShell>
        )
    }

    PortalLayout.displayName = `${RoutesComponent.displayName || RoutesComponent.name || 'Portal'}Layout`
    return PortalLayout
}

export default createPortalLayout
