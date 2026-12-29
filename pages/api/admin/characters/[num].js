import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// PUT /api/admin/characters/:num -> Maestro PUT /admin/characters/{num}: replaces the character, written at once to
// PostgreSQL by the engine. body: { name, nameEn, namePt, rank, sprite, stats: { for, con, agi, luk }, skills: [id],
// tiers: [{ duplicates, statsPercent } | { duplicates, skill }] }; the engine answers 400 with the reason.
export default adminHandler(['PUT'], (req, res) => {
    const { num } = req.query
    if (typeof num !== 'string' || !/^\d{1,6}$/.test(num) || Number(num) < 1) {
        return res.status(400).json({ error: 'invalid_num', message: 'Numéro de personnage invalide.' })
    }
    const { name, nameEn, namePt, rank, sprite, stats, skills, tiers } = req.body || {}
    return proxyToMaestro(res, {
        method: 'PUT',
        path: `/admin/characters/${num}`,
        body: { name, nameEn: nameEn || null, namePt: namePt || null, rank, sprite: sprite || null, stats, skills, tiers },
    })
})
