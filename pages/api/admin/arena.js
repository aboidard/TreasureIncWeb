import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// GET /api/admin/arena?week=2026-12-28 -> Maestro GET /admin/arena: the last weeks of the arena, and the participation,
// the opponents and the skills of one of them (the one under way without week)
export default adminHandler(['GET'], (req, res) => {
    const { week } = req.query
    if (week !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(week)) {
        return res.status(400).json({ error: 'invalid_week', message: 'Semaine invalide : une date AAAA-MM-JJ est attendue.' })
    }
    return proxyToMaestro(res, { method: 'GET', path: `/admin/arena${week ? `?week=${week}` : ''}` })
})
