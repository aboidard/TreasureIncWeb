import React, { useCallback, useEffect, useState } from 'react'
import { adminFetch, formatDate, fromLocalInput, toLocalInput } from '@/utils/adminApi'
import { Button, ConfirmDialog, ErrorBanner, Panel, Spinner, SuccessBanner, LangRow, TranslatedField, inputClassName } from './ui'

const MAX_REASON = 500
const VERSION = /^\d{1,6}(\.\d{1,6}){0,3}$/

function StatusBadge({ maintenance }) {
    if (!maintenance) return null
    const { enabled, active } = maintenance
    const [color, text] = active
        ? ['bg-red-700', 'Maintenance en cours']
        : enabled ? ['bg-yellow-700', 'Maintenance planifiée'] : ['bg-green-700', 'Jeu ouvert']
    return <span className={`${color} text-white text-xs rounded-full px-3 py-1`}>{text}</span>
}

function MaintenancePanel({ settings, onSaved }) {
    const m = settings.maintenance
    const [enabled, setEnabled] = useState(m.enabled)
    const [reason, setReason] = useState(m.reason || '')
    const [reasonEn, setReasonEn] = useState(m.reasonEn || '')
    const [reasonPt, setReasonPt] = useState(m.reasonPt || '')
    const [start, setStart] = useState(toLocalInput(m.start))
    const [end, setEnd] = useState(toLocalInput(m.end))
    const [confirming, setConfirming] = useState(false)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState(null)
    const [saved, setSaved] = useState(null)

    // the form follows the settings after each save or reload
    useEffect(() => {
        setEnabled(m.enabled)
        setReason(m.reason || '')
        setReasonEn(m.reasonEn || '')
        setReasonPt(m.reasonPt || '')
        setStart(toLocalInput(m.start))
        setEnd(toLocalInput(m.end))
    }, [m.enabled, m.reason, m.reasonEn, m.reasonPt, m.start, m.end])

    const startIso = fromLocalInput(start)
    const endIso = fromLocalInput(end)
    const problem = enabled && !reason.trim() ? 'Le libellé de la raison est obligatoire pour activer la maintenance.'
        : reason.length > MAX_REASON ? `Le libellé fait ${MAX_REASON} caractères au plus.`
        : reasonEn.length > MAX_REASON ? `Le libellé anglais fait ${MAX_REASON} caractères au plus.`
        : reasonPt.length > MAX_REASON ? `Le libellé portugais fait ${MAX_REASON} caractères au plus.`
        : startIso && endIso && endIso <= startIso ? 'La fin doit être après le début.'
        : null
    // switching on (or changing a maintenance under way) cuts the players off: confirm first
    const cutsPlayers = enabled && (!startIso || new Date(startIso) <= new Date())

    const save = async () => {
        setConfirming(false)
        setSaving(true)
        setError(null)
        setSaved(null)
        try {
            const result = await adminFetch('/settings/maintenance', {
                method: 'PUT',
                body: {
                    enabled, reason: reason.trim() || null, reasonEn: reasonEn.trim() || null, reasonPt: reasonPt.trim() || null,
                    start: startIso, end: endIso,
                },
            })
            setSaved(result.maintenance.active ? 'Maintenance activée : les joueurs ne peuvent plus jouer.'
                : result.maintenance.enabled ? 'Maintenance planifiée.' : 'Maintenance désactivée : le jeu est ouvert.')
            onSaved(result)
        } catch (e) {
            setError(e)
        } finally {
            setSaving(false)
        }
    }

    return (
        <Panel title="Mode maintenance" actions={<StatusBadge maintenance={m} />}>
            <ErrorBanner error={error} />
            <SuccessBanner>{saved}</SuccessBanner>
            <p className="text-gray-400 text-sm mb-4">
                Pendant la maintenance, l&apos;API et le moteur refusent toute requête du jeu (connexion, expéditions…)
                avec le libellé ci-dessous ; l&apos;application Unity l&apos;affiche avec l&apos;heure de fin.
                Sans début, elle commence tout de suite ; sans fin, elle dure jusqu&apos;à ce qu&apos;on la coupe ;
                passée la fin, le jeu rouvre tout seul.
            </p>
            <form className="flex flex-col gap-4 max-w-xl" onSubmit={e => { e.preventDefault(); cutsPlayers ? setConfirming(true) : save() }}>
                <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input type="checkbox" className="h-5 w-5" checked={enabled} onChange={e => setEnabled(e.target.checked)} />
                    <span className="font-kenvector">{enabled ? 'Maintenance activée' : 'Maintenance désactivée'}</span>
                </label>
                <TranslatedField label="Raison affichée aux joueurs"
                    hint="Anglais et portugais facultatifs. Vides : les joueurs en anglais lisent le français ; les joueurs en portugais lisent l'anglais, ou à défaut le français.">
                    <LangRow lang="FR" note={`${reason.length} / ${MAX_REASON}`}>
                        <textarea className={inputClassName} rows={3} maxLength={MAX_REASON} value={reason}
                            placeholder="Mise à jour du serveur, retour prévu vers 14 h."
                            onChange={e => setReason(e.target.value)} />
                    </LangRow>
                    <LangRow lang="EN" note={`${reasonEn.length} / ${MAX_REASON}`}>
                        <textarea className={inputClassName} rows={3} maxLength={MAX_REASON} value={reasonEn}
                            placeholder={reason.trim() || 'Server update, back around 2 pm.'}
                            onChange={e => setReasonEn(e.target.value)} />
                    </LangRow>
                    <LangRow lang="PT" note={`${reasonPt.length} / ${MAX_REASON}`}>
                        <textarea className={inputClassName} rows={3} maxLength={MAX_REASON} value={reasonPt}
                            placeholder={reasonEn.trim() || reason.trim() || 'Atualização do servidor, volta prevista por volta das 14h.'}
                            onChange={e => setReasonPt(e.target.value)} />
                    </LangRow>
                </TranslatedField>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1">
                        <span className="text-sm text-gray-300">Début (optionnel)</span>
                        <input type="datetime-local" className={inputClassName} value={start} onChange={e => setStart(e.target.value)} />
                    </label>
                    <label className="flex flex-col gap-1">
                        <span className="text-sm text-gray-300">Fin (optionnelle)</span>
                        <input type="datetime-local" className={inputClassName} value={end} onChange={e => setEnd(e.target.value)} />
                    </label>
                </div>
                {problem && <p className="text-red-300 text-sm">{problem}</p>}
                <div>
                    <Button type="submit" variant={cutsPlayers ? 'danger' : 'primary'} disabled={saving || !!problem}>
                        {saving ? <><Spinner className="mr-2" />Enregistrement…</> : 'Enregistrer'}
                    </Button>
                </div>
            </form>
            <ConfirmDialog open={confirming} danger title="Mettre le jeu en maintenance ?" confirmLabel="Activer"
                onConfirm={save} onCancel={() => setConfirming(false)}>
                Les joueurs ne pourront plus se connecter ni jouer
                {endIso ? ` jusqu'au ${formatDate(endIso)}` : " jusqu'à ce que la maintenance soit désactivée"}.
            </ConfirmDialog>
        </Panel>
    )
}

