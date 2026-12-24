import { adminHandler, invalidNewsCode, proxyToMaestro } from '@/utils/maestro'

// POST /api/admin/news/:code/unpublish -> Maestro POST /admin/news/{code}/unpublish: kept aside; answers every article
export default adminHandler(['POST'], (req, res) => {
    const { code } = req.query
    if (invalidNewsCode(res, code)) return undefined
    return proxyToMaestro(res, { method: 'POST', path: `/admin/news/${code}/unpublish` })
})
