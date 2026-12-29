import React, { useEffect, useState } from 'react'
import { boldParts, glue, imageUrl, parseNews } from '@/utils/newsContent'

/**
 * An article as the game shows it (NewsWindow.cs of the Unity client): its card in the list, then the article itself.
 * Built with React elements only, whatever the text holds.
 */

const CATEGORY = {
    update: { fr: 'Mise à jour', en: 'Update', pt: 'Atualização', color: 'bg-green-700' },
    event: { fr: 'Évènement', en: 'Event', pt: 'Evento', color: 'bg-red-700' },
    tip: { fr: 'Conseil', en: 'Tip', pt: 'Dica', color: 'bg-purple-700' },
}

// the texts of the window (strings.csv of the client), then the one of the administration for an article without content
const TEXTS = {
    fr: { title: 'Nouveautés', more: 'En savoir plus', back: 'Retour', close: 'Fermer', empty: 'Pas encore de contenu.' },
    en: { title: 'News', more: 'Learn more', back: 'Back', close: 'Close', empty: 'No content yet.' },
    pt: { title: 'Novidades', more: 'Saiba mais', back: 'Voltar', close: 'Fechar', empty: 'Ainda sem conteúdo.' },
}

// the languages a text is looked for in, as in the game (L.Admin of the client)
const FALLBACKS = { fr: [''], en: ['En', ''], pt: ['Pt', 'En', ''] }

/** The text of the article ('title', 'summary' or 'body') a player in this language reads. */
function textOf(article, field, lang) {
    const suffix = FALLBACKS[lang].find(s => article[field + s] && article[field + s].trim())
    return (suffix !== undefined && article[field + suffix]) || ''
}

export function categoryOf(id) {
    return CATEGORY[id] || CATEGORY.update
}

export function NewsPicture({ image, className = '', imgClassName = '' }) {
    const [broken, setBroken] = useState(false)
    useEffect(() => { setBroken(false) }, [image])
    if (!image) return null
    const url = imageUrl(image)
    if (url && !broken) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={url} alt="" className={imgClassName} onError={() => setBroken(true)} />
    }
    return (
        <span className={`flex items-center justify-center p-2 text-center text-xs break-all bg-gray-800 text-gray-300 ${className}`}>
            {broken ? 'Image introuvable' : `Sprite du jeu « ${image} »`}
        </span>
    )
}

function Line({ text }) {
    return boldParts(text).map((part, i) =>
        part.bold ? <strong key={i} className="text-blue-900">{part.text}</strong> : <React.Fragment key={i}>{part.text}</React.Fragment>)
}

function Block({ block }) {
    switch (block.type) {
        case 'heading':
            return <h4 className="text-2xl leading-tight text-blue-900 mt-2"><Line text={block.text} /></h4>
        case 'bullet':
            return <p className="flex gap-2"><span aria-hidden="true">•</span><span className="min-w-0 break-words"><Line text={block.text} /></span></p>
        case 'image':
            return (
                <figure className="flex flex-col items-center gap-1">
                    <NewsPicture image={block.image} className="w-full h-24 rounded" imgClassName="max-w-full max-h-72" />
                    {block.caption && <figcaption className="text-base text-gray-600 text-center">{block.caption}</figcaption>}
                </figure>
            )
        default:
            return <p className="whitespace-pre-line break-words"><Line text={block.text} /></p>
    }
}

function Badge({ category, lang }) {
    const c = categoryOf(category)
    return <span className={`${c.color} text-white text-base leading-none rounded px-2 py-1`}>{c[lang]}</span>
}

export default function NewsPreview({ article, lang }) {
    const texts = TEXTS[lang]
    const title = glue(textOf(article, 'title', lang))
    const summary = glue(textOf(article, 'summary', lang))
    const blocks = parseNews(textOf(article, 'body', lang))
    const button = 'inline-block bg-white border-2 border-blue-400 text-gray-700 rounded px-4 py-1 text-lg leading-none'
    return (
        <div className="gameFont text-xl leading-snug text-gray-800 p-3 rounded-lg" style={{ backgroundColor: '#1fa6e0' }}>
            <p className="text-white text-2xl text-center mb-2">{texts.title}</p>
            <div className="border-2 border-sky-700 rounded-lg p-2 mb-4 flex gap-3">
                {article.image && (
                    <div className="w-1/3 flex-shrink-0 flex items-center p-1" style={{ backgroundColor: '#157ba8' }}>
                        <NewsPicture image={article.image} className="w-full h-28" imgClassName="w-full max-h-44 object-contain" />
                    </div>
                )}
                <div className="min-w-0 flex-1 flex flex-col gap-1 items-start">
                    <Badge category={article.category} lang={lang} />
                    <p className="text-2xl leading-tight text-black break-words w-full">{title || '…'}</p>
                    {summary && <p className="text-lg leading-tight break-words w-full whitespace-pre-line">{summary}</p>}
                    <span className={`${button} self-end mt-auto`}>{texts.more}</span>
                </div>
            </div>
            <div className="rounded-lg p-3 flex flex-col gap-3 overflow-y-auto" style={{ maxHeight: '44rem', backgroundColor: '#dff2fc' }}>
                <p className="text-3xl leading-tight text-black break-words">{title || '…'}</p>
                {blocks.length ? blocks.map((b, i) => <Block key={i} block={b} />)
                    : <p className="text-gray-500">{texts.empty}</p>}
            </div>
            <div className="flex justify-between mt-3">
                <span className={button}>{texts.back}</span>
                <span className={button}>{texts.close}</span>
            </div>
        </div>
    )
}
