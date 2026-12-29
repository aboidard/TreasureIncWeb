import React, { useCallback, useEffect, useRef, useState } from 'react'
import { adminFetch, formatDate } from '@/utils/adminApi'
import { prepareImage, toBase64 } from '@/utils/newsImage'
import NewsPreview, { NewsPicture, categoryOf } from './NewsPreview'
import { Button, ConfirmDialog, ErrorBanner, Panel, Spinner, SuccessBanner, LangRow, TranslatedField, inputClassName } from './ui'

// the limits of the engine (NewsArticle.java)
const CODE = /^[a-z0-9_-]{1,40}$/
const MAX_TITLE = 100
const MAX_SUMMARY = 300
const MAX_IMAGE = 500
const MAX_BODY = 20000

const CATEGORIES = [
    { id: 'update', label: 'Mise à jour' },
    { id: 'event', label: 'Évènement' },
    { id: 'tip', label: 'Conseil' },
]

const EMPTY_ARTICLE = {
    code: '', category: 'update', title: '', titleEn: '', titlePt: '', summary: '', summaryEn: '', summaryPt: '', image: '',
    body: '', bodyEn: '', bodyPt: '',
}

// the caption of a picture just inserted, to replace
const CAPTION = { FR: 'Légende', EN: 'Caption', PT: 'Legenda' }

// a published article, an old one (published once) or a draft (never published)
const stateOf = a => a.published ? ['bg-green-700', 'Publié'] : a.publishedAt ? ['bg-gray-600', 'Archivé'] : ['bg-yellow-700', 'Brouillon']

function StateBadge({ article }) {
    const [color, text] = stateOf(article)
    return <span className={`${color} text-white text-xs rounded-full px-3 py-1 whitespace-nowrap`}>{text}</span>
}

const split = list => ({
    published: list.filter(a => a.published).sort((a, b) => a.sortOrder - b.sortOrder),
    others: list.filter(a => !a.published)
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || a.code.localeCompare(b.code)),
})

/** Sends the picture chosen on the computer, reduced if it has to be: resolves with its reference (upload:<id>). */
async function uploadPicture(file) {
    const blob = await prepareImage(file)
    const saved = await adminFetch('/news-images', { method: 'POST', body: { mime: blob.type, data: await toBase64(blob) } })
    return saved.image
}

function PositionSelect({ label, value, count, disabled, onChange }) {
    return (
        <select aria-label={label} className={inputClassName} value={value} disabled={disabled}
            onChange={e => onChange(Number(e.target.value))}>
            {Array.from({ length: count }, (_, i) => i + 1).map(n => <option key={n} value={n}>Position {n}</option>)}
        </select>
    )
}

function Summary({ article }) {
    return (
        <div className="flex gap-3 items-center min-w-0 flex-1">
            <div className="w-24 h-20 flex-shrink-0 rounded-md bg-gray-900 overflow-hidden flex items-center justify-center text-xs text-gray-500">
                {article.image
                    ? <NewsPicture image={article.image} className="w-full h-full overflow-hidden" imgClassName="object-contain w-full h-full" />
                    : 'Sans image'}
            </div>
            <div className="min-w-0">
                <div className="font-kenvector break-words">{article.title}</div>
                <div className="text-xs text-gray-400">{categoryOf(article.category).fr} · {article.code}</div>
                {article.publishedAt &&
                    <div className="text-xs text-gray-500">{article.published ? 'Publié le' : 'Dernière publication le'} {formatDate(article.publishedAt)}</div>}
            </div>
        </div>
    )
}

