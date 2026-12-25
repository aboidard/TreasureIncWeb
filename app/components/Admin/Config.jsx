import React, { useState } from 'react'
import { adminFetch, formatDate } from '@/utils/adminApi'
import { Button, ErrorBanner, Panel, Spinner, SuccessBanner, inputClassName } from './ui'

/**
 * Export and import of the configuration the administration edits (characters, portals, events, news with their
 * pictures), to copy it from one environment to another. The maintenance and the oldest client version stay in each environment.
 */

const SECTIONS = [
    { id: 'characters', label: 'Personnages', deletable: false },
    { id: 'portals', label: 'Portails', deletable: true, deleteKey: 'deletePortals' },
    { id: 'events', label: 'Évènements', deletable: true, deleteKey: 'deleteEvents' },
    { id: 'news', label: 'Nouveautés', deletable: true, deleteKey: 'deleteNews' },
]

const STATUS = {
    new: ['bg-green-700', 'nouveau'],
    changed: ['bg-yellow-700', 'modifié'],
    same: ['bg-gray-700', 'identique'],
    missing: ['bg-red-800', 'absent du fichier'],
    unknown: ['bg-gray-600', 'inconnu ici'],
}

function StatusBadge({ status }) {
    const [color, text] = STATUS[status] || ['bg-gray-700', status]
    return <span className={`${color} text-white text-xs rounded-full px-2 py-0.5 whitespace-nowrap`}>{text}</span>
}

