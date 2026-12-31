import React, { useCallback, useEffect, useState } from 'react'
import { adminFetch, formatDate, formatValue, fromLocalInput, toLocalInput } from '@/utils/adminApi'
import { Button, ConfirmDialog, ErrorBanner, Panel, Spinner, SuccessBanner, LangRow, TranslatedField, inputClassName } from './ui'

// the limits of the engine (GameEvent.java)
const CODE = /^[a-z0-9_-]{1,40}$/
const MAX_NAME = 100
const MAX_DESCRIPTION = 500
const MAX_IMAGE = 500
const MAX_FLOORS = 10
const MAX_ITEMS = 15
const MAX_PER_DAY = 1000
const MAX_REWARD = 2147483647
const MAX_PARTY = 6

const KINDS = [
    { id: 'expedition', label: 'Expédition (un personnage, des étages)' },
    { id: 'raid', label: 'Raid (un groupe contre un boss)' },
]
// the bosses of the engine (Boss.java)
const BOSSES = [
    { id: 'fulbubulg', label: 'Fulbubulg le terrible (troll des cavernes)' },
    { id: 'poule_phoque', label: 'Poule-phoque (facile, XP doublée)' },
    { id: 'crabe_coffre', label: 'Crabe-coffre (moyen, coquille, objets peu communs ou rares)' },
]
const RARITIES = [
    { id: '', label: 'Aucun' },
    { id: 'common', label: 'Commun' },
    { id: 'uncommon', label: 'Peu commun' },
    { id: 'rare', label: 'Rare' },
    { id: 'epic', label: 'Épique' },
    { id: 'legendary', label: 'Légendaire' },
]

const BIOMES = [
    { id: 'mine', label: 'Mine' },
    { id: 'garden', label: 'Jardin' },
    { id: 'lac', label: 'Lac' },
]
const LEVELS = [
    { id: 1, label: '★ Facile' },
    { id: 2, label: '★★ Moyen' },
    { id: 3, label: '★★★ Difficile' },
]

const EMPTY_EVENT = {
    code: '', name: '', nameEn: '', namePt: '', description: '', descriptionEn: '', descriptionPt: '', image: '', level: 1,
    biome: 'mine', floors: 10,
    rewards: { gems: 0, money: 0, items: 0, minRarity: null }, maxPerDay: 1, start: null, end: null, enabled: true,
    sortOrder: 0, kind: 'expedition', partySize: 3, boss: 'fulbubulg',
}

const biomeLabel = id => (BIOMES.find(b => b.id === id) || { label: id }).label
const rarityLabel = id => (RARITIES.find(r => r.id === id) || { label: id }).label
const isRaid = ev => ev.kind === 'raid'
const stars = level => '★'.repeat(Math.max(1, Math.min(3, level || 1)))
const isUrl = text => /^https?:\/\//i.test(text || '')

/** The state of an event for the players, as a colored badge. */
function eventStatus(ev, now = new Date()) {
    if (!ev.enabled) return ['bg-gray-600', 'Désactivé']
    if (ev.end && new Date(ev.end) <= now) return ['bg-gray-700', 'Terminé']
    if (ev.start && new Date(ev.start) > now) return ['bg-yellow-700', 'Programmé']
    return ['bg-green-700', 'Ouvert']
}

function StatusBadge({ ev }) {
    const [color, text] = eventStatus(ev)
    return <span className={`${color} text-white text-xs rounded-full px-3 py-1 whitespace-nowrap`}>{text}</span>
}

/** What the engine expects (Maestro PUT /admin/events/{code}). */
function toBody(ev) {
    return {
        name: ev.name, nameEn: ev.nameEn || null, namePt: ev.namePt || null, description: ev.description || null,
        descriptionEn: ev.descriptionEn || null, descriptionPt: ev.descriptionPt || null, image: ev.image || null, level: ev.level,
        biome: ev.biome, floors: isRaid(ev) ? 1 : ev.floors, kind: ev.kind || 'expedition',
        partySize: isRaid(ev) ? ev.partySize : 1, boss: isRaid(ev) ? ev.boss : null,
        rewards: { gems: ev.rewards.gems, money: ev.rewards.money, items: ev.rewards.items, minRarity: ev.rewards.minRarity || null },
        maxPerDay: ev.maxPerDay, start: ev.start || null, end: ev.end || null, enabled: ev.enabled,
        sortOrder: ev.sortOrder,
    }
}

