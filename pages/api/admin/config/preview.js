import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// an export holds every character of the game, and the pictures of the news
export const config = { api: { bodyParser: { sizeLimit: '40mb' } } }

// POST /api/admin/config/preview -> Maestro POST /admin/config/preview
// body: an exported file; answers what importing it would change, without changing anything
export default adminHandler(['POST'], (req, res) =>
    proxyToMaestro(res, { method: 'POST', path: '/admin/config/preview', body: req.body ?? null, minTimeoutMs: 60000 }))
