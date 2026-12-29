import { adminHandler, proxyToMaestro } from '@/utils/maestro'

const CODE = /^[a-z0-9_-]{1,40}$/

// PUT /api/admin/events/:code -> Maestro PUT /admin/events/{code}: creates or replaces the event
// body: { name, nameEn, namePt, description, descriptionEn, descriptionPt, image, level, biome, floors, kind, partySize, boss,
// rewards: { gems, money, items, minRarity }, maxPerDay, start, end, enabled, sortOrder }; the engine checks the values
// and answers 400 with the reason.
// DELETE /api/admin/events/:code -> Maestro DELETE /admin/events/{code}
export default adminHandler(['PUT', 'DELETE'], (req, res) => {
    const { code } = req.query
    if (typeof code !== 'string' || !CODE.test(code)) {
        return res.status(400).json({ error: 'invalid_code', message: 'Code invalide : 1 à 40 minuscules, chiffres, - ou _.' })
    }
    const path = `/admin/events/${encodeURIComponent(code)}`
    if (req.method === 'DELETE') return proxyToMaestro(res, { method: 'DELETE', path })
    const {
        name, nameEn, namePt, description, descriptionEn, descriptionPt, image, level, biome, floors, kind, partySize, boss,
        rewards, maxPerDay, start, end, enabled, sortOrder,
    } = req.body || {}
    return proxyToMaestro(res, {
        method: 'PUT',
        path,
        body: {
            name, nameEn: nameEn ?? null, namePt: namePt ?? null, description: description ?? null,
            descriptionEn: descriptionEn ?? null, descriptionPt: descriptionPt ?? null, image: image ?? null, level,
            biome: biome ?? null, floors,
            kind: kind ?? null, partySize: partySize ?? null, boss: boss ?? null,
            rewards: rewards ?? null, maxPerDay, start: start ?? null, end: end ?? null, enabled, sortOrder,
        },
    })
})
