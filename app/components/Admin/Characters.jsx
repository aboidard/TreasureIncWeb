import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { adminFetch } from '@/utils/adminApi'
import characterNames from '../../../data/characterNames.json'
import { Button, ErrorBanner, Panel, Spinner, SuccessBanner, LangRow, TranslatedField, inputClassName } from './ui'

// the limits of the engine (CharacterCatalog.java)
const MAX_NAME = 100
const MAX_STAT = 999
const MAX_DUPLICATES = 1000
const MAX_TIERS = 50
const PERCENT = /^\d{1,3}(?:[.,]\d{1,2})?$/
const SPRITE = /^[A-Za-z0-9_-]{1,100}$/

const RANKS = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D']
// the colors of the ranks in the client (CharacterRank in GameCharacter.cs)
const RANK_COLORS = {
    SSS: 'text-pink-400', SS: 'text-orange-500', S: 'text-yellow-300', A: 'text-purple-400',
    B: 'text-blue-400', C: 'text-green-400', D: 'text-gray-400',
}
const STATS = [
    { key: 'for', label: 'Force' },
    { key: 'con', label: 'Constitution' },
    { key: 'agi', label: 'Agilité' },
    { key: 'luk', label: 'Chance' },
]
// the names the client gives the skills (Equipment.cs)
export const SKILL_NAMES = {
    finish_him: ['Finish him', "si l'ennemi a moins de 20 % (objet : 10 %) de ses PV, attaque critique à 2x (objet : 1,5x) dégâts"],
    engagement: ['Engagement', 'au début du combat, défense +10 % (objet : +5 %) pendant 5 s'],
    second_wind: ['Second souffle', 'sous 30 % de PV, récupère 25 % (objet : 10 %) des PV (1 fois par combat)'],
    berserk: ['Rage', 'sous 50 % de PV, attaque 30 % (objet : 10 %) plus vite pendant 6 s (1 fois par combat)'],
    riposte: ['Riposte', '10 % de chance de rendre aussitôt chaque coup reçu, à 50 % (objet : 20 %) des dégâts'],
    shield_bash: ['Coup de bouclier', "chaque attaque a 25 % de chance d'étourdir l'ennemi 1,5 s, pas deux fois en moins de 8 s"],
    double_strike: ['Double frappe', 'une attaque sur 4 (objet : 10) frappe deux fois'],
    ambush: ['Embuscade', 'ouvre le combat par une attaque à 150 % de dégâts'],
    poison: ['Lame empoisonnée', "empoisonne l'ennemi 5 s (30 % de l'attaque par seconde), toutes les 10 s ; le personnage seul le fait aussi sur 25 % de ses attaques"],
    last_stand: ['Dernier rempart', "survit au premier coup fatal de l'expédition, puis intouchable 6 s"],
    war_cry: ['Cri de guerre', "au début du combat, attaque de l'ennemi -10 % pendant 6 s"],
    drain: ['Drain de vie', 'blessé, une attaque rend en PV 2 % des dégâts infligés, toutes les 6 s'],
    healing_aura: ['Aura de soin', 'toutes les 15 s, soigne le groupe de 3 % des PV max'],
    omen: ['Présage', "exclusive à Corvina : toutes les 3 attaques, un corbeau se pose sur l'ennemi (3 au plus), chacun augmente de 4 % les dégâts qu'il reçoit du groupe"],
    tough: ['Robuste', 'PV +2 % (objet : +1 % chacun)'],
    sharp: ['Affûté', 'attaque +2 % (objet : +1 % chacun)'],
    swift: ['Vif', "vitesse d'attaque +2 % (objet : +1 % chacun)"],
    thick_skin: ['Cuir épais', 'défense +2 % (objet : +1 % chacun)'],
    keen_eye: ['Œil de lynx', 'chance de critique +5 % (objet : +1 % chacun)'],
    demolisher: ['Démolisseur', 'détruit les barricades 2x plus vite'],
    regeneration: ['Régénération', 'récupère 10 % (objet : 2 % chacun) des PV à la fin de chaque étage'],
    thorns: ['Épines', 'renvoie 5 % (objet : 2 % chacun) des dégâts reçus'],
    looter: ['Pillard', 'chaque monstre vaincu a 20 % (objet : 5 % chacun) de chance de rapporter un objet de plus'],
    dodge: ['Esquive', "10 % (objet : 2 % chacun) de chance d'esquiver une attaque"],
}
// a skill id is a family and a level (riposte_1); an id without a level is the first one
const skillFamily = id => String(id).replace(/_\d+$/, '')
const skillLevel = id => Number((String(id).match(/_(\d+)$/) || [])[1] || 1)
const skillName = id => (SKILL_NAMES[skillFamily(id)] || [id])[0] + (skillLevel(id) > 1 ? ` ${skillLevel(id)}` : '')
const skillHint = id => (SKILL_NAMES[skillFamily(id)] || [id, ''])[1]

