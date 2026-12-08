import { useEffect, useState } from 'react'
import { apiFetch } from '@/utils/api'
import { format } from '@/utils/string'
import { normalizeItem } from '@/utils/chestItems'
import getConfig from 'next/config'

const { publicRuntimeConfig: config } = getConfig()

/**
 * every item of the user: without a limit the API sends them all, which filtering, sorting
 * and the summary need
 */
export function useItems(id) {
    const [state, setState] = useState({ items: [], loading: true, error: false })

    useEffect(() => {
        let outdated = false
        setState({ items: [], loading: true, error: false })
        apiFetch(format(config.chestEndpointItems, id), { method: 'GET' })
            .then(response => {
                if (response != null && !Array.isArray(response)) throw new Error("unexpected response")
                if (!outdated) setState({ items: (response || []).map(normalizeItem), loading: false, error: false })
            })
            .catch(() => {
                if (!outdated) setState({ items: [], loading: false, error: true })
            })
        return () => { outdated = true }
    }, [id])

    return state
}
