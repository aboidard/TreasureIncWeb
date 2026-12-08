import React, { useEffect, useState } from 'react'
import Item from '@/components/Item'
import ChestSummary from '@/components/ChestSummary'
import ChestFilters from '@/components/ChestFilters'
import { useItems } from '@/hooks/items'
import { filterItems } from '@/utils/chestItems'
import { Loader } from '@/components/Loader'
import { scrollToTop } from '@/utils/window'

const PAGE_SIZE = 24
const NO_FILTERS = { search: '', rarity: '', type: '', sort: 'rarity' }


function ItemsList({ idUser }) {
    const { items, loading, error } = useItems(idUser)
    const [filters, setFilters] = useState(NO_FILTERS)
    const [shown, setShown] = useState(PAGE_SIZE)
    const [buttonTopVisible, setButtonTopVisible] = useState(false)
    const filtered = filterItems(items, filters)

    useEffect(() => {
        const handleScroll = () => {
            const { scrollTop, scrollHeight, clientHeight } = document.documentElement
            // affichage des objets suivants à l'approche du bas de l'écran
            if (scrollHeight - scrollTop - clientHeight < 300) setShown(count => count + PAGE_SIZE)
            // on affiche le bouton pour revenir en haut de l'écran apres un scroll de 300
            setButtonTopVisible(scrollTop > 300)
        }
        window.addEventListener("scroll", handleScroll, false)
        return () => window.removeEventListener("scroll", handleScroll, false)
    }, [])

    const changeFilters = next => {
        setFilters(next)
        setShown(PAGE_SIZE)
    }

    if (loading) return <Loader> Loading...</Loader>
    if (error) return <p className="text-center text-white">Unable to load this chest. Check the player ID.</p>
    if (items.length === 0) return <p className="text-center text-white">This chest is empty.</p>

    return (<div className="w-full max-w-5xl mx-auto px-2">
        <ChestSummary items={items} rarity={filters.rarity} onRarity={rarity => changeFilters({ ...filters, rarity })} />
        <ChestFilters filters={filters} onChange={changeFilters} />
        <p className="text-center text-xs text-gray-400 mb-2">
            {filtered.length} of {items.length} items
        </p>
        <div className="grid lg:grid-cols-4 md:grid-cols-3 sm:grid-cols-2 gap-4 justify-items-center">
            {filtered.slice(0, shown).map(item => <Item key={item.id} itemInfo={item} />)}
        </div>
        {shown < filtered.length &&
            <button type="button" className="block mx-auto mt-4 py-2 px-4 rounded-md bg-gray-900 text-white text-sm"
                onClick={() => setShown(shown + PAGE_SIZE)}>Show more</button>}
        {buttonTopVisible && <button className="fixed text-3xl rounded-md right-6 bottom-3 py-2 px-4 bg-red-700 text-white" onClick={scrollToTop}>🠕</button>}
    </div>
    )
}

export default ItemsList
