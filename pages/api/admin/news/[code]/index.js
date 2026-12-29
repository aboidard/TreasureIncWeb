import { adminHandler, invalidNewsCode, proxyToMaestro } from '@/utils/maestro'

// PUT /api/admin/news/:code -> Maestro PUT /admin/news/{code}: creates the article, not published, or replaces its content
// body: { category, title, titleEn, titlePt, summary, summaryEn, summaryPt, image, body, bodyEn, bodyPt }; the engine
// checks the values
// DELETE /api/admin/news/:code -> Maestro DELETE /admin/news/{code}
export default adminHandler(['PUT', 'DELETE'], (req, res) => {
    const { code } = req.query
    if (invalidNewsCode(res, code)) return undefined
    const path = `/admin/news/${code}`
    if (req.method === 'DELETE') return proxyToMaestro(res, { method: 'DELETE', path })
    const { category, title, titleEn, titlePt, summary, summaryEn, summaryPt, image, body, bodyEn, bodyPt } = req.body || {}
    return proxyToMaestro(res, {
        method: 'PUT',
        path,
        body: {
            category: category ?? null, title: title ?? null, titleEn: titleEn ?? null, titlePt: titlePt ?? null,
            summary: summary ?? null, summaryEn: summaryEn ?? null, summaryPt: summaryPt ?? null, image: image ?? null,
            body: body ?? null, bodyEn: bodyEn ?? null, bodyPt: bodyPt ?? null,
        },
    })
})
