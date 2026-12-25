import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// the file holds the pictures of the news
export const config = { api: { bodyParser: { sizeLimit: '40mb' } } }

// POST /api/admin/config/import -> Maestro POST /admin/config/import
// body: { config, events, portals, characters, news, deleteEvents, deletePortals, deleteNews, confirmation }
// the engine saves the items one by one: allow a few minutes
export default adminHandler(['POST'], (req, res) =>
    proxyToMaestro(res, { method: 'POST', path: '/admin/config/import', body: req.body ?? null, minTimeoutMs: 300000 }))
