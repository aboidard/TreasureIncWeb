import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { adminFetch, formatDate, formatValue, fromLocalInput, toLocalInput } from '@/utils/adminApi'
import { Button, ConfirmDialog, ErrorBanner, Panel, Spinner, SuccessBanner, LangRow, TranslatedField, inputClassName } from './ui'

// the limits of the engine (Portal.java)
const CODE = /^[a-z0-9_-]{1,40}$/
const MAX_NAME = 100
const MAX_IMAGE = 500
const MAX_COST = 10000000
const MAX_PITY_DRAWS = 10000
const MAX_TOKENS = 10000
/** The price of the draw of the daily discount, in percent of the price of a draw. */
const DISCOUNT_PERCENT = 10
/** The usual delay before a new character may be bought with tokens. */
const EXCHANGE_DELAY_DAYS = 30
/** 100 %, in thousandths of a percent: the rates are handled as whole thousandths, as the engine keeps them. */
const TOTAL = 100000
const RATE = /^\d{1,3}(?:[.,]\d{1,3})?$/

const RANKS = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D']
/** The chance of each S, SS and SSS character with the automatic computation, in thousandths: 1 %, 0.5 %, 0.1 %. */
const FIXED_RATES = { S: 1000, SS: 500, SSS: 100 }
/** The weight of a character of the other ranks with the automatic computation, when Maestro gives no usual rates. */
const DEFAULT_RANK_WEIGHTS = { A: 9, B: 17, C: 30, D: 40 }
// the colors of the ranks in the client (CharacterRank in GameCharacter.cs)
const RANK_COLORS = {
    SSS: 'text-pink-400', SS: 'text-orange-500', S: 'text-yellow-300', A: 'text-purple-400',
    B: 'text-blue-400', C: 'text-green-400', D: 'text-gray-400',
}
const CURRENCIES = [
    { id: 'gems', label: 'Gemmes', unit: 'gemmes' },
    { id: 'money', label: 'Or', unit: 'or' },
]

const EMPTY_PORTAL = { code: '', name: '', nameEn: '', namePt: '', image: '', cost: 100, currency: 'gems', enabled: true, sortOrder: 0, pityRank: null, pityDraws: null, tokens: 0, dailyDiscount: false, characters: [] }

const isUrl = text => /^https?:\/\//i.test(text || '')
/** The ranks covered by a guarantee: this one and the better ones. */
const ranksFrom = rank => RANKS.slice(0, RANKS.indexOf(rank) + 1)
/** The price of the draw of the daily discount, rounded up as the engine does. */
const discountCost = cost => Math.ceil(cost * DISCOUNT_PERCENT / 100)
const currencyUnit = id => (CURRENCIES.find(c => c.id === id) || { unit: id }).unit

/** A rate typed by the admin ("4,25") -> thousandths (4250); NaN when it is not a percent with 3 decimals at most. */
function toThousandths(text) {
    const t = String(text).trim()
    if (!RATE.test(t)) return NaN
    return Math.round(parseFloat(t.replace(',', '.')) * 1000)
}

/** 4250 -> "4.25" */
function fromThousandths(n) {
    return String(Number((n / 1000).toFixed(3)))
}

function percentText(n) {
    return `${(n / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 3 })} %`
}

/**
 * Shares out a total of thousandths between keys, by weights: each gets its share rounded down, then the thousandths
 * left go one by one to the largest remainders, so that the sum is exactly the total.
 */
function shareOut(total, weights) {
    const keys = Object.keys(weights)
    const sum = keys.reduce((s, k) => s + weights[k], 0)
    if (sum <= 0) return {}
    const exact = keys.map(k => ({ k, v: total * weights[k] / sum }))
    const result = Object.fromEntries(exact.map(({ k, v }) => [k, Math.floor(v)]))
    let left = total - Object.values(result).reduce((s, v) => s + v, 0)
    exact.sort((a, b) => (b.v - Math.floor(b.v)) - (a.v - Math.floor(a.v)))
    for (let i = 0; left > 0; i = (i + 1) % exact.length, left--) result[exact[i].k] += 1
    return result
}

/** The value of a datetime-local input, this number of days from now. */
function inDays(days) {
    const d = new Date()
    d.setDate(d.getDate() + days)
    return toLocalInput(d.toISOString())
}

/** What a date field sends: the original date as it is when the field still shows it (an input has no seconds, and the
 * hour repeated in autumn is ambiguous), null when it is empty. */
const editedDate = (original, text) => original && text === toLocalInput(original) ? original : fromLocalInput(text)