function show(value) {
    if (value === null || value === undefined) return '—'
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function download(file) {
    const name = `treasure-inc-config-${file.environment || 'inconnu'}-${(file.exportedAt || '').replace(/[:.]/g, '-')}.json`
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
}

/** What is selected by default: the new and changed items; the deletions only once asked for. */
function defaultSelection(preview) {
    const selection = {}
    for (const s of SECTIONS) {
        // a Maestro that does not know the news yet
        preview[s.id] = preview[s.id] || []
        preview.summary[s.id] = preview.summary[s.id] || { new: 0, changed: 0, same: 0, missing: 0, unknown: 0 }
        selection[s.id] = new Set(preview[s.id].filter(i => i.status === 'new' || i.status === 'changed').map(i => i.key))
        selection[`${s.id}Delete`] = new Set()
    }
    return selection
}

function ExportPanel() {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(null)
    const [done, setDone] = useState(null)

    const run = async () => {
        setBusy(true)
        setError(null)
        setDone(null)
        try {
            const file = await adminFetch('/config/export')
            download(file)
            setDone(`Exporté : ${file.characters.length} personnages, ${file.portals.length} portails, ${file.events.length} évènements, ${(file.news || []).length} nouveautés.`)
        } catch (e) {
            setError(e)
        } finally {
            setBusy(false)
        }
    }

    return (
        <Panel title="Exporter la configuration">
            <ErrorBanner error={error} />
            <SuccessBanner>{done}</SuccessBanner>
            <p className="text-gray-400 text-sm mb-4">
                Télécharge un fichier JSON avec les personnages, les portails, les évènements et les nouveautés (avec leurs
                images) de cet environnement, à importer dans un autre. La maintenance et la version minimale du client n&apos;en font pas partie.
            </p>
            <Button onClick={run} disabled={busy}>{busy ? <Spinner /> : 'Exporter'}</Button>
        </Panel>
    )
}

function ItemRow({ section, item, selection, toggle, deleteMissing }) {
    const [open, setOpen] = useState(false)
    const isMissing = item.status === 'missing'
    const set = selection[isMissing ? `${section.id}Delete` : section.id]
    const selectable = isMissing ? section.deletable && deleteMissing : item.status === 'new' || item.status === 'changed'
    return (
        <>
            <tr className="border-t border-gray-800">
                <td className="py-1 pr-2">
                    <input type="checkbox" className="h-4 w-4" disabled={!selectable}
                        checked={selectable && set.has(item.key)}
                        onChange={() => toggle(isMissing ? `${section.id}Delete` : section.id, item.key)}
                        aria-label={`${isMissing ? 'Supprimer' : 'Importer'} ${item.key}`} />
                </td>
                <td className="py-1 pr-2 font-mono text-gray-300">{item.key}</td>
                <td className="py-1 pr-2 text-gray-200">{item.name || '—'}</td>
                <td className="py-1 pr-2">
                    <StatusBadge status={item.status} />
                    {isMissing && selectable && set.has(item.key) && <span className="text-red-300 text-xs ml-2">sera supprimé</span>}
                </td>
                <td className="py-1 text-right">
                    {item.changes.length > 0 &&
                        <button type="button" className="text-xs text-gray-400 hover:text-white underline" onClick={() => setOpen(!open)}>
                            {open ? 'masquer' : `${item.changes.length} champ${item.changes.length > 1 ? 's' : ''}`}
                        </button>}
                </td>
            </tr>
            {open &&
                <tr>
                    <td />
                    <td colSpan={4} className="pb-2">
                        <table className="w-full text-xs">
                            <thead><tr className="text-gray-500"><th className="text-left pr-2">Champ</th><th className="text-left pr-2">Ici</th><th className="text-left">Fichier</th></tr></thead>
                            <tbody>
                                {item.changes.map(c => (
                                    <tr key={c.field} className="align-top">
                                        <td className="pr-2 font-mono text-gray-400">{c.field}</td>
                                        <td className="pr-2 text-red-300 break-all">{show(c.current)}</td>
                                        <td className="text-green-300 break-all">{show(c.imported)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </td>
                </tr>}
        </>
    )
}

function Section({ section, preview, selection, toggle, deleteMissing }) {
    const items = preview[section.id]
    const counts = preview.summary[section.id]
    return (
        <div className="mb-6">
            <h3 className="font-kenvector text-gray-100 mb-2">
                {section.label}
                <span className="text-xs text-gray-400 ml-3 font-sans">
                    {counts.new} nouveau(x), {counts.changed} modifié(s), {counts.same} identique(s), {counts.missing} absent(s) du fichier
                    {counts.unknown > 0 && `, ${counts.unknown} inconnu(s) ici`}
                </span>
            </h3>
            {section.id === 'characters' && counts.unknown > 0 &&
                <p className="text-xs text-yellow-300 mb-2">L&apos;administration n&apos;ajoute pas de personnage : ceux inconnus ici sont ignorés.</p>}
            {items.length === 0 ? <p className="text-sm text-gray-500">Aucun.</p> :
                <table className="w-full text-sm">
                    <tbody>
                        {items.map(item => <ItemRow key={item.key} section={section} item={item} selection={selection}
                            toggle={toggle} deleteMissing={deleteMissing} />)}
                    </tbody>
                </table>}
        </div>
    )
}

function ImportPanel() {
    const [file, setFile] = useState(null)
    const [fileName, setFileName] = useState('')
    const [preview, setPreview] = useState(null)
    const [selection, setSelection] = useState(null)
    const [deleteMissing, setDeleteMissing] = useState(false)
    const [confirmation, setConfirmation] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState(null)
    const [result, setResult] = useState(null)

    const loadPreview = async content => {
        setBusy(true)
        setError(null)
        try {
            const p = await adminFetch('/config/preview', { method: 'POST', body: content })
            setSelection(defaultSelection(p))
            setPreview(p)
        } catch (e) {
            setPreview(null)
            setError(e)
        } finally {
            setBusy(false)
        }
    }

    const choose = async e => {
        const f = e.target.files && e.target.files[0]
        e.target.value = ''
        if (!f) return
        setResult(null)
        setConfirmation('')
        setDeleteMissing(false)
        setFileName(f.name)
        let content
        try {
            content = JSON.parse(await f.text())
        } catch {
            setFile(null)
            setPreview(null)
            setError(new Error("Ce fichier n'est pas du JSON."))
            return
        }
        setFile(content)
        loadPreview(content)
    }

    const toggle = (key, item) => setSelection(prev => {
        const next = { ...prev, [key]: new Set(prev[key]) }
        next[key].has(item) ? next[key].delete(item) : next[key].add(item)
        return next
    })

    const switchDeletes = checked => {
        setDeleteMissing(checked)
        setSelection(prev => {
            const next = { ...prev }
            for (const s of SECTIONS.filter(s => s.deletable)) {
                next[`${s.id}Delete`] = new Set(checked ? preview[s.id].filter(i => i.status === 'missing').map(i => i.key) : [])
            }
            return next
        })
    }

    const body = () => {
        const b = { config: file, confirmation }
        for (const s of SECTIONS) {
            b[s.id] = [...selection[s.id]]
            if (s.deletable) b[s.deleteKey] = deleteMissing ? [...selection[`${s.id}Delete`]] : []
        }
        return b
    }

    const total = selection
        ? SECTIONS.reduce((n, s) => n + selection[s.id].size + (deleteMissing && s.deletable ? selection[`${s.id}Delete`].size : 0), 0)
        : 0
    const deletions = selection && deleteMissing
        ? SECTIONS.filter(s => s.deletable).reduce((n, s) => n + selection[`${s.id}Delete`].size, 0) : 0

    const apply = async () => {
        setBusy(true)
        setError(null)
        setResult(null)
        try {
            const r = await adminFetch('/config/import', { method: 'POST', body: body() })
            setResult(r)
            setConfirmation('')
            await loadPreview(file)
        } catch (e) {
            setError(e)
        } finally {
            setBusy(false)
        }
    }

    const word = preview ? preview.confirmation : 'IMPORTER'

    return (
        <Panel title="Importer une configuration">
            <ErrorBanner error={error} />
            {result &&
                <div role="status" className={`${result.failed ? 'bg-yellow-900' : 'bg-green-900'} bg-opacity-80 text-gray-100 rounded-md px-4 py-3 mb-4`}>
                    <p>{result.applied} élément(s) appliqué(s){result.failed ? `, ${result.failed} refusé(s) par le moteur :` : '.'}</p>
                    {result.failed > 0 &&
                        <ul className="list-disc ml-6 text-sm mt-1">
                            {result.results.filter(r => !r.ok).map(r => (
                                <li key={`${r.section}-${r.action}-${r.key}`}>
                                    {SECTIONS.find(s => s.id === r.section)?.label} {r.key} ({r.action === 'delete' ? 'suppression' : 'enregistrement'}) : {r.message}
                                </li>
                            ))}
                        </ul>}
                </div>}
            <p className="text-gray-400 text-sm mb-4">
                Choisissez un fichier exporté depuis un autre environnement : rien n&apos;est modifié avant d&apos;avoir
                vu les différences, choisi les éléments à importer et tapé le mot de confirmation.
            </p>
            <label className="inline-flex items-center gap-3 mb-4">
                <span className="px-4 py-2 rounded-md shadow-lg text-sm bg-gray-900 hover:bg-gray-700 text-gray-200 cursor-pointer">Choisir un fichier</span>
                <input type="file" accept="application/json,.json" className="hidden" onChange={choose} disabled={busy} />
                <span className="text-sm text-gray-300">{fileName}</span>
                {busy && <Spinner />}
            </label>

            {preview && selection &&
                <>
                    <div className="bg-gray-900 rounded-md px-4 py-3 mb-4 text-sm text-gray-300">
                        Fichier exporté de <strong className="text-white">{preview.source.environment || 'inconnu'}</strong> le {formatDate(preview.source.exportedAt)}
                        {preview.source.maestroVersion && ` (Maestro ${preview.source.maestroVersion})`},
                        à importer dans <strong className="text-white">{preview.environment}</strong>.
                    </div>
                    <label className="flex items-center gap-3 mb-4 cursor-pointer select-none text-sm text-gray-200">
                        <input type="checkbox" className="h-4 w-4" checked={deleteMissing} onChange={e => switchDeletes(e.target.checked)} />
                        Supprimer aussi les portails, évènements et nouveautés absents du fichier
                    </label>
                    {SECTIONS.map(s => <Section key={s.id} section={s} preview={preview} selection={selection}
                        toggle={toggle} deleteMissing={deleteMissing} />)}

                    <form className="flex flex-wrap items-end gap-3 border-t border-gray-700 pt-4"
                        onSubmit={e => { e.preventDefault(); if (total > 0 && confirmation === word) apply() }}>
                        <label className="flex flex-col text-sm text-gray-300">
                            Tapez {word} pour appliquer {total} changement(s){deletions > 0 ? `, dont ${deletions} suppression(s)` : ''}
                            <input className={`${inputClassName} mt-1`} value={confirmation} autoComplete="off"
                                onChange={e => setConfirmation(e.target.value)} />
                        </label>
                        <Button type="submit" variant="danger" disabled={busy || total === 0 || confirmation !== word}>
                            Appliquer
                        </Button>
                    </form>
                </>}
        </Panel>
    )
}

export default function Config() {
    return (
        <>
            <ExportPanel />
            <ImportPanel />
        </>
    )
}
