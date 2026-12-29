import React, { useEffect, useState } from 'react'
import { adminFetch, formatValue } from '@/utils/adminApi'
import { Button, ConfirmDialog, ErrorBanner, Panel, Spinner, SuccessBanner, LangRow, TranslatedField, inputClassName } from './ui'

const MAX_TITLE = 120
const MAX_AMOUNT = 100000000
const MAX_ITEMS = 100
const MAX_KEYS = 10000
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']
const PUBLIC_KEY = /^\d{11}$/

const TARGETS = [
    { id: 'keys', label: 'Joueurs précis' },
    { id: 'criteria', label: 'Selon des critères' },
    { id: 'all', label: 'Tous les joueurs' },
]

/** '' -> null, an integer in [min, max] -> the number, anything else -> NaN */
function parseOptionalInt(value, min, max) {
    const text = String(value).trim()
    if (text === '') return null
    if (!/^\d+$/.test(text)) return NaN
    const n = Number(text)
    return n >= min && n <= max ? n : NaN
}

function splitKeys(text) {
    return [...new Set(text.split(/[\s,;]+/).map(k => k.trim()).filter(Boolean))]
}

function NumberField({ label, value, onChange, min = 0, max, placeholder, hint }) {
    return (
        <label className="flex flex-col gap-1">
            <span className="text-sm text-gray-300">{label}</span>
            <input type="number" min={min} max={max} step="1" value={value} placeholder={placeholder}
                onChange={e => onChange(e.target.value)} className={inputClassName} />
            {hint && <span className="text-xs text-gray-500">{hint}</span>}
        </label>
    )
}

/**
 * Sends a gift to the gift box of the players (Maestro POST /admin/gifts).
 * initialPublicKey: pre-fills the recipient (link "Envoyer un cadeau" of the player sheet).
 */