function Field({ label, hint, children }) {
    return (
        <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-300">{label}</span>
            {children}
            {hint && <span className="text-xs text-gray-500">{hint}</span>}
        </label>
    )
}

/** What the client shows in place of the animated rings: the picture, or the rings when there is none. */
function PortalVisual({ image, size = 'w-40 h-40' }) {
    const [broken, setBroken] = useState(false)
    useEffect(() => { setBroken(false) }, [image])
    if (isUrl(image) && !broken) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={image} alt="" className={`${size} object-contain`} onError={() => setBroken(true)} />
    }
    return (
        <div className={`${size} rounded-full flex items-center justify-center text-center text-xs text-indigo-100 px-3`}
            style={{ background: 'radial-gradient(circle, #ffffff 0%, #8c66ff 35%, rgba(140,102,255,0.25) 60%, transparent 70%)' }}>
            {image ? (broken ? 'Image introuvable' : `Sprite « ${image} »`) : ''}
        </div>
    )
}

function StatusBadge({ enabled }) {
    return enabled
        ? <span className="bg-green-700 text-white text-xs rounded-full px-3 py-1">Visible des joueurs</span>
        : <span className="bg-gray-600 text-white text-xs rounded-full px-3 py-1">Désactivé</span>
}

/** The chance of each rank of a portal, from the strongest. */
function RankRates({ rates }) {
    return (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {(rates || []).map(r => (
                <span key={r.rank}>
                    <span className={`font-kenvector ${RANK_COLORS[r.rank] || ''}`}>{r.rank}</span>{' '}
                    {r.percent.toLocaleString('fr-FR', { maximumFractionDigits: 3 })} %
                </span>
            ))}
        </div>
    )
}

