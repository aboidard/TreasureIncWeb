import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// PUT /api/admin/settings/maintenance -> Maestro PUT /admin/settings/maintenance
// body: { enabled, reason, start, end } (start / end: ISO-8601 or null)
export default adminHandler(['PUT'], (req, res) => {
    const { enabled, reason, start, end } = req.body || {}
    return proxyToMaestro(res, {
        method: 'PUT',
        path: '/admin/settings/maintenance',
        body: { enabled, reason: reason ?? null, start: start ?? null, end: end ?? null },
    })
})