function rewardsText(rewards) {
    const parts = []
    if (rewards.gems) parts.push(`${formatValue(rewards.gems)} gemmes`)
    if (rewards.money) parts.push(`${formatValue(rewards.money)} or`)
    if (rewards.items) parts.push(`${rewards.items} objet${rewards.items > 1 ? 's' : ''}`)
    if (rewards.minRarity) parts.push(`1 objet ${rarityLabel(rewards.minRarity).toLowerCase()} ou mieux`)
    return parts.length ? parts.join(' · ') : 'aucune'
}

/** '' -> NaN, an integer in [min, max] -> the number */
function parseInt0(value, min, max) {
    const text = String(value).trim()
    if (!/^-?\d+$/.test(text)) return NaN
    const n = Number(text)
    return n >= min && n <= max ? n : NaN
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

/** The list of the events, open or not. */
function EventList({ events, onEdit, onCreate, onToggle, toggling }) {
    return (
        <Panel title="Évènements" actions={<Button onClick={onCreate}>Nouvel évènement</Button>}>
            {events.length === 0
                ? <p className="text-gray-400">Aucun évènement.</p>
                : <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-gray-400 border-b border-gray-700">
                                <th className="py-2 pr-3">Ordre</th>
                                <th className="py-2 pr-3">Évènement</th>
                                <th className="py-2 pr-3">Biome</th>
                                <th className="py-2 pr-3">Niveau</th>
                                <th className="py-2 pr-3">Étages</th>
                                <th className="py-2 pr-3">Récompenses</th>
                                <th className="py-2 pr-3">Par jour</th>
                                <th className="py-2 pr-3">Dates</th>
                                <th className="py-2 pr-3">État</th>
                                <th className="py-2" />
                            </tr>
                        </thead>
                        <tbody>
                            {events.map(ev => (
                                <tr key={ev.code} className="border-b border-gray-800 align-top">
                                    <td className="py-2 pr-3 text-gray-400">{ev.sortOrder}</td>
                                    <td className="py-2 pr-3">
                                        <div className="font-kenvector">{ev.name}</div>
                                        <div className="text-xs text-gray-500">{ev.code}</div>
                                        {isRaid(ev) && <div className="text-xs text-orange-300">Raid · {ev.partySize} personnages · {ev.boss}</div>}
                                    </td>
                                    <td className="py-2 pr-3">{biomeLabel(ev.biome)}</td>
                                    <td className="py-2 pr-3 text-yellow-300">{stars(ev.level)}</td>
                                    <td className="py-2 pr-3">{isRaid(ev) ? 'boss' : ev.floors}</td>
                                    <td className="py-2 pr-3">{rewardsText(ev.rewards || {})}</td>
                                    <td className="py-2 pr-3">{ev.maxPerDay === 0 ? 'illimité' : ev.maxPerDay}</td>
                                    <td className="py-2 pr-3 text-xs whitespace-nowrap">
                                        <div>du {ev.start ? formatDate(ev.start) : '—'}</div>
                                        <div>au {ev.end ? formatDate(ev.end) : '—'}</div>
                                    </td>
                                    <td className="py-2 pr-3"><StatusBadge ev={ev} /></td>
                                    <td className="py-2">
                                        <div className="flex gap-2 justify-end">
                                            <Button variant="ghost" disabled={toggling === ev.code} onClick={() => onToggle(ev)}>
                                                {toggling === ev.code ? <Spinner /> : ev.enabled ? 'Désactiver' : 'Activer'}
                                            </Button>
                                            <Button onClick={() => onEdit(ev)}>Modifier</Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>}
        </Panel>
    )
}

/** Creates an event (initial without code) or edits one. */
function EventEditor({ initial, existingCodes, onSaved, onDeleted, onBack }) {
    const creating = !initial.code
    const [code, setCode] = useState(initial.code)
    const [name, setName] = useState(initial.name || '')
    const [description, setDescription] = useState(initial.description || '')
    const [image, setImage] = useState(initial.image || '')
    const [nameEn, setNameEn] = useState(initial.nameEn || '')
    const [descriptionEn, setDescriptionEn] = useState(initial.descriptionEn || '')
    const [namePt, setNamePt] = useState(initial.namePt || '')
    const [descriptionPt, setDescriptionPt] = useState(initial.descriptionPt || '')
    const [level, setLevel] = useState(initial.level || 1)
    const [biome, setBiome] = useState(initial.biome || 'mine')
    const [floors, setFloors] = useState(String(initial.floors ?? 10))
    const [gems, setGems] = useState(String(initial.rewards?.gems ?? 0))
    const [money, setMoney] = useState(String(initial.rewards?.money ?? 0))
    const [items, setItems] = useState(String(initial.rewards?.items ?? 0))
    const [minRarity, setMinRarity] = useState(initial.rewards?.minRarity || '')
    const [kind, setKind] = useState(initial.kind || 'expedition')
    const [partySize, setPartySize] = useState(String(initial.partySize > 1 ? initial.partySize : 3))
    const [boss, setBoss] = useState(initial.boss || 'fulbubulg')
    const raid = kind === 'raid'
    const [maxPerDay, setMaxPerDay] = useState(String(initial.maxPerDay ?? 1))
    const [start, setStart] = useState(toLocalInput(initial.start))
    const [end, setEnd] = useState(toLocalInput(initial.end))
    const [enabled, setEnabled] = useState(initial.enabled !== false)
    const [sortOrder, setSortOrder] = useState(String(initial.sortOrder ?? 0))
    const [saving, setSaving] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)
    const [error, setError] = useState(null)
    const [imageBroken, setImageBroken] = useState(false)

    useEffect(() => { setImageBroken(false) }, [image])

    const f = raid ? 1 : parseInt0(floors, 1, MAX_FLOORS)
    const party = raid ? parseInt0(partySize, 1, MAX_PARTY) : 1
    const g = parseInt0(gems, 0, MAX_REWARD)
    const m = parseInt0(money, 0, MAX_REWARD)
    const it = parseInt0(items, 0, MAX_ITEMS)
    const perDay = parseInt0(maxPerDay, 0, MAX_PER_DAY)
    const order = parseInt0(sortOrder, -1000000, 1000000)
    const startIso = fromLocalInput(start)
    const endIso = fromLocalInput(end)

    const problem = !CODE.test(code) ? 'Le code fait 1 à 40 caractères : minuscules, chiffres, - ou _.'
        : creating && existingCodes.includes(code) ? 'Un évènement porte déjà ce code.'
        : !name.trim() ? 'Le titre est obligatoire.'
        : name.length > MAX_NAME ? `Le titre fait ${MAX_NAME} caractères au plus.`
        : description.length > MAX_DESCRIPTION ? `La description fait ${MAX_DESCRIPTION} caractères au plus.`
        : image.length > MAX_IMAGE ? `L'image fait ${MAX_IMAGE} caractères au plus.`
        : Number.isNaN(f) ? `Le nombre d'étages va de 1 à ${MAX_FLOORS}.`
        : Number.isNaN(party) ? `Le groupe d'un raid va de 1 à ${MAX_PARTY} personnages.`
        : Number.isNaN(g) ? 'Les gemmes sont un entier positif.'
        : Number.isNaN(m) ? "L'or est un entier positif."
        : Number.isNaN(it) ? `Les objets vont de 0 à ${MAX_ITEMS}.`
        : Number.isNaN(perDay) ? `Les expéditions par jour vont de 0 (illimité) à ${MAX_PER_DAY}.`
        : Number.isNaN(order) ? "L'ordre est un entier."
        : startIso && endIso && endIso <= startIso ? 'La fin doit être après le début.'
        : null

    const current = {
        code, name: name.trim(), nameEn: nameEn.trim(), namePt: namePt.trim(), description: description.trim(),
        descriptionEn: descriptionEn.trim(), descriptionPt: descriptionPt.trim(), image: image.trim(), level, biome, floors: f,
        rewards: { gems: g, money: m, items: it, minRarity: minRarity || null }, maxPerDay: perDay, start: startIso,
        end: endIso, enabled, sortOrder: order, kind, partySize: party, boss: raid ? boss : null,
    }

    const save = async () => {
        setSaving(true)
        setError(null)
        try {
            const result = await adminFetch(`/events/${encodeURIComponent(code)}`, { method: 'PUT', body: toBody(current) })
            onSaved(result, creating ? 'Évènement créé et enregistré en base.' : 'Évènement enregistré en base.')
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
            await adminFetch(`/events/${encodeURIComponent(code)}`, { method: 'DELETE' })
            onDeleted(code)
        } catch (e) {
            setError(e)
            setDeleting(false)
        }
    }

    return (
        <Panel title={creating ? 'Nouvel évènement' : `Évènement « ${initial.name} »`}
            actions={<>
                {!creating && <StatusBadge ev={initial} />}
                <Button variant="ghost" onClick={onBack}>Retour à la liste</Button>
            </>}>
            <ErrorBanner error={error} />
            <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); save() }}>
                <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input type="checkbox" className="h-5 w-5" checked={enabled} onChange={e => setEnabled(e.target.checked)} />
                    <span className="font-kenvector">{enabled ? 'Évènement activé' : 'Évènement désactivé'}</span>
                    <span className="text-xs text-gray-500">désactivé : fermé quelles que soient les dates</span>
                </label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field label="Code (identifiant)" hint={creating ? 'Minuscules, chiffres, - ou _ ; ne change plus ensuite.' : 'Ne change pas.'}>
                        <input className={inputClassName} value={code} disabled={!creating} maxLength={40}
                            placeholder="noel-2026" onChange={e => setCode(e.target.value.toLowerCase())} />
                    </Field>
                    <Field label="Ordre d'affichage" hint="Les évènements sont listés par ordre croissant.">
                        <input type="number" step="1" className={inputClassName} value={sortOrder} onChange={e => setSortOrder(e.target.value)} />
                    </Field>
                </div>

                <TranslatedField label="Titre" hint="Anglais et portugais facultatifs. Vides : les joueurs en anglais lisent le français ; les joueurs en portugais lisent l'anglais, ou à défaut le français.">
                    <LangRow lang="FR">
                        <input className={inputClassName} value={name} maxLength={MAX_NAME} placeholder="Évènement de Noël"
                            onChange={e => setName(e.target.value)} />
                    </LangRow>
                    <LangRow lang="EN">
                        <input className={inputClassName} value={nameEn} maxLength={MAX_NAME} placeholder={name.trim() || 'Christmas event'}
                            onChange={e => setNameEn(e.target.value)} />
                    </LangRow>
                    <LangRow lang="PT">
                        <input className={inputClassName} value={namePt} maxLength={MAX_NAME}
                            placeholder={nameEn.trim() || name.trim() || 'Evento de Natal'} onChange={e => setNamePt(e.target.value)} />
                    </LangRow>
                </TranslatedField>

                <TranslatedField label="Description" hint="Anglais et portugais facultatifs. Vides : les joueurs en anglais lisent le français ; les joueurs en portugais lisent l'anglais, ou à défaut le français.">
                    <LangRow lang="FR" note={`${description.length} / ${MAX_DESCRIPTION}`}>
                        <textarea className={inputClassName} rows={3} maxLength={MAX_DESCRIPTION} value={description}
                            placeholder="Une expédition par jour, 1000 gemmes à la clé !" onChange={e => setDescription(e.target.value)} />
                    </LangRow>
                    <LangRow lang="EN" note={`${descriptionEn.length} / ${MAX_DESCRIPTION}`}>
                        <textarea className={inputClassName} rows={3} maxLength={MAX_DESCRIPTION} value={descriptionEn}
                            placeholder={description.trim() || 'One expedition a day, 1000 gems to win!'} onChange={e => setDescriptionEn(e.target.value)} />
                    </LangRow>
                    <LangRow lang="PT" note={`${descriptionPt.length} / ${MAX_DESCRIPTION}`}>
                        <textarea className={inputClassName} rows={3} maxLength={MAX_DESCRIPTION} value={descriptionPt}
                            placeholder={descriptionEn.trim() || description.trim() || 'Uma expedição por dia, 1000 gemas para ganhar!'}
                            onChange={e => setDescriptionPt(e.target.value)} />
                    </LangRow>
                </TranslatedField>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-start">
                    <Field label="Image" hint="URL d'une image (https://…) ou nom d'un sprite du client (Resources/Events/<nom>).">
                        <input className={inputClassName} value={image} maxLength={MAX_IMAGE} placeholder="https://treasure-inc.fr/events/noel.png"
                            onChange={e => setImage(e.target.value)} />
                    </Field>
                    <div className="w-40 h-24 rounded-md bg-gray-900 flex items-center justify-center overflow-hidden text-xs text-gray-500 text-center px-2">
                        {isUrl(image) && !imageBroken
                            // eslint-disable-next-line @next/next/no-img-element
                            ? <img src={image} alt="" className="object-cover w-full h-full" onError={() => setImageBroken(true)} />
                            : image ? (imageBroken ? 'Image introuvable' : `Sprite « ${image} »`) : 'Image du premier lieu'}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Field label="Type" hint="Un raid n'a pas d'étages : un seul combat contre le boss.">
                        <select className={inputClassName} value={kind} onChange={e => setKind(e.target.value)}>
                            {KINDS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
                        </select>
                    </Field>
                    {raid && <>
                        <Field label="Boss">
                            <select className={inputClassName} value={boss} onChange={e => setBoss(e.target.value)}>
                                {BOSSES.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
                            </select>
                        </Field>
                        <Field label="Personnages du groupe" hint={`Tous différents, 1 à ${MAX_PARTY}. La vie du boss suit la taille du groupe.`}>
                            <input type="number" min={1} max={MAX_PARTY} step="1" className={inputClassName} value={partySize}
                                onChange={e => setPartySize(e.target.value)} />
                        </Field>
                    </>}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Field label="Biome" hint="Le décor de l'expédition, quel que soit le niveau.">
                        <select className={inputClassName} value={biome} onChange={e => setBiome(e.target.value)}>
                            {BIOMES.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
                        </select>
                    </Field>
                    <Field label="Niveau" hint="Ce qu'on y rencontre.">
                        <select className={inputClassName} value={level} onChange={e => setLevel(Number(e.target.value))}>
                            {LEVELS.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
                        </select>
                    </Field>
                    {!raid &&
                        <Field label="Étages" hint={`1 à ${MAX_FLOORS}.`}>
                            <input type="number" min={1} max={MAX_FLOORS} step="1" className={inputClassName} value={floors}
                                onChange={e => setFloors(e.target.value)} />
                        </Field>}
                </div>

                <fieldset className="border border-gray-700 rounded-md p-4">
                    <legend className="px-2 text-sm text-gray-300">
                        {raid ? 'Récompenses (à l\'ouverture du coffre, si le boss est vaincu)'
                            : 'Récompenses (à l\'ouverture du coffre, au prorata des étages finis)'}
                    </legend>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Field label="Gemmes">
                            <input type="number" min={0} step="1" className={inputClassName} value={gems} onChange={e => setGems(e.target.value)} />
                        </Field>
                        <Field label="Or">
                            <input type="number" min={0} step="1" className={inputClassName} value={money} onChange={e => setMoney(e.target.value)} />
                        </Field>
                        <Field label="Objets" hint={`0 à ${MAX_ITEMS}, tirés comme dans un coffre du niveau.`}>
                            <input type="number" min={0} max={MAX_ITEMS} step="1" className={inputClassName} value={items} onChange={e => setItems(e.target.value)} />
                        </Field>
                        <Field label="Objet garanti" hint="En plus : un objet d'au moins cette rareté, si le bout est atteint.">
                            <select className={inputClassName} value={minRarity} onChange={e => setMinRarity(e.target.value)}>
                                {RARITIES.map(r => <option key={r.id} value={r.id}>{r.id ? `${r.label} ou mieux` : r.label}</option>)}
                            </select>
                        </Field>
                    </div>
                </fieldset>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Field label="Expéditions par jour et par joueur" hint="0 : illimité. Le jour commence à minuit (Europe/Paris).">
                        <input type="number" min={0} max={MAX_PER_DAY} step="1" className={inputClassName} value={maxPerDay}
                            onChange={e => setMaxPerDay(e.target.value)} />
                    </Field>
                    <Field label="Début (optionnel)" hint="Sans début : ouvert tout de suite.">
                        <input type="datetime-local" className={inputClassName} value={start} onChange={e => setStart(e.target.value)} />
                    </Field>
                    <Field label="Fin (optionnelle)" hint="Sans fin : ouvert pour toujours.">
                        <input type="datetime-local" className={inputClassName} value={end} onChange={e => setEnd(e.target.value)} />
                    </Field>
                </div>

                {problem && <p className="text-red-300 text-sm">{problem}</p>}
                <div className="flex flex-wrap gap-3 justify-between">
                    <Button type="submit" disabled={saving || !!problem}>
                        {saving ? <><Spinner className="mr-2" />Enregistrement…</> : creating ? "Créer l'évènement" : 'Enregistrer'}
                    </Button>
                    {!creating &&
                        <Button variant="danger" disabled={deleting} onClick={() => setConfirmDelete(true)}>
                            {deleting ? <><Spinner className="mr-2" />Suppression…</> : 'Supprimer'}
                        </Button>}
                </div>
            </form>
            <ConfirmDialog open={confirmDelete} danger title="Supprimer l'évènement ?" confirmLabel="Supprimer"
                onConfirm={remove} onCancel={() => setConfirmDelete(false)}>
                « {initial.name} » disparaîtra du jeu. Les expéditions déjà envoyées reviendront quand même.
                Pour le fermer sans le perdre, désactivez-le plutôt.
            </ConfirmDialog>
        </Panel>
    )
}

/** The events of the game (Maestro /admin/events): list, creation, edition, activation. */
export default function Events() {
    const [events, setEvents] = useState(null)
    const [editing, setEditing] = useState(null)
    const [error, setError] = useState(null)
    const [loading, setLoading] = useState(false)
    const [toggling, setToggling] = useState(null)
    const [message, setMessage] = useState(null)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            const result = await adminFetch('/events')
            setEvents(result.events || [])
            setError(null)
        } catch (e) {
            setError(e)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    const replace = saved => setEvents(list => {
        const others = (list || []).filter(e => e.code !== saved.code)
        return [...others, saved].sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))
    })

    const toggle = async ev => {
        setToggling(ev.code)
        setError(null)
        setMessage(null)
        try {
            const saved = await adminFetch(`/events/${encodeURIComponent(ev.code)}`,
                { method: 'PUT', body: toBody({ ...ev, enabled: !ev.enabled }) })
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
            {editing
                ? <EventEditor key={editing.code || 'new'} initial={editing} existingCodes={(events || []).map(e => e.code)}
                    onBack={() => { setEditing(null); setMessage(null) }}
                    onSaved={(saved, text) => { replace(saved); setEditing(saved); setMessage(text) }}
                    onDeleted={code => {
                        setEvents(list => (list || []).filter(e => e.code !== code))
                        setEditing(null)
                        setMessage('Évènement supprimé.')
                    }} />
                : events && <EventList events={events} toggling={toggling} onToggle={toggle}
                    onEdit={ev => { setMessage(null); setEditing(ev) }}
                    onCreate={() => { setMessage(null); setEditing({ ...EMPTY_EVENT }) }} />}
        </div>
    )
}
