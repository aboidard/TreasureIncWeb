import { adminHandler, proxyToMaestro } from '@/utils/maestro'

const CODE = /^[a-z0-9_-]{1,40}$/

// PUT /api/admin/portals/:code -> Maestro PUT /admin/portals/{code}: creates or replaces the portal, written at once to
// PostgreSQL by the engine. body: { name, nameEn, namePt, image, cost, currency ('gems' | 'money'), enabled, sortOrder,
// pityRank, pityDraws, tokens, dailyDiscount, characters: [{ num, rate, featured, exchangeFrom }] } (rate in percent, 3 decimals at most,
// 100 in all); the engine answers 400 with the reason. pityRank, pityDraws, tokens and dailyDiscount: null erases them, left out
// keeps them.
// DELETE /api/admin/portals/:code -> Maestro DELETE /admin/portals/{code}
export default adminHandler(['PUT', 'DELETE'], (req, res) => {
    const { code } = req.query
    if (typeof code !== 'string' || !CODE.test(code)) {
        return res.status(400).json({ error: 'invalid_code', message: 'Code invalide : 1 à 40 minuscules, chiffres, - ou _.' })
    }
    const path = `/admin/portals/${encodeURIComponent(code)}`
    if (req.method === 'DELETE') return proxyToMaestro(res, { method: 'DELETE', path })
    const { name, nameEn, namePt, image, cost, currency, enabled, sortOrder, pityRank, pityDraws, tokens, dailyDiscount, characters } = req.body || {}
    return proxyToMaestro(res, {
        method: 'PUT',
        path,
        body: {
            name, nameEn: nameEn ?? null, namePt: namePt ?? null, image: image ?? null, cost, currency, enabled, sortOrder,
            pityRank, pityDraws, tokens, dailyDiscount, characters,
        },
    })
})
