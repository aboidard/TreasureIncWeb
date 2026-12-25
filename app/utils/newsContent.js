/**
 * The content of an article of the news: a small subset of Markdown, read the same way by the game (NewsContent.cs of
 * the Unity client). Line by line:
 *   ## text              a heading
 *   - text               a bullet
 *   ![caption](image)    a picture, alone on its line: upload:<id>, an https address or a sprite of the client
 *   (empty line)         ends the paragraph
 *   anything else        a line of the paragraph
 * and **text** is bold inside a line. All the rest is plain text: nothing here ever becomes HTML.
 */

const IMAGE_LINE = /^!\[([^\]]*)\]\(([^()\s][^()]*)\)$/
const UPLOAD = /^upload:([0-9a-f]{32})$/

/** -> [{type: 'heading' | 'bullet' | 'text', text} | {type: 'image', caption, image}] */
export function parseNews(body) {
    const blocks = []
    let paragraph = []
    const flush = () => {
        if (paragraph.length) blocks.push({ type: 'text', text: paragraph.join('\n') })
        paragraph = []
    }
    for (const raw of (body || '').replace(/\r\n?/g, '\n').split('\n')) {
        const line = raw.trim()
        const image = IMAGE_LINE.exec(line)
        if (line === '') {
            flush()
        } else if (image) {
            flush()
            blocks.push({ type: 'image', caption: image[1].trim(), image: image[2].trim() })
        } else if (line.startsWith('## ')) {
            flush()
            blocks.push({ type: 'heading', text: line.slice(3).trim() })
        } else if (line.startsWith('- ')) {
            flush()
            blocks.push({ type: 'bullet', text: line.slice(2).trim() })
        } else {
            paragraph.push(line)
        }
    }
    flush()
    return blocks
}

/** "a **b** c" -> [{text: 'a ', bold: false}, {text: 'b', bold: true}, {text: ' c', bold: false}] */
export function boldParts(text) {
    // the odd parts are those between two **
    return glue(text).split(/\*\*([^\n]+?)\*\*/).map((part, i) => ({ text: part, bold: i % 2 === 1 })).filter(p => p.text !== '')
}

/** The address the administration shows a picture from; null for a sprite of the client, which only the game has. */
export function imageUrl(image) {
    const upload = UPLOAD.exec(image || '')
    if (upload) return `/api/admin/news-images/${upload[1]}`
    return /^https:\/\/\S+$/.test(image || '') ? image : null
}

/** The punctuation of French stays with its word, as in the game: no line begins with ":" or "!". */
export function glue(text) {
    return (text || '').replace(/ (?=(\*\*)?[:;!?%»])/g, '\u00A0').replace(/« /g, '«\u00A0')
}