export default function Gifts({ initialPublicKey }) {
    const [title, setTitle] = useState('')
    const [titleEn, setTitleEn] = useState('')
    const [titlePt, setTitlePt] = useState('')
    const [gems, setGems] = useState('')
    const [money, setMoney] = useState('')
    const [items, setItems] = useState('')
    const [rarity, setRarity] = useState('')
    const [expiresInDays, setExpiresInDays] = useState('')
    const [target, setTarget] = useState('keys')
    const [keysText, setKeysText] = useState(initialPublicKey || '')
    const [activeDays, setActiveDays] = useState('')
    const [inactiveDays, setInactiveDays] = useState('')
    const [createdDays, setCreatedDays] = useState('')
    const [confirming, setConfirming] = useState(false)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState(null)
    const [sent, setSent] = useState(null)

    useEffect(() => {
        if (initialPublicKey) {
            setTarget('keys')
            setKeysText(initialPublicKey)
        }
    }, [initialPublicKey])

    const g = parseOptionalInt(gems, 0, MAX_AMOUNT)
    const m = parseOptionalInt(money, 0, MAX_AMOUNT)
    const it = parseOptionalInt(items, 0, MAX_ITEMS)
    const exp = parseOptionalInt(expiresInDays, 1, 3650)
    const active = parseOptionalInt(activeDays, 1, 36500)
    const inactive = parseOptionalInt(inactiveDays, 1, 36500)
    const created = parseOptionalInt(createdDays, 1, 36500)
    const keys = splitKeys(keysText)
    const badKeys = keys.filter(k => !PUBLIC_KEY.test(k))

    const problem = !title.trim() ? "L'intitulé est obligatoire."
        : title.length > MAX_TITLE ? `L'intitulé fait ${MAX_TITLE} caractères au plus.`
        : titleEn.length > MAX_TITLE ? `L'intitulé anglais fait ${MAX_TITLE} caractères au plus.`
        : titlePt.length > MAX_TITLE ? `L'intitulé portugais fait ${MAX_TITLE} caractères au plus.`
        : [g, m].some(Number.isNaN) ? `Gemmes et or : entiers entre 0 et ${formatValue(MAX_AMOUNT)}.`
        : Number.isNaN(it) ? `Objets : entier entre 0 et ${MAX_ITEMS}.`
        : !(g > 0 || m > 0 || it > 0) ? 'Il faut au moins une gemme, une pièce ou un objet.'
        : Number.isNaN(exp) ? 'Expiration : entre 1 et 3650 jours.'
        : target === 'keys' && keys.length === 0 ? 'Indiquez au moins une clé publique.'
        : target === 'keys' && badKeys.length > 0 ? `Clés publiques invalides (11 chiffres) : ${badKeys.slice(0, 5).join(', ')}${badKeys.length > 5 ? '…' : ''}`
        : target === 'keys' && keys.length > MAX_KEYS ? `${MAX_KEYS} clés publiques au plus.`
        : target === 'criteria' && [active, inactive, created].some(Number.isNaN) ? 'Critères : nombres de jours entiers, 1 au moins.'
        : target === 'criteria' && active === null && inactive === null && created === null ? 'Indiquez au moins un critère (ou choisissez « Tous les joueurs »).'
        : null

    const players = target === 'all' ? null
        : target === 'keys' ? { publicKeys: keys }
        : {
            ...(active !== null ? { activeDays: active } : {}),
            ...(inactive !== null ? { inactiveDays: inactive } : {}),
            ...(created !== null ? { createdDays: created } : {}),
        }

    const reward = {
        ...(g ? { gems: g } : {}),
        ...(m ? { money: m } : {}),
        ...(it ? { items: it } : {}),
        ...(it && rarity ? { rarity } : {}),
    }

    const rewardText = [
        g ? `${formatValue(g)} gemmes` : null,
        m ? `${formatValue(m)} or` : null,
        it ? `${it} objet${it > 1 ? 's' : ''}${rarity ? ` ${rarity}` : ''}` : null,
    ].filter(Boolean).join(', ')

    const recipientsText = target === 'all' ? 'TOUS les joueurs'
        : target === 'keys' ? (keys.length === 1 ? `le joueur ${keys[0]}` : `${keys.length} joueurs`)
        : [
            active !== null ? `actifs depuis ${active} j` : null,
            inactive !== null ? `absents depuis ${inactive} j` : null,
            created !== null ? `inscrits depuis ${created} j au plus` : null,
        ].filter(Boolean).join(' et ').replace(/^/, 'les joueurs ')

    const send = async () => {
        setConfirming(false)
        setSending(true)
        setError(null)
        setSent(null)
        try {
            const result = await adminFetch('/gifts', {
                method: 'POST',
                body: {
                    title: title.trim(), titleEn: titleEn.trim() || null, titlePt: titlePt.trim() || null, reward, players,
                    expiresInDays: exp,
                },
            })
            setSent(`Cadeau envoyé à ${formatValue(result.sent)} joueur${result.sent > 1 ? 's' : ''} (envoi ${result.batch}).`)
        } catch (e) {
            setError(e)
        } finally {
            setSending(false)
        }
    }

    return (
        <Panel title="Envoyer un cadeau">
            <ErrorBanner error={error} />
            <SuccessBanner>{sent}</SuccessBanner>
            <p className="text-gray-400 text-sm mb-4">
                Le cadeau arrive dans la boîte à cadeaux des joueurs (bouton à côté des quêtes) ; ils récupèrent les
                gemmes, l&apos;or et les objets en l&apos;ouvrant. Sans rareté, chaque objet est tiré comme dans un coffre.
            </p>
            <form className="flex flex-col gap-5 max-w-3xl" onSubmit={e => { e.preventDefault(); if (!problem) setConfirming(true) }}>
                <TranslatedField label="Intitulé lu par le joueur"
                    hint="Anglais et portugais facultatifs. Vides : les joueurs en anglais lisent le français ; les joueurs en portugais lisent l'anglais, ou à défaut le français.">
                    <LangRow lang="FR" note={`${title.length} / ${MAX_TITLE}`}>
                        <input className={inputClassName} maxLength={MAX_TITLE} value={title}
                            placeholder="Merci pour votre patience : voici quelques gemmes !"
                            onChange={e => setTitle(e.target.value)} />
                    </LangRow>
                    <LangRow lang="EN" note={`${titleEn.length} / ${MAX_TITLE}`}>
                        <input className={inputClassName} maxLength={MAX_TITLE} value={titleEn}
                            placeholder={title.trim() || 'Thanks for your patience: here are some gems!'}
                            onChange={e => setTitleEn(e.target.value)} />
                    </LangRow>
                    <LangRow lang="PT" note={`${titlePt.length} / ${MAX_TITLE}`}>
                        <input className={inputClassName} maxLength={MAX_TITLE} value={titlePt}
                            placeholder={titleEn.trim() || title.trim() || 'Obrigado pela paciência: aqui estão algumas gemas!'}
                            onChange={e => setTitlePt(e.target.value)} />
                    </LangRow>
                </TranslatedField>

                <fieldset className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <NumberField label="Gemmes" value={gems} onChange={setGems} max={MAX_AMOUNT} placeholder="0" />
                    <NumberField label="Or" value={money} onChange={setMoney} max={MAX_AMOUNT} placeholder="0" />
                    <NumberField label="Objets" value={items} onChange={setItems} max={MAX_ITEMS} placeholder="0" />
                    <label className="flex flex-col gap-1">
                        <span className="text-sm text-gray-300">Rareté des objets</span>
                        <select className={inputClassName} value={rarity} onChange={e => setRarity(e.target.value)} disabled={!it}>
                            <option value="">Tirage comme un coffre</option>
                            {RARITIES.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                    </label>
                </fieldset>

                <div className="sm:w-1/2 md:w-1/4">
                    <NumberField label="Expire après (jours)" value={expiresInDays} onChange={setExpiresInDays}
                        min={1} max={3650} placeholder="jamais" />
                </div>

                <fieldset className="flex flex-col gap-3">
                    <legend className="text-sm text-gray-300 mb-2">Destinataires</legend>
                    <div className="flex flex-wrap gap-2">
                        {TARGETS.map(t => (
                            <button key={t.id} type="button" onClick={() => setTarget(t.id)}
                                className={`px-3 py-1 rounded-md text-sm focus:outline-none ${target === t.id ? 'bg-gray-500 ring-2 ring-black text-white' : 'bg-gray-900 text-gray-300 hover:bg-gray-700'}`}>
                                {t.label}
                            </button>
                        ))}
                    </div>
                    {target === 'keys' && (
                        <label className="flex flex-col gap-1">
                            <span className="text-sm text-gray-300">Clés publiques (11 chiffres, séparées par des espaces, virgules ou retours à la ligne)</span>
                            <textarea className={`${inputClassName} font-mono`} rows={3} value={keysText}
                                placeholder="12345678901" onChange={e => setKeysText(e.target.value)} />
                            <span className="text-xs text-gray-500 self-end">{keys.length} joueur{keys.length > 1 ? 's' : ''}</span>
                        </label>
                    )}
                    {target === 'criteria' && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <NumberField label="Actifs depuis (jours)" value={activeDays} onChange={setActiveDays} min={1}
                                hint="joué au moins une fois sur la période" />
                            <NumberField label="Absents depuis (jours)" value={inactiveDays} onChange={setInactiveDays} min={1}
                                hint="pour les faire revenir" />
                            <NumberField label="Inscrits depuis (jours) au plus" value={createdDays} onChange={setCreatedDays} min={1}
                                hint="pour accueillir les nouveaux" />
                        </div>
                    )}
                    {target === 'criteria' && <p className="text-xs text-gray-500">Les critères se cumulent (ET).</p>}
                    {target === 'all' && <p className="text-yellow-300 text-sm">Chaque joueur inscrit recevra ce cadeau.</p>}
                </fieldset>

                {problem && <p className="text-red-300 text-sm">{problem}</p>}
                <div>
                    <Button type="submit" variant={target === 'all' ? 'danger' : 'primary'} disabled={sending || !!problem}>
                        {sending ? <><Spinner className="mr-2" />Envoi…</> : 'Envoyer le cadeau'}
                    </Button>
                </div>
            </form>
            <ConfirmDialog open={confirming} danger={target === 'all'} title="Envoyer ce cadeau ?" confirmLabel="Envoyer"
                onConfirm={send} onCancel={() => setConfirming(false)}>
                <p className="mb-2">« {title.trim()} »</p>
                {titleEn.trim() && <p className="mb-2">En anglais : « {titleEn.trim()} »</p>}
                {titlePt.trim() && <p className="mb-2">En portugais : « {titlePt.trim()} »</p>}
                <p className="mb-2">{rewardText}{exp ? `, valable ${exp} jour${exp > 1 ? 's' : ''}` : ', sans expiration'}.</p>
                <p>Destinataires : {recipientsText}.</p>
            </ConfirmDialog>
        </Panel>
    )
}