const spriteUrl = sprite => `/assets/characters/${sprite}.png`
const percentText = p => `${Number(p).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`
const totalStats = s => STATS.reduce((sum, { key }) => sum + (Number(s && s[key]) || 0), 0)

/**
 * The stats of a character at a level, as the engine computes them (Leveling.stats): each level gained gives
 * pointsPerLevel points, which go one at a time to the stat furthest behind its share of the stats at level 1.
 */
function levelStats(base, pointsPerLevel, level) {
    const b = STATS.map(({ key }) => Number(base[key]) || 0)
    const given = [0, 0, 0, 0]
    const flat = b.every(v => v <= 0)
    const points = (Math.max(1, Math.min(100, level)) - 1) * pointsPerLevel
    for (let p = 0; p < points; p++) {
        let best = 0
        for (let i = 1; i < b.length; i++) {
            const candidate = (flat ? 1 : b[i]) * (given[best] + 1)
            const current = (flat ? 1 : b[best]) * (given[i] + 1)
            if (candidate > current) best = i
        }
        given[best]++
    }
    return Object.fromEntries(STATS.map(({ key }, i) => [key, b[i] + given[i]]))
}

/** The tiers reached with this many duplicates: the bonus on the stats (added up) and the skills they give. */
function reached(tiers, duplicates) {
    const done = tiers.filter(t => t.duplicates <= duplicates)
    return {
        percent: done.filter(t => t.statsPercent != null)
            .reduce((sum, t) => sum + Math.round(t.statsPercent * 100), 0) / 100,
        skills: done.filter(t => t.skill).map(t => t.skill),
    }
}

/** As the engine rounds them (Leveling.stats with duplicates): to the nearest. */
function withBonus(stats, percent) {
    const factor = 1 + percent / 100
    return Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, Math.round(v * factor)]))
}

function Sprite({ sprite, size = 'w-12 h-16' }) {
    const [broken, setBroken] = useState(false)
    useEffect(() => { setBroken(false) }, [sprite])
    if (!sprite || broken) {
        return <div className={`${size} rounded bg-gray-800 flex items-center justify-center text-xs text-gray-500`}>?</div>
    }
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={spriteUrl(sprite)} alt="" className={`${size} object-contain`} style={{ imageRendering: 'pixelated' }}
        onError={() => setBroken(true)} />
}

function Field({ label, hint, children }) {
    return (
        <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-300">{label}</span>
            {children}
            {hint && <span className="text-xs text-gray-500">{hint}</span>}
        </label>
    )
}

function SkillChip({ id, badge, onRemove }) {
    return (
        <span className="inline-flex items-center gap-2 bg-gray-800 rounded-full pl-3 pr-1 py-1 text-sm" title={skillHint(id)}>
            {skillName(id)}
            {badge && <span className="bg-indigo-700 text-indigo-100 text-xs rounded-full px-2">{badge}</span>}
            {onRemove &&
                <button type="button" onClick={onRemove} aria-label={`Retirer ${skillName(id)}`}
                    className="rounded-full w-6 h-6 bg-gray-900 hover:bg-red-700 text-gray-300">×</button>}
        </span>
    )
}

// ---- the list

const SORTS = {
    num: (a, b) => a.num - b.num,
    name: (a, b) => a.name.localeCompare(b.name, 'fr'),
    rank: (a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) || a.num - b.num,
    stats: (a, b) => totalStats(b.stats) - totalStats(a.stats) || a.num - b.num,
}

function Header({ id, sort, setSort, children }) {
    return (
        <th className="py-2 pr-3">
            <button type="button" onClick={() => setSort(id)}
                className={`hover:text-white ${sort === id ? 'text-white underline' : ''}`}>{children}</button>
        </th>
    )
}