function PortalList({ portals, nameOf, onEdit, onCreate, onToggle, toggling }) {
    return (
        <Panel title="Portails d'invocation" actions={<Button onClick={onCreate}>Nouveau portail</Button>}>
            {portals.length === 0
                ? <p className="text-gray-400">Aucun portail : les joueurs ne peuvent rien invoquer.</p>
                : <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {portals.map(p => (
                        <div key={p.code} className={`flex gap-4 bg-gray-900 bg-opacity-70 rounded-lg p-4 ${p.enabled ? '' : 'opacity-70'}`}>
                            <div className="flex-shrink-0"><PortalVisual image={p.image} size="w-24 h-24" /></div>
                            <div className="flex flex-col gap-2 min-w-0 flex-grow">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-kenvector text-lg">{p.name}</span>
                                    <StatusBadge enabled={p.enabled} />
                                </div>
                                <div className="text-xs text-gray-500">{p.code} · ordre {p.sortOrder}
                                    {p.updatedAt ? ` · modifié le ${formatDate(p.updatedAt)}` : ''}</div>
                                <div className="text-sm">
                                    {formatValue(p.cost)} {currencyUnit(p.currency)} le tirage · {(p.characters || []).length} personnages
                                </div>
                                <RankRates rates={p.rates} />
                                {(p.pityRank || p.tokens > 0) &&
                                    <div className="text-xs text-gray-300">
                                        {[p.pityRank && `${p.pityRank}${p.pityRank === 'SSS' ? '' : ' ou mieux'} garanti en ${formatValue(p.pityDraws)} tirages`,
                                            p.tokens > 0 && `${formatValue(p.tokens)} jeton${p.tokens > 1 ? 's' : ''} par tirage`].filter(Boolean).join(' · ')}
                                    </div>}
                                {p.dailyDiscount &&
                                    <div className="text-xs text-red-300">
                                        Promo du jour : 1 tirage à {formatValue(discountCost(p.cost))} {currencyUnit(p.currency)}
                                    </div>}
                                {(p.characters || []).some(c => c.featured) &&
                                    <div className="text-xs text-yellow-300">
                                        Vedette : {p.characters.filter(c => c.featured).map(c => nameOf(c.num)).join(', ')}
                                    </div>}
                                <div className="flex gap-2 mt-1">
                                    <Button onClick={() => onEdit(p)}>Modifier</Button>
                                    <Button variant="ghost" disabled={toggling === p.code} onClick={() => onToggle(p)}>
                                        {toggling === p.code ? <Spinner /> : p.enabled ? 'Désactiver' : 'Activer'}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>}
        </Panel>
    )
}

/**
 * The characters of the portal and their chance: every character of the game, ticked when it is in the portal.
 * rates: {num: text typed}; a character is in the portal when it has a key. featured: {num: true} for the characters the
 * portal is about. exchangeFrom: {num: value of a datetime-local input}, when the character may be bought with tokens.
 */
function CharacterRates({ catalog, rankRates, rates, setRates, featured, setFeatured, exchangeFrom, setExchangeFrom }) {
    const [rankFilter, setRankFilter] = useState('')
    const [search, setSearch] = useState('')

    const selected = catalog.filter(c => rates[c.num] !== undefined)
    const thousandths = Object.fromEntries(selected.map(c => [c.num, toThousandths(rates[c.num])]))
    const total = Object.values(thousandths).reduce((s, v) => s + (Number.isNaN(v) ? 0 : v), 0)
    const byRank = RANKS.map(rank => ({
        rank,
        count: selected.filter(c => c.rank === rank).length,
        weight: selected.filter(c => c.rank === rank).reduce((s, c) => s + (Number.isNaN(thousandths[c.num]) ? 0 : thousandths[c.num]), 0),
    }))

    const visible = catalog.filter(c => (!rankFilter || c.rank === rankFilter)
        && (!search.trim() || c.name.toLowerCase().includes(search.trim().toLowerCase()) || String(c.num) === search.trim()))

    const toggle = c => setRates(r => {
        const next = { ...r }
        if (next[c.num] === undefined) next[c.num] = ''
        else delete next[c.num]
        return next
    })
    const selectAll = () => setRates(r => {
        const next = { ...r }
        visible.forEach(c => { if (next[c.num] === undefined) next[c.num] = '' })
        return next
    })
    const selectNone = () => setRates(r => {
        const next = { ...r }
        visible.forEach(c => { delete next[c.num] })
        return next
    })
    const apply = weights => setRates(r => {
        const next = { ...r }
        Object.entries(weights).forEach(([num, w]) => { next[num] = fromThousandths(w) })
        return next
    })
    // what the S, SS and SSS leave of 100 %, shared out between the other characters, each weighted by the usual
    // chance of its rank
    const shareRest = (others, rest) => {
        const usual = { ...DEFAULT_RANK_WEIGHTS, ...Object.fromEntries((rankRates || []).map(r => [r.rank, r.percent])) }
        return shareOut(rest, Object.fromEntries(others.map(c => [c.num, usual[c.rank] || 1])))
    }
    // S, SS and SSS get a fixed chance each; the rest is shared out between the other characters, each weighted by
    // the usual chance of its rank
    const [autoNote, setAutoNote] = useState(null)
    const autoRates = () => {
        const fixed = selected.filter(c => FIXED_RATES[c.rank] !== undefined)
        const others = selected.filter(c => FIXED_RATES[c.rank] === undefined)
        const fixedTotal = fixed.reduce((s, c) => s + FIXED_RATES[c.rank], 0)
        if (fixedTotal > TOTAL) {
            setAutoNote(`Les taux fixes des S, SS et SSS font déjà ${percentText(fixedTotal)} : retirez-en du portail.`)
            return
        }
        if (others.length === 0 && fixedTotal < TOTAL) {
            setAutoNote(`Sans personnage de rang A à D, les taux fixes ne font que ${percentText(fixedTotal)} : ajoutez-en au portail.`)
            return
        }
        const weights = Object.fromEntries(fixed.map(c => [c.num, FIXED_RATES[c.rank]]))
        Object.assign(weights, shareRest(others, TOTAL - fixedTotal))
        setAutoNote(null)
        apply(weights)
    }
    const equally = () => apply(shareOut(TOTAL, Object.fromEntries(selected.map(c => [c.num, 1]))))
    // keeps the rates of the S, SS and SSS as typed: only the other ranks are computed again
    const normalize = () => {
        const kept = selected.filter(c => FIXED_RATES[c.rank] !== undefined)
        const others = selected.filter(c => FIXED_RATES[c.rank] === undefined)
        if (kept.some(c => !(thousandths[c.num] > 0))) {
            setAutoNote('Saisissez d\'abord le taux de chaque S, SS et SSS (ou utilisez « Calcul auto »).')
            return
        }
        const rest = TOTAL - kept.reduce((s, c) => s + thousandths[c.num], 0)
        // each of the other characters needs a thousandth at least
        if (others.length === 0 ? rest !== 0 : rest < others.length) {
            setAutoNote(others.length === 0
                ? 'Sans personnage de rang A à D, impossible d\'atteindre 100 % sans toucher aux S, SS et SSS.'
                : `Les S, SS et SSS font ${percentText(TOTAL - rest)} : baissez leurs taux.`)
            return
        }
        setAutoNote(null)
        apply(shareRest(others, rest))
    }

    return (
        <fieldset className="border border-gray-700 rounded-md p-4">
            <legend className="px-2 text-sm text-gray-300">Personnages et taux de drop</legend>
            <div className="flex flex-wrap items-center gap-2 mb-3">
                <Button variant="ghost" disabled={selected.length === 0} onClick={autoRates}
                    title="SSS 0,1 %, SS 0,5 % et S 1 % par personnage ; le reste partagé entre les autres, pondéré par rang (D 40, C 30, B 17, A 9)">
                    Calcul auto
                </Button>
                <Button variant="ghost" disabled={selected.length === 0} onClick={equally}>Répartir également</Button>
                <Button variant="ghost" disabled={selected.length === 0} onClick={normalize}
                    title="Garde les taux des S, SS et SSS ; le reste est partagé entre les autres, pondéré par rang">
                    Ramener à 100 %
                </Button>
                <span className={`ml-auto font-kenvector ${total === TOTAL ? 'text-green-400' : 'text-red-300'}`}>
                    Total : {percentText(total)}
                </span>
            </div>
            {autoNote && <p className="text-red-300 text-sm mb-3">{autoNote}</p>}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs mb-3">
                {byRank.filter(r => r.count > 0).map(r => (
                    <span key={r.rank}>
                        <span className={`font-kenvector ${RANK_COLORS[r.rank]}`}>{r.rank}</span> {percentText(r.weight)}
                        <span className="text-gray-500"> ({r.count})</span>
                    </span>
                ))}
                {selected.length === 0 && <span className="text-gray-400">Cochez les personnages du portail.</span>}
            </div>
            <p className="text-xs text-gray-500 mb-3">
                Vedette : quand ce personnage est invoqué, sa tête apparaît en ombre, les yeux brillants, juste avant le
                cercle de son rang. Son taux ne change pas.
            </p>
            <p className="text-xs text-gray-500 mb-3">
                Échange dès le : date à partir de laquelle ce personnage s&apos;achète avec des jetons (heure de ce navigateur).
                Vide : dès que le portail est activé. Pour un nouveau personnage, « +{EXCHANGE_DELAY_DAYS} j » propose
                {' '}{EXCHANGE_DELAY_DAYS} jours à partir de maintenant.
            </p>
            <div className="flex flex-wrap items-end gap-2 mb-3">
                <input className={inputClassName} placeholder="Chercher un personnage" value={search} onChange={e => setSearch(e.target.value)} />
                <select className={inputClassName} value={rankFilter} onChange={e => setRankFilter(e.target.value)}>
                    <option value="">Tous les rangs</option>
                    {RANKS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <Button variant="ghost" onClick={selectAll}>Tout cocher</Button>
                <Button variant="ghost" onClick={selectNone}>Tout décocher</Button>
                <span className="text-xs text-gray-500">{selected.length} / {catalog.length} personnages dans le portail</span>
            </div>
            <div className="overflow-x-auto max-h-[32rem] overflow-y-auto">
                <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-gray-900">
                        <tr className="text-left text-gray-400 border-b border-gray-700">
                            <th className="py-2 pr-3 w-10" />
                            <th className="py-2 pr-3">N°</th>
                            <th className="py-2 pr-3">Personnage</th>
                            <th className="py-2 pr-3">Rang</th>
                            <th className="py-2 pr-3">Stats (for/con/agi/chance)</th>
                            <th className="py-2 pr-3">Taux (%)</th>
                            <th className="py-2 pr-3">Vedette</th>
                            <th className="py-2 pr-3">Échange dès le</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map(c => {
                            const inPortal = rates[c.num] !== undefined
                            const value = thousandths[c.num]
                            const bad = inPortal && (Number.isNaN(value) || value <= 0)
                            const s = c.stats || {}
                            return (
                                <tr key={c.num} className={`border-b border-gray-800 ${inPortal ? '' : 'text-gray-500'}`}>
                                    <td className="py-1 pr-3">
                                        <input type="checkbox" className="h-4 w-4" checked={inPortal} onChange={() => toggle(c)}
                                            aria-label={`${c.name} dans le portail`} />
                                    </td>
                                    <td className="py-1 pr-3">{c.num}</td>
                                    <td className="py-1 pr-3">{c.name}</td>
                                    <td className={`py-1 pr-3 font-kenvector ${RANK_COLORS[c.rank]}`}>{c.rank}</td>
                                    <td className="py-1 pr-3 text-xs">{[s.for, s.con, s.agi, s.luk].map(v => v ?? '—').join(' / ')}</td>
                                    <td className="py-1 pr-3">
                                        {inPortal &&
                                            <input className={`${inputClassName} w-28 ${bad ? 'ring-2 ring-red-500' : ''}`} inputMode="decimal"
                                                value={rates[c.num]} placeholder="0,000"
                                                onChange={e => { const v = e.target.value; setRates(r => ({ ...r, [c.num]: v })) }} />}
                                    </td>
                                    <td className="py-1 pr-3">
                                        {inPortal &&
                                            <input type="checkbox" className="h-4 w-4" checked={!!featured[c.num]}
                                                aria-label={`${c.name} en vedette`}
                                                onChange={e => { const v = e.target.checked; setFeatured(f => ({ ...f, [c.num]: v })) }} />}
                                    </td>
                                    <td className="py-1 pr-3 whitespace-nowrap">
                                        {inPortal && <>
                                            <input type="datetime-local" className={inputClassName} value={exchangeFrom[c.num] || ''}
                                                aria-label={`${c.name} : échange dès le`}
                                                onChange={e => { const v = e.target.value; setExchangeFrom(x => ({ ...x, [c.num]: v })) }} />
                                            <button type="button" className="ml-2 text-xs text-gray-300 underline hover:text-white"
                                                title={`${EXCHANGE_DELAY_DAYS} jours à partir de maintenant`}
                                                aria-label={`${c.name} : échange dans ${EXCHANGE_DELAY_DAYS} jours`}
                                                onClick={() => setExchangeFrom(x => ({ ...x, [c.num]: inDays(EXCHANGE_DELAY_DAYS) }))}>
                                                +{EXCHANGE_DELAY_DAYS} j
                                            </button>
                                        </>}
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>
        </fieldset>
    )
}

function PortalEditor({ initial, catalog, rankRates, multi, existingCodes, onSaved, onDeleted, onBack }) {
    const creating = !initial.code
    const [code, setCode] = useState(initial.code)
    const [name, setName] = useState(initial.name || '')
    const [nameEn, setNameEn] = useState(initial.nameEn || '')
    const [namePt, setNamePt] = useState(initial.namePt || '')
    const [image, setImage] = useState(initial.image || '')
    const [cost, setCost] = useState(String(initial.cost ?? 100))
    const [currency, setCurrency] = useState(initial.currency || 'gems')
    const [enabled, setEnabled] = useState(initial.enabled !== false)
    const [sortOrder, setSortOrder] = useState(String(initial.sortOrder ?? 0))
    const [rates, setRates] = useState(() => Object.fromEntries((initial.characters || [])
        .map(c => [c.num, fromThousandths(Math.round(c.rate * 1000))])))
    const [featured, setFeatured] = useState(() => Object.fromEntries((initial.characters || [])
        .filter(c => c.featured).map(c => [c.num, true])))
    const [exchangeFrom, setExchangeFrom] = useState(() => Object.fromEntries((initial.characters || [])
        .filter(c => c.exchangeFrom).map(c => [c.num, toLocalInput(c.exchangeFrom)])))
    const [pityRank, setPityRank] = useState(initial.pityRank || '')
    const [pityDraws, setPityDraws] = useState(String(initial.pityDraws ?? ''))
    const [tokens, setTokens] = useState(String(initial.tokens ?? 0))
    const [dailyDiscount, setDailyDiscount] = useState(!!initial.dailyDiscount)
    const [saving, setSaving] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)
    const [error, setError] = useState(null)

    const costValue = /^\d+$/.test(cost.trim()) ? Number(cost.trim()) : NaN
    const order = /^-?\d+$/.test(sortOrder.trim()) ? Number(sortOrder.trim()) : NaN
    const pityValue = /^\d+$/.test(pityDraws.trim()) ? Number(pityDraws.trim()) : NaN
    const tokensValue = /^\d+$/.test(tokens.trim()) ? Number(tokens.trim()) : NaN
    const entries = Object.entries(rates).map(([num, text]) => ({ num: Number(num), weight: toThousandths(text) }))
    const total = entries.reduce((s, e) => s + (Number.isNaN(e.weight) ? 0 : e.weight), 0)
    const badRate = entries.find(e => Number.isNaN(e.weight) || e.weight <= 0)
    const covered = !pityRank || entries.some(e => ranksFrom(pityRank).includes((catalog.find(c => c.num === e.num) || {}).rank))
    const nameOf = num => (catalog.find(c => c.num === num) || { name: `n° ${num}` }).name

    const problem = !CODE.test(code) ? 'Le code fait 1 à 40 caractères : minuscules, chiffres, - ou _.'
        : creating && existingCodes.includes(code) ? 'Un portail porte déjà ce code.'
        : !name.trim() ? 'Le titre est obligatoire.'
        : name.length > MAX_NAME ? `Le titre fait ${MAX_NAME} caractères au plus.`
        : image.length > MAX_IMAGE ? `L'image fait ${MAX_IMAGE} caractères au plus.`
        : Number.isNaN(costValue) || costValue > MAX_COST ? `Le coût est un entier de 0 à ${formatValue(MAX_COST)}.`
        : Number.isNaN(order) ? "L'ordre est un entier."
        : pityRank && !(pityValue >= 1 && pityValue <= MAX_PITY_DRAWS) ? `Le seuil de la garantie est un entier de 1 à ${formatValue(MAX_PITY_DRAWS)}.`
        : Number.isNaN(tokensValue) || tokensValue > MAX_TOKENS ? `Les jetons par tirage sont un entier de 0 à ${formatValue(MAX_TOKENS)}.`
        : entries.length === 0 ? 'Le portail contient au moins un personnage.'
        : badRate ? `Le taux de ${nameOf(badRate.num)} est un pourcentage au-dessus de 0, trois décimales au plus.`
        : total !== TOTAL ? `Les taux font ${percentText(total)} au total au lieu de 100 % (« Ramener à 100 % » les ajuste).`
        : !covered ? `La garantie demande au moins un personnage de rang ${ranksFrom(pityRank).join(' ou ')} dans le portail.`
        : null

    const body = () => ({
        name: name.trim(), nameEn: nameEn.trim() || null, namePt: namePt.trim() || null, image: image.trim() || null,
        cost: costValue, currency, enabled, sortOrder: order,
        // null, and not left out: the engine keeps the value of a field that is not there
        pityRank: pityRank || null, pityDraws: pityRank ? pityValue : null, tokens: tokensValue,
        dailyDiscount: dailyDiscount && currency === 'gems',
        characters: entries.sort((a, b) => a.num - b.num).map(e => ({
            num: e.num, rate: e.weight / 1000, featured: !!featured[e.num],
            exchangeFrom: editedDate(((initial.characters || []).find(c => c.num === e.num) || {}).exchangeFrom, exchangeFrom[e.num]),
        })),
    })

    const save = async () => {
        setSaving(true)
        setError(null)
        try {
            const result = await adminFetch(`/portals/${encodeURIComponent(code)}`, { method: 'PUT', body: body() })
            onSaved(result, creating ? 'Portail créé et enregistré en base.' : 'Portail enregistré en base.')
        } catch (e) {
            setError(e)
        } finally {
            setSaving(false)
        }
    }

    const remove = async () => {
        setConfirmDelete(false)
        setDeleting(true)
        setError(null)
        try {
            await adminFetch(`/portals/${encodeURIComponent(code)}`, { method: 'DELETE' })
            onDeleted(code)
        } catch (e) {
            setError(e)
            setDeleting(false)
        }
    }

    return (
        <Panel title={creating ? 'Nouveau portail' : `Portail « ${initial.name} »`}
            actions={<>
                {!creating && <StatusBadge enabled={initial.enabled} />}
                <Button variant="ghost" onClick={onBack}>Retour à la liste</Button>
            </>}>
            <ErrorBanner error={error} />
            <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); save() }}>
                <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input type="checkbox" className="h-5 w-5" checked={enabled} onChange={e => setEnabled(e.target.checked)} />
                    <span className="font-kenvector">{enabled ? 'Portail activé' : 'Portail désactivé'}</span>
                    <span className="text-xs text-gray-500">seuls les portails activés sont montrés aux joueurs</span>
                </label>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6">
                    <div className="flex flex-col gap-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Field label="Code (identifiant)" hint={creating ? 'Minuscules, chiffres, - ou _ ; ne change plus ensuite.' : 'Ne change pas.'}>
                                <input className={inputClassName} value={code} disabled={!creating} maxLength={40}
                                    placeholder="masterpack2" onChange={e => setCode(e.target.value.toLowerCase())} />
                            </Field>
                        </div>
                        <TranslatedField label="Titre" hint="Anglais et portugais facultatifs. Vides : les joueurs en anglais lisent le français ; les joueurs en portugais lisent l'anglais, ou à défaut le français.">
                            <LangRow lang="FR">
                                <input className={inputClassName} value={name} maxLength={MAX_NAME} placeholder="Masterpack vol. 2"
                                    onChange={e => setName(e.target.value)} />
                            </LangRow>
                            <LangRow lang="EN">
                                <input className={inputClassName} value={nameEn} maxLength={MAX_NAME} placeholder={name.trim() || 'Masterpack vol. 2'}
                                    onChange={e => setNameEn(e.target.value)} />
                            </LangRow>
                            <LangRow lang="PT">
                                <input className={inputClassName} value={namePt} maxLength={MAX_NAME}
                                    placeholder={nameEn.trim() || name.trim() || 'Masterpack vol. 2'}
                                    onChange={e => setNamePt(e.target.value)} />
                            </LangRow>
                        </TranslatedField>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <Field label="Coût d'un tirage" hint={`x${multi} : ${Number.isNaN(costValue) ? '—' : formatValue(costValue * multi)} ${currencyUnit(currency)}`}>
                                <input type="number" min={0} max={MAX_COST} step="1" className={inputClassName} value={cost}
                                    onChange={e => setCost(e.target.value)} />
                            </Field>
                            <Field label="Monnaie">
                                <div className="flex gap-2">
                                    {CURRENCIES.map(c => (
                                        <button key={c.id} type="button" onClick={() => setCurrency(c.id)}
                                            className={`px-4 py-2 rounded-md text-sm ${currency === c.id ? 'bg-gray-500 ring-2 ring-black' : 'bg-gray-900 text-gray-300 hover:bg-gray-700'}`}>
                                            {c.label}
                                        </button>
                                    ))}
                                </div>
                            </Field>
                            <Field label="Ordre d'affichage" hint="Les portails sont montrés par ordre croissant.">
                                <input type="number" step="1" className={inputClassName} value={sortOrder} onChange={e => setSortOrder(e.target.value)} />
                            </Field>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <Field label="Rang garanti" hint="Ce rang ou mieux. Le compteur de chaque joueur est propre au portail et n'expire pas.">
                                <select className={inputClassName} value={pityRank} onChange={e => setPityRank(e.target.value)}>
                                    <option value="">Aucune garantie</option>
                                    {RANKS.map(r => <option key={r} value={r}>{r}{r === 'SSS' ? '' : ' ou mieux'}</option>)}
                                </select>
                            </Field>
                            <Field label="Seuil de la garantie (tirages)"
                                hint="Garanti au plus tard à ce tirage. Si vous le baissez, les joueurs qui l'ont déjà dépassé sont servis au tirage suivant.">
                                <input type="number" min={1} max={MAX_PITY_DRAWS} step="1" className={inputClassName} value={pityDraws}
                                    disabled={!pityRank} placeholder="80" onChange={e => setPityDraws(e.target.value)} />
                            </Field>
                            <Field label="Jetons par tirage" hint={`0 : aucun. x${multi} : ${Number.isNaN(tokensValue) ? '—' : formatValue(tokensValue * multi)} jetons`}>
                                <input type="number" min={0} max={MAX_TOKENS} step="1" className={inputClassName} value={tokens}
                                    onChange={e => setTokens(e.target.value)} />
                            </Field>
                        </div>
                        <label className={`flex items-start gap-3 select-none ${currency === 'gems' ? 'cursor-pointer' : 'opacity-60'}`}>
                            <input type="checkbox" className="h-5 w-5 mt-0.5" disabled={currency !== 'gems'}
                                checked={dailyDiscount && currency === 'gems'} onChange={e => setDailyDiscount(e.target.checked)} />
                            <span className="flex flex-col gap-1">
                                <span className="text-sm text-gray-300">Promo du jour (« daily discount »)</span>
                                <span className="text-xs text-gray-500">
                                    {currency === 'gems'
                                        ? `Une fois par jour et par joueur, un tirage simple à ${DISCOUNT_PERCENT} % du prix${Number.isNaN(costValue) ? '' : ` : ${formatValue(discountCost(costValue))} gemmes au lieu de ${formatValue(costValue)}`}. Se renouvelle à minuit, heure de Paris.`
                                        : 'Seulement pour les portails en gemmes.'}
                                </span>
                            </span>
                        </label>
                        <Field label="Image du portail"
                            hint="URL d'une image (https://…, PNG transparent de préférence) ou nom d'un sprite du client (Resources/Portals/<nom>). Vide : les anneaux bleus animés.">
                            <input className={inputClassName} value={image} maxLength={MAX_IMAGE}
                                placeholder="https://treasure-inc.fr/portals/masterpack2.png" onChange={e => setImage(e.target.value)} />
                        </Field>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                        <span className="text-sm text-gray-300">Aperçu dans le jeu</span>
                        <div className="bg-gray-900 rounded-lg p-3"><PortalVisual image={image.trim()} /></div>
                    </div>
                </div>

                <CharacterRates catalog={catalog} rankRates={rankRates} rates={rates} setRates={setRates}
                    featured={featured} setFeatured={setFeatured}
                    exchangeFrom={exchangeFrom} setExchangeFrom={setExchangeFrom} />

                {problem && <p className="text-red-300 text-sm">{problem}</p>}
                <div className="flex flex-wrap gap-3 justify-between">
                    <Button type="submit" disabled={saving || !!problem}>
                        {saving ? <><Spinner className="mr-2" />Enregistrement…</> : creating ? 'Créer le portail' : 'Enregistrer'}
                    </Button>
                    {!creating &&
                        <Button variant="danger" disabled={deleting} onClick={() => setConfirmDelete(true)}>
                            {deleting ? <><Spinner className="mr-2" />Suppression…</> : 'Supprimer'}
                        </Button>}
                </div>
            </form>
            <ConfirmDialog open={confirmDelete} danger title="Supprimer le portail ?" confirmLabel="Supprimer"
                onConfirm={remove} onCancel={() => setConfirmDelete(false)}>
                « {initial.name} » disparaîtra du jeu ; les personnages déjà invoqués restent aux joueurs.
                Pour le retirer sans le perdre, désactivez-le plutôt.
            </ConfirmDialog>
        </Panel>
    )
}

/** The summoning portals (Maestro /admin/portals): list, creation, edition, activation. */
export default function Portals() {
    const [data, setData] = useState(null)
    const [editing, setEditing] = useState(null)
    const [error, setError] = useState(null)
    const [loading, setLoading] = useState(false)
    const [toggling, setToggling] = useState(null)
    const [message, setMessage] = useState(null)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            setData(await adminFetch('/portals'))
            setError(null)
        } catch (e) {
            setError(e)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    const portals = useMemo(() => (data && data.portals) || [], [data])

    const replace = saved => setData(d => {
        const others = (d.portals || []).filter(p => p.code !== saved.code)
        const sorted = [...others, saved].sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))
        return { ...d, portals: sorted }
    })

    const toggle = async p => {
        setToggling(p.code)
        setError(null)
        setMessage(null)
        try {
            const saved = await adminFetch(`/portals/${encodeURIComponent(p.code)}`, {
                method: 'PUT',
                body: {
                    name: p.name, nameEn: p.nameEn || null, namePt: p.namePt || null, image: p.image || null, cost: p.cost,
                    currency: p.currency, enabled: !p.enabled, sortOrder: p.sortOrder, characters: p.characters,
                },
            })
            replace(saved)
            setMessage(`« ${saved.name} » ${saved.enabled ? 'activé' : 'désactivé'}.`)
        } catch (e) {
            setError(e)
        } finally {
            setToggling(null)
        }
    }

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="text-gray-400 text-sm">
                    Enregistré tout de suite en base par le moteur ; chaque instance le voit en 30 s au plus.
                </span>
                {!editing &&
                    <Button variant="ghost" disabled={loading} onClick={load}>
                        {loading ? <><Spinner className="mr-2" />Chargement…</> : 'Actualiser'}
                    </Button>}
            </div>
            <ErrorBanner error={error} onRetry={editing ? undefined : load} />
            <SuccessBanner>{message}</SuccessBanner>
            {data && (editing
                ? <PortalEditor key={editing.code || 'new'} initial={editing} catalog={data.characters || []}
                    rankRates={data.rankRates} multi={data.multi || 10} existingCodes={portals.map(p => p.code)}
                    onBack={() => { setEditing(null); setMessage(null) }}
                    onSaved={(saved, text) => { replace(saved); setEditing(saved); setMessage(text) }}
                    onDeleted={code => {
                        setData(d => ({ ...d, portals: (d.portals || []).filter(p => p.code !== code) }))
                        setEditing(null)
                        setMessage('Portail supprimé.')
                    }} />
                : <PortalList portals={portals}
                    nameOf={num => ((data.characters || []).find(c => c.num === num) || { name: `n° ${num}` }).name}
                    toggling={toggling} onToggle={toggle}
                    onEdit={p => { setMessage(null); setEditing(p) }}
                    onCreate={() => { setMessage(null); setEditing({ ...EMPTY_PORTAL }) }} />)}
        </div>
    )
}
