import { adminHandler, invalidNewsCode, proxyToMaestro } from '@/utils/maestro'

// POST /api/admin/news/:code/publish -> Maestro POST /admin/news/{code}/publish
// body: { position } from 1: publishes the article, publishes an old one again or moves it; answers every article
export default adminHandler(['POST'], (req, res) => {
    const { code } = req.query
    if (invalidNewsCode(res, code)) return undefined
    return proxyToMaestro(res, {
        method: 'POST', path: `/admin/news/${code}/publish`, body: { position: req.body?.position ?? null },
    })
})
