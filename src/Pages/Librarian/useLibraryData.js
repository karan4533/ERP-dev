import { useCallback, useEffect, useState } from 'react'
import {
    getBookRequests,
    getCatalogBooks,
    getIssuedBooks,
    getLibraryMembers,
    hydrateLibraryFromApi,
    libraryApiMode,
} from './libraryData'

const snapshot = () => ({
    catalog: getCatalogBooks(),
    issued: getIssuedBooks(),
    requests: getBookRequests(),
    members: getLibraryMembers(),
})

/**
 * Library data for a screen. Signed in, it loads books, loans, members and requests from PostgreSQL
 * and exposes `loading` / `error` so the screen can show real states. `reload()` re-reads the server.
 */
export default function useLibraryData() {
    const [data, setData] = useState(snapshot)
    const [status, setStatus] = useState(() => (libraryApiMode() ? 'loading' : 'ready'))
    const [error, setError] = useState('')

    const reload = useCallback(async () => {
        if (!libraryApiMode()) {
            setData(snapshot())
            setStatus('ready')
            return
        }
        try {
            await hydrateLibraryFromApi()
            setData(snapshot())
            setError('')
            setStatus('ready')
        } catch (failure) {
            setError(failure?.message || 'Library data could not be loaded from the server.')
            setStatus('error')
        }
    }, [])

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        reload()
    }, [reload])

    return { ...data, status, error, loading: status === 'loading', reload, apiMode: libraryApiMode() }
}
