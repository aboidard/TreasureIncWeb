import fs from 'fs'
import path from 'path'
import { adminHandler, proxyToMaestro } from '@/utils/maestro'

// GET /api/admin/characters -> Maestro GET /admin/characters: every character of the game (name, rank, sprite, stats
// at level 1, skills, tiers of the duplicates), the skills a character may have and the default tiers of each rank.
// GET /api/admin/characters?sprites=1: the sprites of public/assets/characters, to choose the one of a character.
export default adminHandler(['GET'], (req, res) => {
    if (req.query.sprites) {
        const dir = path.join(process.cwd(), 'public', 'assets', 'characters')
        let sprites = []
        try {
            sprites = fs.readdirSync(dir).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)).sort()
        } catch {
            // no picture: the sprite is typed by hand
        }
        return res.status(200).json({ sprites })
    }
    return proxyToMaestro(res, { method: 'GET', path: '/admin/characters' })
})