function ClientVersionPanel({ settings, onSaved }) {
    const [version, setVersion] = useState(settings.minClientVersion)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState(null)
    const [saved, setSaved] = useState(null)

    useEffect(() => { setVersion(settings.minClientVersion) }, [settings.minClientVersion])

    const valid = VERSION.test(version.trim())

    const save = async () => {
        setSaving(true)
        setError(null)
        setSaved(null)
        try {
            const result = await adminFetch('/settings/min-client-version', { method: 'PUT', body: { version: version.trim() } })
            setSaved(`Version minimale : ${result.minClientVersion}.`)
            onSaved(result)
        } catch (e) {
            setError(e)
        } finally {
            setSaving(false)
        }
    }

    return (
        <Panel title="Version minimale du client">
            <ErrorBanner error={error} />
            <SuccessBanner>{saved}</SuccessBanner>
            <p className="text-gray-400 text-sm mb-4">
                La plus ancienne version de l&apos;application Unity (Application.version, ex. 0.22) qui peut se connecter.
                Une version plus ancienne invite le joueur à mettre l&apos;application à jour. 0 : toutes les versions.
            </p>
            <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); save() }}>
                <label className="flex flex-col gap-1">
                    <span className="text-sm text-gray-300">Version</span>
                    <input className={inputClassName} value={version} onChange={e => setVersion(e.target.value)} placeholder="0.22" />
                </label>
                <Button type="submit" disabled={saving || !valid || version.trim() === settings.minClientVersion}>
                    {saving ? <><Spinner className="mr-2" />Enregistrement…</> : 'Enregistrer'}
                </Button>
                {!valid && <span className="text-red-300 text-sm">Des nombres séparés par des points, ex. 0.22.</span>}
            </form>
        </Panel>
    )
}

