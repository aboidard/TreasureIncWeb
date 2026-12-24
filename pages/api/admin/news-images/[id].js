import { adminHandler, proxyImageFromMaestro } from '@/utils/maestro'

// GET /api/admin/news-images/:id -> Maestro GET /admin/news/images/{id}: the bytes of a picture of the news
export default adminHandler(['GET'], (req, res) => {
    const { id } = req.query
    if (typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) {
        return res.status(404).json({ error: 'not_found', message: 'Image introuvable.' })
    }
    return proxyImageFromMaestro(res, `/admin/news/images/${id}`)
})
