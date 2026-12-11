import texts from '../../data/itemTexts.json'
import { format } from '@/utils/string'

// rarities from the lowest to the highest; the API sends them with or without a capital
export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary']

// "stats.slot" of an equipment (see Equipment.Slot in the engine); an item without stats is a treasure
const SLOTS = { 1: 'Helmet', 2: 'Armor', 3: 'Weapon', 4: 'Shield', 5: 'Boots', 6: 'Gloves', 7: 'Ring', 8: 'Amulet', 9: 'Talisman' }
const TREASURE = 'Treasure'
export const TYPES = [TREASURE, ...Object.values(SLOTS)]

export const SORTS = {
    rarity: { label: 'Rarity', compare: (a, b) => rarityRank(b) - rarityRank(a) || b.price - a.price },
    priceDesc: { label: 'Highest value', compare: (a, b) => b.price - a.price },
    priceAsc: { label: 'Lowest value', compare: (a, b) => a.price - b.price },
    name: { label: 'Name A-Z', compare: (a, b) => a.name.localeCompare(b.name, 'fr') },
    newest: { label: 'Newest', compare: (a, b) => new Date(b.createdat) - new Date(a.createdat) },
}

export function rarityRank(item) {
    return RARITIES.indexOf(item.rarity)
}

// an item stores keys, not text: a noun ("noun.babiole") and an adjective ("adj.terne"), or a whole name, and a
// description key (data/itemTexts.json, from the client's strings.csv); what is not a key is shown as it is
const text = key => texts[key] || key
const capitalized = value => value.charAt(0).toUpperCase() + value.slice(1)

export function itemName({ name, adjective }) {
    return capitalized(adjective ? format(text('item.name'), text(name), text(adjective)) : text(name))
}

export function normalizeItem(item) {
    const rarity = RARITIES.find(r => r.toLowerCase() === String(item.rarity).toLowerCase()) || RARITIES[0]
    return {
        ...item, rarity, type: SLOTS[item.stats?.slot] || TREASURE,
        name: itemName(item), description: item.description && text(item.description),
    }
}

// lower case without accents, so that "epee" finds "épée"
function searchable(text) {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function filterItems(items, { search, rarity, type, sort }) {
    const query = searchable(search.trim())
    return items
        .filter(item => (!rarity || item.rarity === rarity)
            && (!type || item.type === type)
            && searchable(item.name).includes(query))
        .sort(SORTS[sort].compare)
}

export function summarize(items) {
    const counts = Object.fromEntries(RARITIES.map(r => [r, 0]))
    let totalValue = 0
    items.forEach(item => {
        counts[item.rarity]++
        totalValue += item.price
    })
    const best = [...items].sort(SORTS.rarity.compare)[0]
    return { counts, totalValue, best }
}
