import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// PUT /api/admin/settings/min-client-version -> Maestro PUT /admin/settings/min-client-version
// body: { version } (e.g. "0.22", "0" for any version)
export default adminHandler(['PUT'], (req, res) => {
    const { version } = req.body || {}
    return proxyToMaestro(res, { method: 'PUT', path: '/admin/settings/min-client-version', body: { version } })
})
