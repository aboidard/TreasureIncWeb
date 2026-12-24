import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// PUT /api/admin/settings/test-client-version -> Maestro PUT /admin/settings/test-client-version
// body: { version } (e.g. "0.32", "" for no version under internal test)
export default adminHandler(['PUT'], (req, res) => {
    const { version } = req.body || {}
    return proxyToMaestro(res, { method: 'PUT', path: '/admin/settings/test-client-version', body: { version } })
})
