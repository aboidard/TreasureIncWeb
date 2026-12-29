import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// POST /api/admin/gifts -> Maestro POST /admin/gifts (puts a gift in the gift box of the players)
// body: { title, titleEn, titlePt, reward: { gems, money, items, rarity }, players: { activeDays, inactiveDays, createdDays, publicKeys }, expiresInDays }
// The engine checks the values and answers 400 with the reason. Maestro waits up to
// maestro.engine.gift-timeout (30 s) for the engine: allow more than that.
export default adminHandler(['POST'], (req, res) => {
    const { title, titleEn, titlePt, reward, players, expiresInDays } = req.body || {}
    return proxyToMaestro(res, {
        method: 'POST',
        path: '/admin/gifts',
        body: {
            title, titleEn: titleEn || undefined, titlePt: titlePt || undefined, reward, players: players ?? undefined,
            expiresInDays: expiresInDays ?? undefined,
        },
        minTimeoutMs: 45000,
    })
})
