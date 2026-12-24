import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// 600 KB of picture are 800 KB of base64
export const config = { api: { bodyParser: { sizeLimit: '1mb' } } }

// POST /api/admin/news-images -> Maestro POST /admin/news/images
// body: { mime, data (base64) }; answers { id, image: "upload:<id>", mime, bytes }
export default adminHandler(['POST'], (req, res) => {
    const { mime, data } = req.body || {}
    return proxyToMaestro(res, { method: 'POST', path: '/admin/news/images', body: { mime: mime ?? null, data: data ?? null } })
})
