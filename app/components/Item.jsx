import { useEffect, useRef, useState } from 'react'

function Item({ itemInfo }) {
    // info card: shown on hover with a mouse, toggled by a tap on a touch screen
    const [open, setOpen] = useState(false)
    const cardRef = useRef(null)
    const pointerRef = useRef('mouse')

    useEffect(() => {
        if (!open) return
        const closeOutside = e => { if (!cardRef.current.contains(e.target)) setOpen(false) }
        const closeOnEscape = e => { if (e.key === 'Escape') setOpen(false) }
        document.addEventListener('pointerdown', closeOutside)
        document.addEventListener('keydown', closeOnEscape)
        return () => {
            document.removeEventListener('pointerdown', closeOutside)
            document.removeEventListener('keydown', closeOnEscape)
        }
    }, [open])

    let rarityColor = getRarityColor(itemInfo.rarity)

    let fontSize;
    if (itemInfo.name.length >= 27)
        fontSize = "text-2xs my-1"
    else if (itemInfo.name.length >= 20)
        fontSize = "text-xs  my-0.5"
    else
        fontSize = "text-md"

    return (
        <div ref={cardRef} tabIndex={0} className="relative cursor-pointer bg-black text-white rounded-xl p-8 flex flex-col items-center w-56"
            onPointerEnter={e => { if (e.pointerType === 'mouse') setOpen(true) }}
            onPointerLeave={e => { if (e.pointerType === 'mouse') setOpen(false) }}
            onPointerDown={e => { pointerRef.current = e.pointerType }}
            onClick={() => { if (pointerRef.current !== 'mouse') setOpen(!open) }}
            onKeyDown={e => { if (e.key === 'Enter') setOpen(!open) }}
            onBlur={() => setOpen(false)}>
            <span className={`-mx-10 text-${rarityColor} ${fontSize}`}>{itemInfo.name}</span>
            <img className="pixelImage" width="100" height="100" src={"/assets/" + itemInfo.graphics + ".png"} alt="logo" />
            <span className="text-xs text-gray-400">{itemInfo.type} - {itemInfo.price.toLocaleString('en-US')}</span>
            {open &&
                <div role="tooltip" className="absolute top-0 left-0 right-0 min-h-full z-10 flex flex-col justify-center gap-2 p-4 text-center rounded-xl border-2 border-gray-500 bg-gray-900 shadow-lg">
                    <span className={`text-sm text-${rarityColor}`}>{itemInfo.name}</span>
                    <span className="text-xs text-gray-400">{itemInfo.rarity} - {itemInfo.type}</span>
                    <span className="text-xs">Value: {itemInfo.price.toLocaleString('en-US')}</span>
                    {itemInfo.description && <span className="text-xs text-gray-300 readableFont">{itemInfo.description}</span>}
                </div>}
        </div>
    )
}

export default Item

export function getRarityColor(rarity) {
    let rarityColor;
    switch (rarity) {
        case 'Uncommon':
            rarityColor = "green-700"
            break
        case 'Rare':
            rarityColor = "blue-700"
            break
        case 'Epic':
            rarityColor = "purple-700"
            break
        case 'Legendary':
            rarityColor = "red-700"
            break
        default:
            rarityColor = "white-700"
    }
    return rarityColor
}