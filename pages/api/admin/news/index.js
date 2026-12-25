import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// GET /api/admin/news -> Maestro GET /admin/news: every article, the published ones first in their order
export default adminHandler(['GET'], (req, res) => proxyToMaestro(res, { method: 'GET', path: '/admin/news' }))
