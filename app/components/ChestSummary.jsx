import { RARITIES, summarize } from '@/utils/chestItems'
import { getRarityColor } from '@/components/Item'

// whole chest, whatever the filters; a click on a rarity filters on it
function ChestSummary({ items, rarity, onRarity }) {
    const { counts, totalValue, best } = summarize(items)

    return (
        <section className="bg-gray-900 text-white rounded-xl p-4 mb-4">
            <div className="flex flex-wrap justify-around text-center gap-4 mb-4">
                <div>
                    <div className="text-xs text-gray-400">Items</div>
                    <div className="text-xl">{items.length}</div>
                </div>
                <div>
                    <div className="text-xs text-gray-400">Total value</div>
                    <div className="text-xl">{totalValue.toLocaleString('en-US')}</div>
                </div>
                <div>
                    <div className="text-xs text-gray-400">Best item</div>
                    <div className={`bg-black rounded px-2 text-${getRarityColor(best.rarity)}`}>{best.name}</div>
                    <div className="text-xs text-gray-400">{best.rarity} - {best.price.toLocaleString('en-US')}</div>
                </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
                {RARITIES.map(r => (
                    <button key={r} type="button" onClick={() => onRarity(rarity === r ? '' : r)} aria-pressed={rarity === r}
                        className={`bg-black rounded-md px-3 py-2 text-xs border-2 ${rarity === r ? 'border-white' : 'border-black'} text-${getRarityColor(r)}`}>
                        {r} : {counts[r]}
                    </button>
                ))}
            </div>
        </section>
    )
}

export default ChestSummary
