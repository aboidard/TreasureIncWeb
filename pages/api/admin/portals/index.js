import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// GET /api/admin/portals -> Maestro GET /admin/portals: every portal, enabled or not, with every character of the
// game and the usual rates of the ranks (to edit them)
export default adminHandler(['GET'], (req, res) => proxyToMaestro(res, { method: 'GET', path: '/admin/portals' }))