function CharacterList({ characters, onEdit }) {
    const [search, setSearch] = useState('')
    const [rankFilter, setRankFilter] = useState('')
    const [skillFilter, setSkillFilter] = useState('')
    const [sort, setSort] = useState('num')

    const allSkills = useMemo(() => [...new Set(characters.flatMap(c =>
        [...(c.skills || []), ...(c.tiers || []).filter(t => t.skill).map(t => t.skill)]))].sort(), [characters])

    const visible = characters
        .filter(c => !rankFilter || c.rank === rankFilter)
        .filter(c => !skillFilter || (c.skills || []).includes(skillFilter) || (c.tiers || []).some(t => t.skill === skillFilter))
        .filter(c => {
            const q = search.trim().toLowerCase()
            return !q || c.name.toLowerCase().includes(q) || String(c.num) === q
        })
        .sort(SORTS[sort])

    return (
        <Panel title="Personnages du jeu">
            <div className="flex flex-wrap items-end gap-2 mb-4">
                <input className={inputClassName} placeholder="Nom ou numéro" value={search} onChange={e => setSearch(e.target.value)} />
                <select className={inputClassName} value={rankFilter} onChange={e => setRankFilter(e.target.value)}>
                    <option value="">Tous les rangs</option>
                    {RANKS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <select className={inputClassName} value={skillFilter} onChange={e => setSkillFilter(e.target.value)}>
                    <option value="">Toutes les compétences</option>
                    {allSkills.map(s => <option key={s} value={s}>{skillName(s)}</option>)}
                </select>
                <span className="text-xs text-gray-500">{visible.length} / {characters.length} personnages · cliquez un en-tête pour trier</span>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="text-left text-gray-400 border-b border-gray-700">
                            <th className="py-2 pr-3" />
                            <Header id="num" sort={sort} setSort={setSort}>N°</Header>
                            <Header id="name" sort={sort} setSort={setSort}>Personnage</Header>
                            <Header id="rank" sort={sort} setSort={setSort}>Rang</Header>
                            <Header id="stats" sort={sort} setSort={setSort}>Stats niv. 1 (for/con/agi/chance)</Header>
                            <th className="py-2 pr-3">Compétences</th>
                            <th className="py-2 pr-3">Doublons</th>
                            <th className="py-2 pr-3" />
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map(c => {
                            const tiers = c.tiers || []
                            const max = tiers.length ? tiers[tiers.length - 1].duplicates : 0
                            const r = reached(tiers, max)
                            return (
                                <tr key={c.num} className="border-b border-gray-800 hover:bg-gray-900 cursor-pointer" onClick={() => onEdit(c)}>
                                    <td className="py-1 pr-3"><Sprite sprite={c.sprite} size="w-9 h-12" /></td>
                                    <td className="py-1 pr-3">{c.num}</td>
                                    <td className="py-1 pr-3">{c.name}</td>
                                    <td className={`py-1 pr-3 font-kenvector ${RANK_COLORS[c.rank]}`}>{c.rank}</td>
                                    <td className="py-1 pr-3 text-xs">{STATS.map(({ key }) => c.stats?.[key] ?? '—').join(' / ')}
                                        <span className="text-gray-500"> ({totalStats(c.stats)})</span></td>
                                    <td className="py-1 pr-3 text-xs">{(c.skills || []).map(skillName).join(', ') || '—'}</td>
                                    <td className="py-1 pr-3 text-xs">
                                        {tiers.length === 0 ? '—'
                                            : `${tiers.length} paliers jusqu'à ${max} : +${percentText(r.percent)}${r.skills.length ? `, ${r.skills.length} comp.` : ''}`}
                                    </td>
                                    <td className="py-1 pr-3"><Button variant="ghost" onClick={e => { e.stopPropagation(); onEdit(c) }}>Modifier</Button></td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>
        </Panel>
    )
}

// ---- the editor

/** The names the game has for this number (its strings.csv), shown when the administration writes none. */
const gameNameEn = num => characterNames[num]?.en || ''
const gameNamePt = num => characterNames[num]?.pt || ''

/** The tiers as edited: the stat tiers and the skill tiers apart, with the text typed. */
function toForm(c) {
    return {
        name: c.name || '',
        nameEn: c.nameEn || gameNameEn(c.num),
        namePt: c.namePt || gameNamePt(c.num),
        rank: c.rank || 'D',
        sprite: c.sprite || '',
        stats: Object.fromEntries(STATS.map(({ key }) => [key, String(c.stats?.[key] ?? 0)])),
        skills: [...(c.skills || [])],
        statTiers: (c.tiers || []).filter(t => t.statsPercent != null)
            .map(t => ({ duplicates: String(t.duplicates), percent: String(t.statsPercent).replace('.', ',') })),
        skillTiers: (c.tiers || []).filter(t => t.skill).map(t => ({ duplicates: String(t.duplicates), skill: t.skill })),
    }
}

const intOf = text => (/^\d+$/.test(String(text).trim()) ? Number(String(text).trim()) : NaN)
const percentOf = text => (PERCENT.test(String(text).trim()) ? parseFloat(String(text).trim().replace(',', '.')) : NaN)

/** The tiers of the form, as the engine reads them, sorted; null values where the form is wrong. */
function tiersOf(form) {
    return [
        ...form.statTiers.map(t => ({ duplicates: intOf(t.duplicates), statsPercent: percentOf(t.percent) })),
        ...form.skillTiers.map(t => ({ duplicates: intOf(t.duplicates), skill: t.skill })),
    ].sort((a, b) => a.duplicates - b.duplicates)
}

function problemOf(form) {
    if (!form.name.trim()) return 'Le nom est obligatoire.'
    if (form.name.length > MAX_NAME) return `Le nom fait ${MAX_NAME} caractères au plus.`
    if (form.sprite && !SPRITE.test(form.sprite)) return 'Le sprite : lettres, chiffres, - ou _.'
    for (const { key, label } of STATS) {
        const v = intOf(form.stats[key])
        if (Number.isNaN(v) || v > MAX_STAT) return `${label} : un entier de 0 à ${MAX_STAT}.`
    }
    const tiers = tiersOf(form)
    if (tiers.length > MAX_TIERS) return `${MAX_TIERS} paliers au plus.`
    for (const t of tiers) {
        if (Number.isNaN(t.duplicates) || t.duplicates < 1 || t.duplicates > MAX_DUPLICATES) {
            return `Le nombre de doublons d'un palier va de 1 à ${MAX_DUPLICATES}.`
        }
        if (t.statsPercent !== undefined && (Number.isNaN(t.statsPercent) || t.statsPercent <= 0 || t.statsPercent > 100)) {
            return 'Le bonus d\'un palier est un pourcentage au-dessus de 0, deux décimales au plus.'
        }
        if (t.skill === '') return 'Choisissez la compétence de chaque palier.'
    }
    const all = [...form.skills, ...form.skillTiers.map(t => t.skill)].filter(Boolean)
    const twice = all.find((s, i) => all.indexOf(s) !== i)
    if (twice) return `${skillName(twice)} est donnée deux fois.`
    return null
}

/** The name in a language other than French: the translation of the game, until the administration writes another. */
function NameRow({ lang, value, own, gameName, placeholder, onChange }) {
    return (
        <LangRow lang={lang} note={!gameName ? null : own
            ? <>Nom écrit dans l’administration. <button type="button" className="underline hover:text-gray-200"
                onClick={() => onChange(gameName)}>Revenir à « {gameName} »</button></>
            : `Traduction du jeu : « ${gameName} ».`}>
            <input className={inputClassName} value={value} maxLength={MAX_NAME} placeholder={placeholder}
                onChange={e => onChange(e.target.value)} />
        </LangRow>
    )
}

function Preview({ form, pointsPerLevel, maxLevel }) {
    const tiers = tiersOf(form).filter(t => !Number.isNaN(t.duplicates))
    const lastTier = tiers.length ? Math.max(...tiers.map(t => t.duplicates)) : 0
    const maxDuplicates = Math.max(10, lastTier)
    const [level, setLevel] = useState(1)
    const [duplicates, setDuplicates] = useState(0)
    useEffect(() => { if (duplicates > maxDuplicates) setDuplicates(maxDuplicates) }, [duplicates, maxDuplicates])

    const base = Object.fromEntries(STATS.map(({ key }) => [key, intOf(form.stats[key]) || 0]))
    const atLevel = levelStats(base, pointsPerLevel, level)
    const r = reached(tiers.filter(t => t.statsPercent === undefined || !Number.isNaN(t.statsPercent)), duplicates)
    const final = withBonus(atLevel, r.percent)
    const next = tiers.find(t => t.duplicates > duplicates)

    return (
        <fieldset className="border border-gray-700 rounded-md p-4">
            <legend className="px-2 text-sm text-gray-300">Prévisualisation</legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                <label className="flex flex-col gap-1">
                    <span className="text-sm text-gray-300">Niveau : <span className="font-kenvector text-white">{level}</span></span>
                    <input type="range" min={1} max={maxLevel} value={level} onChange={e => setLevel(Number(e.target.value))} />
                    <span className="text-xs text-gray-500">+{pointsPerLevel} points de stats par niveau pour le rang {form.rank}</span>
                </label>
                <label className="flex flex-col gap-1">
                    <span className="text-sm text-gray-300">Doublons : <span className="font-kenvector text-white">{duplicates}</span>
                        <span className="text-gray-500"> ({duplicates + 1} exemplaire{duplicates ? 's' : ''})</span></span>
                    <input type="range" min={0} max={maxDuplicates} value={duplicates} onChange={e => setDuplicates(Number(e.target.value))} />
                    <span className="text-xs text-gray-500">
                        {next ? `Prochain palier à ${next.duplicates} : ${next.skill ? skillName(next.skill) : `+${percentText(next.statsPercent)}`}` : 'Tous les paliers sont atteints.'}
                    </span>
                </label>
            </div>
            <table className="w-full text-sm mb-3">
                <thead>
                    <tr className="text-left text-gray-400 border-b border-gray-700">
                        <th className="py-1 pr-3">Stat</th>
                        <th className="py-1 pr-3">Niveau 1</th>
                        <th className="py-1 pr-3">Niveau {level}</th>
                        <th className="py-1 pr-3">Avec {duplicates} doublon{duplicates > 1 ? 's' : ''} (+{percentText(r.percent)})</th>
                    </tr>
                </thead>
                <tbody>
                    {STATS.map(({ key, label }) => (
                        <tr key={key} className="border-b border-gray-800">
                            <td className="py-1 pr-3">{label}</td>
                            <td className="py-1 pr-3">{base[key]}</td>
                            <td className="py-1 pr-3">{atLevel[key]}</td>
                            <td className="py-1 pr-3 font-kenvector">
                                {final[key]}
                                {final[key] !== atLevel[key] && <span className="text-green-400 text-xs"> +{final[key] - atLevel[key]}</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-gray-400">Compétences :</span>
                {form.skills.map(s => <SkillChip key={s} id={s} />)}
                {r.skills.map(s => <SkillChip key={s} id={s} badge="doublons" />)}
                {form.skills.length + r.skills.length === 0 && <span className="text-gray-500">aucune</span>}
            </div>
        </fieldset>
    )
}

function Skills({ form, setForm, available }) {
    const [adding, setAdding] = useState('')
    const [at, setAt] = useState('')
    const used = new Set([...form.skills, ...form.skillTiers.map(t => t.skill)])
    const free = available.filter(s => !used.has(s.id))

    const add = () => {
        if (!adding) return
        if (at.trim()) setForm(f => ({ ...f, skillTiers: [...f.skillTiers, { duplicates: at.trim(), skill: adding }] }))
        else setForm(f => ({ ...f, skills: [...f.skills, adding] }))
        setAdding('')
        setAt('')
    }
    const sortedTiers = form.skillTiers.map((t, i) => ({ ...t, i })).sort((a, b) => intOf(a.duplicates) - intOf(b.duplicates))

    return (
        <fieldset className="border border-gray-700 rounded-md p-4">
            <legend className="px-2 text-sm text-gray-300">Compétences</legend>
            <div className="flex flex-wrap gap-2 mb-3">
                {form.skills.map(s => (
                    <SkillChip key={s} id={s} badge="dès le départ"
                        onRemove={() => setForm(f => ({ ...f, skills: f.skills.filter(x => x !== s) }))} />
                ))}
                {sortedTiers.map(t => (
                    <span key={t.i} className="inline-flex items-center gap-1">
                        <SkillChip id={t.skill || '?'} badge={`à ${t.duplicates || '?'} doublons`}
                            onRemove={() => setForm(f => ({ ...f, skillTiers: f.skillTiers.filter((_, j) => j !== t.i) }))} />
                        {!t.skill &&
                            <select className={`${inputClassName} ring-2 ring-red-500`} value="" aria-label="Compétence du palier"
                                onChange={e => { const v = e.target.value; setForm(f => ({ ...f, skillTiers: f.skillTiers.map((x, j) => j === t.i ? { ...x, skill: v } : x) })) }}>
                                <option value="">Choisir…</option>
                                {free.map(s => <option key={s.id} value={s.id}>{skillName(s.id)}</option>)}
                            </select>}
                    </span>
                ))}
                {form.skills.length + form.skillTiers.length === 0 && <span className="text-gray-500 text-sm">Aucune compétence.</span>}
            </div>
            <div className="flex flex-wrap items-end gap-2">
                <select className={inputClassName} value={adding} onChange={e => setAdding(e.target.value)} aria-label="Compétence à ajouter">
                    <option value="">Ajouter une compétence…</option>
                    {free.map(s => <option key={s.id} value={s.id}>{skillName(s.id)} ({s.type === 'active' ? 'active' : 'passive'})</option>)}
                </select>
                <input className={`${inputClassName} w-48`} inputMode="numeric" placeholder="doublons requis (vide : dès le départ)"
                    value={at} onChange={e => setAt(e.target.value)} />
                <Button variant="ghost" disabled={!adding} onClick={add}>Ajouter</Button>
            </div>
            {adding && <p className="text-xs text-gray-500 mt-2">{skillHint(adding)}</p>}
        </fieldset>
    )
}

function StatTiers({ form, setForm, rankTiers }) {
    const set = (i, field, value) => setForm(f => ({ ...f, statTiers: f.statTiers.map((t, j) => j === i ? { ...t, [field]: value } : t) }))
    const total = form.statTiers.reduce((s, t) => s + (Number.isNaN(percentOf(t.percent)) ? 0 : percentOf(t.percent)), 0)

    // the tiers of the rank by default; the skill tiers keep the skills already chosen, in order
    const applyRank = () => setForm(f => {
        const chosen = [...f.skillTiers].sort((a, b) => intOf(a.duplicates) - intOf(b.duplicates))
        const skillSlots = rankTiers.filter(t => 'skill' in t)
        return {
            ...f,
            statTiers: rankTiers.filter(t => t.statsPercent != null)
                .map(t => ({ duplicates: String(t.duplicates), percent: String(t.statsPercent).replace('.', ',') })),
            skillTiers: [
                ...skillSlots.map((t, i) => ({ duplicates: String(t.duplicates), skill: chosen[i]?.skill || '' })),
                ...chosen.slice(skillSlots.length),
            ],
        }
    })

    return (
        <fieldset className="border border-gray-700 rounded-md p-4">
            <legend className="px-2 text-sm text-gray-300">Paliers de doublons : bonus sur toutes les stats</legend>
            <div className="flex flex-wrap items-center gap-2 mb-3">
                <Button variant="ghost" onClick={() => setForm(f => ({ ...f, statTiers: [...f.statTiers, { duplicates: '', percent: '' }] }))}>
                    Ajouter un palier
                </Button>
                <Button variant="ghost" onClick={applyRank}
                    title="Remplace les paliers par ceux du rang ; les compétences déjà choisies sont gardées dans l'ordre">
                    Paliers par défaut du rang {form.rank}
                </Button>
                <span className="ml-auto text-sm">Total au dernier palier : <span className="font-kenvector">+{percentText(total)}</span></span>
            </div>
            {form.statTiers.length === 0
                ? <p className="text-gray-500 text-sm">Aucun bonus de stats.</p>
                : <table className="text-sm">
                    <thead>
                        <tr className="text-left text-gray-400"><th className="pr-3">Doublons</th><th className="pr-3">Bonus (%)</th><th /></tr>
                    </thead>
                    <tbody>
                        {form.statTiers.map((t, i) => (
                            <tr key={i}>
                                <td className="pr-3 py-1">
                                    <input className={`${inputClassName} w-24 ${Number.isNaN(intOf(t.duplicates)) ? 'ring-2 ring-red-500' : ''}`}
                                        inputMode="numeric" value={t.duplicates} onChange={e => set(i, 'duplicates', e.target.value)} />
                                </td>
                                <td className="pr-3 py-1">
                                    <input className={`${inputClassName} w-24 ${Number.isNaN(percentOf(t.percent)) ? 'ring-2 ring-red-500' : ''}`}
                                        inputMode="decimal" placeholder="0,5" value={t.percent} onChange={e => set(i, 'percent', e.target.value)} />
                                </td>
                                <td className="py-1">
                                    <Button variant="ghost" onClick={() => setForm(f => ({ ...f, statTiers: f.statTiers.filter((_, j) => j !== i) }))}>Retirer</Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>}
            <p className="text-xs text-gray-500 mt-2">
                Les bonus des paliers atteints s’additionnent et s’appliquent aux stats du niveau, arrondies à l’entier le plus proche.
                Les compétences débloquées par les doublons se règlent dans « Compétences ».
            </p>
        </fieldset>
    )
}

function CharacterEditor({ initial, data, sprites, onSaved, onBack }) {
    const [form, setForm] = useState(() => toForm(initial))
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState(null)

    const gameEn = gameNameEn(initial.num)
    const gamePt = gameNamePt(initial.num)
    // the translation of the game is not saved: the character keeps following it
    const ownName = (typed, gameName) => typed.trim() && typed.trim() !== gameName ? typed.trim() : null
    const ownEn = ownName(form.nameEn, gameEn)
    const ownPt = ownName(form.namePt, gamePt)
    const rankInfo = (data.ranks || []).find(r => r.rank === form.rank) || { pointsPerLevel: 1, tiers: [] }
    const problem = problemOf(form)
    const spriteChoices = sprites.includes(form.sprite) || !form.sprite ? sprites : [form.sprite, ...sprites]

    const save = async () => {
        setSaving(true)
        setError(null)
        try {
            const body = {
                name: form.name.trim(), nameEn: ownEn, namePt: ownPt, rank: form.rank, sprite: form.sprite || null,
                stats: Object.fromEntries(STATS.map(({ key }) => [key, intOf(form.stats[key])])),
                skills: form.skills, tiers: tiersOf(form),
            }
            const saved = await adminFetch(`/characters/${initial.num}`, { method: 'PUT', body })
            setForm(toForm(saved))
            onSaved(saved)
        } catch (e) {
            setError(e)
        } finally {
            setSaving(false)
        }
    }

    return (
        <Panel title={`${initial.num}. ${initial.name}`} actions={<Button variant="ghost" disabled={saving} onClick={onBack}>Retour à la liste</Button>}>
            <ErrorBanner error={error} />
            <form onSubmit={e => { e.preventDefault(); if (!saving && !problem) save() }}>
                <fieldset disabled={saving} className="flex flex-col gap-5">
                <fieldset className="border border-gray-700 rounded-md p-4">
                    <legend className="px-2 text-sm text-gray-300">Informations de base</legend>
                    <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6">
                        <div className="bg-gray-900 rounded-lg p-3 flex items-center justify-center"><Sprite sprite={form.sprite} size="w-24 h-32" /></div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <TranslatedField label="Nom" hint={gameEn && gamePt
                                ? "L'anglais et le portugais sont préremplis avec la traduction du jeu ; modifiez-les pour la remplacer."
                                : "Anglais et portugais facultatifs. Vides : les joueurs en anglais lisent le français ; les joueurs en portugais lisent l'anglais, ou à défaut le français."} className="md:col-span-2">
                                <LangRow lang="FR">
                                    <input className={inputClassName} value={form.name} maxLength={MAX_NAME}
                                        onChange={e => { const v = e.target.value; setForm(f => ({ ...f, name: v })) }} />
                                </LangRow>
                                <NameRow lang="EN" value={form.nameEn} own={ownEn} gameName={gameEn} placeholder={gameEn || form.name}
                                    onChange={v => setForm(f => ({ ...f, nameEn: v }))} />
                                <NameRow lang="PT" value={form.namePt} own={ownPt} gameName={gamePt}
                                    placeholder={gamePt || form.nameEn.trim() || form.name}
                                    onChange={v => setForm(f => ({ ...f, namePt: v }))} />
                            </TranslatedField>
                            <Field label="Rareté" hint="Change aussi les points gagnés par niveau.">
                                <select className={`${inputClassName} font-kenvector ${RANK_COLORS[form.rank]}`} value={form.rank}
                                    onChange={e => { const v = e.target.value; setForm(f => ({ ...f, rank: v })) }}>
                                    {RANKS.map(r => <option key={r} value={r}>{r}</option>)}
                                </select>
                            </Field>
                            <Field label="Sprite" hint="Pour l'administration ; le client garde son portrait par numéro.">
                                <select className={inputClassName} value={form.sprite}
                                    onChange={e => { const v = e.target.value; setForm(f => ({ ...f, sprite: v })) }}>
                                    <option value="">Aucun</option>
                                    {spriteChoices.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </Field>
                            <span className="text-xs text-gray-500 md:col-span-2">N° {initial.num} : il ne change pas (le client et les joueurs le connaissent).</span>
                        </div>
                    </div>
                </fieldset>

                <fieldset className="border border-gray-700 rounded-md p-4">
                    <legend className="px-2 text-sm text-gray-300">Caractéristiques de base (niveau 1, un seul exemplaire)</legend>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-end">
                        {STATS.map(({ key, label }) => (
                            <Field key={key} label={label}>
                                <input type="number" min={0} max={MAX_STAT} step={1} className={inputClassName} value={form.stats[key]}
                                    onChange={e => { const v = e.target.value; setForm(f => ({ ...f, stats: { ...f.stats, [key]: v } })) }} />
                            </Field>
                        ))}
                        <span className="text-sm text-gray-400 pb-2">Total : {STATS.reduce((s, { key }) => s + (intOf(form.stats[key]) || 0), 0)}</span>
                    </div>
                </fieldset>

                <Preview form={form} pointsPerLevel={rankInfo.pointsPerLevel} maxLevel={data.levels?.max || 100} />
                <Skills form={form} setForm={setForm} available={(data.skills || []).filter(s => !s.only || s.only === initial.num)} />
                <StatTiers form={form} setForm={setForm} rankTiers={rankInfo.tiers || []} />

                {problem && <p className="text-red-300 text-sm">{problem}</p>}
                <div className="flex gap-3">
                    <Button type="submit" disabled={saving || !!problem}>
                        {saving ? <><Spinner className="mr-2" />Enregistrement…</> : 'Enregistrer'}
                    </Button>
                    <Button variant="ghost" disabled={saving} onClick={() => { setForm(toForm(initial)); setError(null) }}>Annuler les changements</Button>
                </div>
                </fieldset>
            </form>
        </Panel>
    )
}

/** The characters of the game (Maestro /admin/characters): list, sort, filter and edition. */
export default function Characters() {
    const [data, setData] = useState(null)
    const [sprites, setSprites] = useState([])
    const [editing, setEditing] = useState(null)
    const [error, setError] = useState(null)
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState(null)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            setData(await adminFetch('/characters'))
            setError(null)
        } catch (e) {
            setError(e)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])
    useEffect(() => {
        adminFetch('/characters?sprites=1').then(r => setSprites((r && r.sprites) || [])).catch(() => setSprites([]))
    }, [])

    const characters = useMemo(() => (data && data.characters) || [], [data])

    const replace = saved => setData(d => ({ ...d, characters: (d.characters || []).map(c => c.num === saved.num ? saved : c) }))

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="text-gray-400 text-sm">
                    Enregistré tout de suite en base par le moteur ; chaque instance le voit en 30 s au plus, et les stats des
                    personnages des joueurs sont recalculées à chaque lecture.
                </span>
                {!editing &&
                    <Button variant="ghost" disabled={loading} onClick={load}>
                        {loading ? <><Spinner className="mr-2" />Chargement…</> : 'Actualiser'}
                    </Button>}
            </div>
            <ErrorBanner error={error} onRetry={editing ? undefined : load} />
            <SuccessBanner>{message}</SuccessBanner>
            {data && (editing
                ? <CharacterEditor key={editing.num} initial={editing} data={data} sprites={sprites}
                    onBack={() => { setEditing(null); setMessage(null) }}
                    onSaved={saved => { replace(saved); setEditing(saved); setMessage(`« ${saved.name} » enregistré en base.`) }} />
                : <CharacterList characters={characters} onEdit={c => { setMessage(null); setEditing(c) }} />)}
        </div>
    )
}