/** The published articles, in the order of the game, then the drafts and the old ones. */
function NewsList({ articles, busy, onEdit, onCreate, onPublish, onUnpublish, onDelete }) {
    const { published, others } = split(articles)
    const [positions, setPositions] = useState({})
    return (
        <>
            <Panel title="Publiés dans le jeu" actions={<Button onClick={onCreate}>Nouvel article</Button>}>
                {published.length === 0
                    ? <p className="text-gray-400">Aucun article publié : la fenêtre des nouveautés ne s&apos;ouvre pas dans le jeu.</p>
                    : <ol className="flex flex-col gap-3">
                        {published.map((a, i) => (
                            <li key={a.code} className="flex flex-wrap items-center gap-3 bg-gray-800 bg-opacity-60 rounded-md p-3">
                                <span className="font-kenvector text-lg w-6 text-center">{i + 1}</span>
                                <Summary article={a} />
                                <div className="flex flex-wrap gap-2 items-center">
                                    <Button variant="ghost" aria-label={`Monter « ${a.title} »`} disabled={!!busy || i === 0}
                                        onClick={() => onPublish(a, i)}>▲</Button>
                                    <Button variant="ghost" aria-label={`Descendre « ${a.title} »`} disabled={!!busy || i === published.length - 1}
                                        onClick={() => onPublish(a, i + 2)}>▼</Button>
                                    <PositionSelect label={`Position de « ${a.title} »`} value={i + 1} count={published.length}
                                        disabled={!!busy} onChange={n => onPublish(a, n)} />
                                    <Button variant="ghost" disabled={!!busy} onClick={() => onUnpublish(a)}>Dépublier</Button>
                                    <Button disabled={!!busy} onClick={() => onEdit(a)}>Modifier</Button>
                                    {busy === a.code && <Spinner />}
                                </div>
                            </li>
                        ))}
                    </ol>}
            </Panel>
            <Panel title="Brouillons et archives">
                {others.length === 0
                    ? <p className="text-gray-400">Rien ici. Un article dépublié est gardé dans cette liste.</p>
                    : <ul className="flex flex-col gap-3">
                        {others.map(a => {
                            const position = Math.min(positions[a.code] || 1, published.length + 1)
                            return (
                                <li key={a.code} className="flex flex-wrap items-center gap-3 bg-gray-800 bg-opacity-60 rounded-md p-3">
                                    <StateBadge article={a} />
                                    <Summary article={a} />
                                    <div className="flex flex-wrap gap-2 items-center">
                                        <PositionSelect label={`Position de publication de « ${a.title} »`} value={position}
                                            count={published.length + 1} disabled={!!busy}
                                            onChange={n => setPositions(p => ({ ...p, [a.code]: n }))} />
                                        <Button disabled={!!busy || !a.body} title={a.body ? undefined : "L'article n'a pas de contenu."}
                                            onClick={() => onPublish(a, position)}>{a.publishedAt ? 'Republier' : 'Publier'}</Button>
                                        <Button variant="ghost" disabled={!!busy} onClick={() => onEdit(a)}>Modifier</Button>
                                        <Button variant="danger" disabled={!!busy} onClick={() => onDelete(a)}>Supprimer</Button>
                                        {busy === a.code && <Spinner />}
                                    </div>
                                </li>
                            )
                        })}
                    </ul>}
            </Panel>
        </>
    )
}

/** A button that asks for a picture and sends it. */
function PictureButton({ children, uploading, onFile }) {
    const input = useRef(null)
    return (
        <>
            <input ref={input} type="file" accept="image/*" className="hidden" onChange={e => {
                const file = e.target.files && e.target.files[0]
                // the same file can be chosen again
                e.target.value = ''
                if (file) onFile(file)
            }} />
            <Button variant="ghost" disabled={uploading} onClick={() => input.current.click()}>
                {uploading ? <><Spinner className="mr-2" />Envoi…</> : children}
            </Button>
        </>
    )
}

