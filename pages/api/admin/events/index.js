import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// GET /api/admin/events -> Maestro GET /admin/events: every event, open or not
export default adminHandler(['GET'], (req, res) => proxyToMaestro(res, { method: 'GET', path: '/admin/events' }))
