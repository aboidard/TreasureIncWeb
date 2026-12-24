import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// GET /api/admin/config/export -> Maestro GET /admin/config/export: the events, portals, characters of the game
// and news, as a file to import in another environment
export default adminHandler(['GET'], (req, res) =>
    proxyToMaestro(res, { method: 'GET', path: '/admin/config/export', minTimeoutMs: 60000 }))