/** The content in one language, with the buttons that write its marks. */
function BodyField({ lang, value, placeholder, onChange, onError }) {
    const area = useRef(null)
    const [uploading, setUploading] = useState(false)
    // the text the pictures are inserted in: it may have changed while they were being sent
    const latest = useRef(value)
    latest.current = value

    const write = (text, start, end) => {
        onChange(text)
        requestAnimationFrame(() => {
            if (!area.current) return
            area.current.focus()
            area.current.setSelectionRange(start, end)
        })
    }

    /** Puts a mark at the start of each selected line. */
    const prefix = mark => {
        const { selectionStart, selectionEnd } = area.current
        const from = value.lastIndexOf('\n', selectionStart - 1) + 1
        const next = value.indexOf('\n', selectionEnd)
        const to = next < 0 ? value.length : next
        const lines = value.slice(from, to).split('\n').map(l => mark + l.replace(/^(## |- )/, '')).join('\n')
        write(value.slice(0, from) + lines + value.slice(to), from + lines.length, from + lines.length)
    }

    const bold = () => {
        const { selectionStart: a, selectionEnd: b } = area.current
        const text = value.slice(a, b) || 'texte en gras'
        write(`${value.slice(0, a)}**${text}**${value.slice(b)}`, a + 2, a + 2 + text.length)
    }

    /** Writes the picture on a line of its own, after the line of the cursor. */
    const insertPicture = image => {
        const text = latest.current
        const at = area.current ? area.current.selectionEnd : text.length
        const next = text.indexOf('\n', at)
        const end = next < 0 ? text.length : next
        const before = text.slice(0, end).replace(/\n+$/, '')
        const after = text.slice(end).replace(/^\n+/, '')
        const caption = CAPTION[lang]
        const start = before.length + (before ? 2 : 0) + 2
        write(`${before}${before ? '\n\n' : ''}![${caption}](${image})\n\n${after}`, start, start + caption.length)
    }

    const send = async file => {
        setUploading(true)
        onError(null)
        try {
            insertPicture(await uploadPicture(file))
        } catch (e) {
            onError(e)
        } finally {
            setUploading(false)
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label={`Mise en forme ${lang}`}>
                <span className="w-8 text-center text-xs font-semibold text-gray-300">{lang}</span>
                <Button variant="ghost" onClick={() => prefix('## ')}>Titre</Button>
                <Button variant="ghost" onClick={bold}><strong>Gras</strong></Button>
                <Button variant="ghost" onClick={() => prefix('- ')}>Liste</Button>
                <PictureButton uploading={uploading} onFile={send}>Insérer une image…</PictureButton>
            </div>
            <textarea ref={area} aria-label={`Contenu ${lang}`} className={`${inputClassName} font-mono`} rows={16} maxLength={MAX_BODY}
                value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
            <span className="text-xs text-gray-500 self-end">{value.length} / {MAX_BODY}</span>
        </div>
    )
}

/** Creates an article (initial without code) or edits one. Saving never publishes. */
function NewsEditor({ initial, existingCodes, onSaved, onBack, onDelete, onDirty }) {
    const creating = !initial.code
    const [article, setArticle] = useState(() => {
        const a = {}
        for (const key of Object.keys(EMPTY_ARTICLE)) a[key] = initial[key] || EMPTY_ARTICLE[key]
        return a
    })
    const [saving, setSaving] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [error, setError] = useState(null)
    const [lang, setLang] = useState('fr')
    const set = key => value => {
        onDirty(true)
        setArticle(a => ({ ...a, [key]: value }))
    }
    const {
        code, category, title, titleEn, titlePt, summary, summaryEn, summaryPt, image, body, bodyEn, bodyPt,
    } = article

    const problem = !CODE.test(code) ? 'Le code fait 1 à 40 caractères : minuscules, chiffres, - ou _.'
        : creating && existingCodes.includes(code) ? 'Un article porte déjà ce code.'
        : !title.trim() ? 'Le titre français est obligatoire.'
        : initial.published && !body.trim() ? 'Un article publié garde un contenu : dépubliez-le pour le vider.'
        : null

    const save = async () => {
        setSaving(true)
        setError(null)
        try {
            const text = value => value.trim() || null
            const saved = await adminFetch(`/news/${encodeURIComponent(code)}`, {
                method: 'PUT',
                body: {
                    category, title: title.trim(), titleEn: text(titleEn), titlePt: text(titlePt), summary: text(summary),
                    summaryEn: text(summaryEn), summaryPt: text(summaryPt), image: text(image), body: text(body),
                    bodyEn: text(bodyEn), bodyPt: text(bodyPt),
                },
            })
            onDirty(false)
            onSaved(saved, saved.published ? 'Article enregistré : les joueurs verront cette version.'
                : "Article enregistré, pas publié : la liste permet de le publier.")
        } catch (e) {
            setError(e)
        } finally {
            setSaving(false)
        }
    }

    const sendCover = async file => {
        setUploading(true)
        setError(null)
        try {
            set('image')(await uploadPicture(file))
        } catch (e) {
            setError(e)
        } finally {
            setUploading(false)
        }
    }

    return (
        <Panel title={creating ? 'Nouvel article' : `Article « ${initial.title} »`}
            actions={<>
                {!creating && <StateBadge article={initial} />}
                <Button variant="ghost" onClick={onBack}>Retour à la liste</Button>
            </>}>
            <ErrorBanner error={error} />
            <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                <form className="flex flex-col gap-5 min-w-0 flex-1" onSubmit={e => { e.preventDefault(); save() }}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="flex flex-col gap-1">
                            <span className="text-sm text-gray-300">Code (identifiant)</span>
                            <input className={inputClassName} value={code} disabled={!creating} maxLength={40} placeholder="version-1-9"
                                onChange={e => set('code')(e.target.value.toLowerCase())} />
                            <span className="text-xs text-gray-500">{creating ? 'Minuscules, chiffres, - ou _ ; ne change plus ensuite.' : 'Ne change pas.'}</span>
                        </label>
                        <label className="flex flex-col gap-1">
                            <span className="text-sm text-gray-300">Catégorie</span>
                            <select className={inputClassName} value={category} onChange={e => set('category')(e.target.value)}>
                                {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                            </select>
                        </label>
                    </div>

                    <TranslatedField label="Titre" hint="Anglais et portugais facultatifs. Vides : les joueurs en anglais lisent le français ; les joueurs en portugais lisent l'anglais, ou à défaut le français.">
                        <LangRow lang="FR">
                            <input className={inputClassName} value={title} maxLength={MAX_TITLE} placeholder="Quoi de neuf ?"
                                onChange={e => set('title')(e.target.value)} />
                        </LangRow>
                        <LangRow lang="EN">
                            <input className={inputClassName} value={titleEn} maxLength={MAX_TITLE} placeholder={title.trim() || "What's new?"}
                                onChange={e => set('titleEn')(e.target.value)} />
                        </LangRow>
                        <LangRow lang="PT">
                            <input className={inputClassName} value={titlePt} maxLength={MAX_TITLE}
                                placeholder={titleEn.trim() || title.trim() || 'O que há de novo?'}
                                onChange={e => set('titlePt')(e.target.value)} />
                        </LangRow>
                    </TranslatedField>

                    <TranslatedField label="Résumé" hint="Affiché dans la liste, au-dessus de « En savoir plus ».">
                        <LangRow lang="FR" note={`${summary.length} / ${MAX_SUMMARY}`}>
                            <textarea className={inputClassName} rows={2} maxLength={MAX_SUMMARY} value={summary}
                                onChange={e => set('summary')(e.target.value)} />
                        </LangRow>
                        <LangRow lang="EN" note={`${summaryEn.length} / ${MAX_SUMMARY}`}>
                            <textarea className={inputClassName} rows={2} maxLength={MAX_SUMMARY} value={summaryEn} placeholder={summary.trim()}
                                onChange={e => set('summaryEn')(e.target.value)} />
                        </LangRow>
                        <LangRow lang="PT" note={`${summaryPt.length} / ${MAX_SUMMARY}`}>
                            <textarea className={inputClassName} rows={2} maxLength={MAX_SUMMARY} value={summaryPt}
                                placeholder={summaryEn.trim() || summary.trim()}
                                onChange={e => set('summaryPt')(e.target.value)} />
                        </LangRow>
                    </TranslatedField>

                    <div className="flex flex-col gap-2">
                        <label className="flex flex-col gap-1">
                            <span className="text-sm text-gray-300">Image de couverture</span>
                            <input className={inputClassName} value={image} maxLength={MAX_IMAGE} placeholder="Envoyez un fichier, ou https://…"
                                onChange={e => set('image')(e.target.value)} />
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                            <PictureButton uploading={uploading} onFile={sendCover}>Envoyer une image…</PictureButton>
                            {image && <Button variant="ghost" onClick={() => set('image')('')}>Retirer</Button>}
                            <span className="text-xs text-gray-500">
                                Réduite à 1024 px de large et 600 Ko. Aussi : une adresse https ou le nom d&apos;un sprite du jeu.
                            </span>
                        </div>
                    </div>

                    <div role="group" aria-label="Contenu" className="flex flex-col gap-3">
                        <span className="text-sm text-gray-300">Contenu</span>
                        <BodyField lang="FR" value={body} onChange={set('body')} onError={setError}
                            placeholder={'## Un intertitre\n\nUn paragraphe avec du **gras**.\n\n- une puce'} />
                        <BodyField lang="EN" value={bodyEn} onChange={set('bodyEn')} onError={setError}
                            placeholder="Vide : les joueurs en anglais lisent le texte français." />
                        <BodyField lang="PT" value={bodyPt} onChange={set('bodyPt')} onError={setError}
                            placeholder="Vide : les joueurs en portugais lisent le texte anglais, ou à défaut le français." />
                        <span className="text-xs text-gray-500">
                            « ## » ouvre un intertitre, « - » une puce, **deux étoiles** entourent le gras, une ligne vide change de
                            paragraphe. Une image tient seule sur sa ligne : ![légende](image).
                        </span>
                    </div>

                    {problem && <p className="text-red-300 text-sm">{problem}</p>}
                    <div className="flex flex-wrap gap-3 justify-between">
                        <Button type="submit" disabled={saving || uploading || !!problem}>
                            {saving ? <><Spinner className="mr-2" />Enregistrement…</> : creating ? "Créer l'article" : 'Enregistrer'}
                        </Button>
                        {!creating && <Button variant="danger" onClick={onDelete}>Supprimer</Button>}
                    </div>
                </form>
                <aside aria-label="Aperçu" className="w-full lg:w-96 flex-shrink-0 lg:sticky lg:top-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-gray-300">Aperçu dans le jeu</span>
                        <span className="flex gap-2">
                            {['fr', 'en', 'pt'].map(l =>
                                <Button key={l} variant={lang === l ? 'primary' : 'ghost'} aria-pressed={lang === l}
                                    onClick={() => setLang(l)}>{l.toUpperCase()}</Button>)}
                        </span>
                    </div>
                    <NewsPreview article={article} lang={lang} />
                </aside>
            </div>
        </Panel>
    )
}

/** The news of the game (Maestro /admin/news): list in the order of the game, publication, creation, edition. */
export default function News() {
    const [articles, setArticles] = useState(null)
    const [editing, setEditing] = useState(null)
    const [dirty, setDirty] = useState(false)
    const [leaving, setLeaving] = useState(false)
    const [deleting, setDeleting] = useState(null)
    const [error, setError] = useState(null)
    const [message, setMessage] = useState(null)
    const [loading, setLoading] = useState(false)
    const [busy, setBusy] = useState(null)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            setArticles((await adminFetch('/news')).news || [])
            setError(null)
        } catch (e) {
            setError(e)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    /** Runs an action on an article; it answers the text to show. */
    const act = async (article, action) => {
        setBusy(article.code)
        setError(null)
        setMessage(null)
        try {
            setMessage(await action())
        } catch (e) {
            setError(e)
        } finally {
            setBusy(null)
        }
    }

    const publish = (a, position) => act(a, async () => {
        const result = await adminFetch(`/news/${encodeURIComponent(a.code)}/publish`, { method: 'POST', body: { position } })
        setArticles(result.news || [])
        return a.published ? `« ${a.title} » est en position ${position}.` : `« ${a.title} » est publié en position ${position}.`
    })

    const unpublish = a => act(a, async () => {
        const result = await adminFetch(`/news/${encodeURIComponent(a.code)}/unpublish`, { method: 'POST' })
        setArticles(result.news || [])
        return `« ${a.title} » n'est plus dans le jeu. Il reste dans les archives.`
    })

    const remove = a => {
        setDeleting(null)
        return act(a, async () => {
            await adminFetch(`/news/${encodeURIComponent(a.code)}`, { method: 'DELETE' })
            setEditing(null)
            setDirty(false)
            await load()
            return `« ${a.title} » est supprimé.`
        })
    }

    const back = () => {
        setLeaving(false)
        setDirty(false)
        setEditing(null)
        setMessage(null)
    }

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="text-gray-400 text-sm">
                    Les articles publiés s&apos;affichent dans le jeu après la connexion ; un changement y arrive en 30 s au plus.
                </span>
                {!editing &&
                    <Button variant="ghost" disabled={loading} onClick={load}>
                        {loading ? <><Spinner className="mr-2" />Chargement…</> : 'Actualiser'}
                    </Button>}
            </div>
            <ErrorBanner error={error} onRetry={editing ? undefined : load} />
            <SuccessBanner>{message}</SuccessBanner>
            {editing
                ? <NewsEditor key={editing.code || 'new'} initial={editing} existingCodes={(articles || []).map(a => a.code)}
                    onDirty={setDirty}
                    onBack={() => dirty ? setLeaving(true) : back()}
                    onDelete={() => setDeleting(editing)}
                    onSaved={(saved, text) => {
                        setArticles(list => [...(list || []).filter(a => a.code !== saved.code), saved])
                        setEditing(saved)
                        setMessage(text)
                    }} />
                : articles && <NewsList articles={articles} busy={busy} onPublish={publish} onUnpublish={unpublish}
                    onDelete={setDeleting}
                    onEdit={a => { setMessage(null); setDirty(false); setEditing(a) }}
                    onCreate={() => { setMessage(null); setDirty(false); setEditing({ ...EMPTY_ARTICLE }) }} />}
            <ConfirmDialog open={!!deleting} danger title="Supprimer l'article ?" confirmLabel="Supprimer"
                onConfirm={() => remove(deleting)} onCancel={() => setDeleting(null)}>
                « {deleting?.title} » sera effacé pour de bon, dans toutes les langues. Pour le retirer du jeu sans le perdre,
                dépubliez-le plutôt.
            </ConfirmDialog>
            <ConfirmDialog open={leaving} danger title="Quitter sans enregistrer ?" confirmLabel="Quitter"
                onConfirm={back} onCancel={() => setLeaving(false)}>
                Les changements de cet article ne sont pas enregistrés.
            </ConfirmDialog>
        </div>
    )
}
