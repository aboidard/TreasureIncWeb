import { RARITIES, TYPES, SORTS } from '@/utils/chestItems'

const fieldClass = "w-full py-2 px-2 text-sm text-white bg-gray-900 rounded-md focus:outline-none focus:bg-white focus:text-gray-900"

function Select({ label, value, onChange, children }) {
    return (
        <label className="text-xs text-gray-400">
            {label}
            <select className={fieldClass} value={value} onChange={e => onChange(e.target.value)}>
                {children}
            </select>
        </label>
    )
}

function ChestFilters({ filters, onChange }) {
    const set = key => value => onChange({ ...filters, [key]: value })

    return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
            <label className="text-xs text-gray-400">
                Name
                <input type="search" className={fieldClass} placeholder="Search an item" autoComplete="off"
                    value={filters.search} onChange={e => set('search')(e.target.value)} />
            </label>
            <Select label="Rarity" value={filters.rarity} onChange={set('rarity')}>
                <option value="">All rarities</option>
                {RARITIES.map(r => <option key={r} value={r}>{r}</option>)}
            </Select>
            <Select label="Type" value={filters.type} onChange={set('type')}>
                <option value="">All types</option>
                {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </Select>
            <Select label="Sort by" value={filters.sort} onChange={set('sort')}>
                {Object.entries(SORTS).map(([key, sort]) => <option key={key} value={key}>{sort.label}</option>)}
            </Select>
        </div>
    )
}

export default ChestFilters
