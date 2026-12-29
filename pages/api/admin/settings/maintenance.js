import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// PUT /api/admin/settings/maintenance -> Maestro PUT /admin/settings/maintenance
// body: { enabled, reason, reasonEn, reasonPt, start, end } (start / end: ISO-8601 or null)
export default adminHandler(['PUT'], (req, res) => {
    const { enabled, reason, reasonEn, reasonPt, start, end } = req.body || {}
    return proxyToMaestro(res, {
        method: 'PUT',
        path: '/admin/settings/maintenance',
        body: {
            enabled, reason: reason ?? null, reasonEn: reasonEn ?? null, reasonPt: reasonPt ?? null,
            start: start ?? null, end: end ?? null,
        },
    })
})