/** The version under internal test on the Play Store, which plays on DEV: to empty before promoting the build. */
function TestVersionPanel({ settings, onSaved }) {
    const current = settings.testClientVersion || ''
    const [version, setVersion] = useState(current)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState(null)
    const [saved, setSaved] = useState(null)

    useEffect(() => { setVersion(current) }, [current])

    const valid = version.trim() === '' || VERSION.test(version.trim())

    const save = async (value) => {
        setSaving(true)
        setError(null)
        setSaved(null)
        try {
            const result = await adminFetch('/settings/test-client-version', { method: 'PUT', body: { version: value } })
            setSaved(result.testClientVersion ? `La version ${result.testClientVersion} joue sur DEV.`
                : 'Aucune version en test : toutes jouent en production.')
            onSaved(result)
        } catch (e) {
            setError(e)
        } finally {
            setSaving(false)
        }
    }

    return (
        <Panel title="Version en test interne" actions={
            <span className={`${current ? 'bg-yellow-700' : 'bg-gray-700'} text-white text-xs rounded-full px-3 py-1`}>
                {current ? `${current} sur DEV` : 'Aucune'}
            </span>}>
            <ErrorBanner error={error} />
            <SuccessBanner>{saved}</SuccessBanner>
            <p className="text-gray-400 text-sm mb-4">
                L&apos;application qui a exactement cette version joue sur le serveur de DEV, les autres en production.
                Elle doit être plus récente que la version minimale. À régler sur l&apos;admin de production.
            </p>
            <p className="text-yellow-300 text-sm mb-4">
                À vider avant de promouvoir le build en test ouvert : sinon les joueurs qui le reçoivent arrivent sur DEV.
            </p>
            <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); save(version.trim()) }}>
                <label className="flex flex-col gap-1">
                    <span className="text-sm text-gray-300">Version</span>
                    <input className={inputClassName} value={version} onChange={e => setVersion(e.target.value)} placeholder="Aucune" />
                </label>
                <Button type="submit" disabled={saving || !valid || version.trim() === current}>
                    {saving ? <><Spinner className="mr-2" />Enregistrement…</> : 'Enregistrer'}
                </Button>
                {current && <Button type="button" variant="ghost" disabled={saving} onClick={() => save('')}>Vider</Button>}
                {!valid && <span className="text-red-300 text-sm">Des nombres séparés par des points, ex. 0.32.</span>}
            </form>
        </Panel>
    )
}

/** The settings of the game, kept by the engine: maintenance mode, oldest Unity client version and the one under test. */
export default function Maintenance() {
    const [settings, setSettings] = useState(null)
    const [error, setError] = useState(null)
    const [loading, setLoading] = useState(false)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            setSettings(await adminFetch('/settings'))
            setError(null)
        } catch (e) {
            setError(e)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="text-gray-400 text-sm">
                    {settings && settings.updatedAt ? `Dernière modification : ${formatDate(settings.updatedAt)}` : ''}
                </span>
                <Button variant="ghost" disabled={loading} onClick={load}>
                    {loading ? <><Spinner className="mr-2" />Chargement…</> : 'Actualiser'}
                </Button>
            </div>
            <ErrorBanner error={error} onRetry={load} />
            {settings && <>
                <MaintenancePanel settings={settings} onSaved={setSettings} />
                <ClientVersionPanel settings={settings} onSaved={setSettings} />
                <TestVersionPanel settings={settings} onSaved={setSettings} />
            </>}
        </div>
    )
}
