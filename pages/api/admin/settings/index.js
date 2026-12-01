import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// GET /api/admin/settings -> Maestro GET /admin/settings (maintenance, oldest Unity client version)
export default adminHandler(['GET'], (req, res) =>
    proxyToMaestro(res, { method: 'GET', path: '/admin/settings' }))
