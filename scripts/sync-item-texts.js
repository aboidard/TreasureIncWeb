// Writes the English of the texts of the items (data/itemTexts.json) from the strings.csv of the Unity client, where the
// engine's keys live (an item stores keys: "noun.babiole", "adj.terne", "item.desc.common.15").
// Also writes the English and Portuguese names of the characters, by number (data/characterNames.json), shown by /admin.
//   node scripts/sync-item-texts.js [path/to/strings.csv]
// Run it again when the client gets a new noun, adjective, description or character.
const fs = require('fs')
const path = require('path')

const CSV = process.argv[2] || path.join(__dirname, '..', '..', 'Treasure_inc_app', 'Assets', 'Localization', 'strings.csv')
const OUT = path.join(__dirname, '..', 'data', 'itemTexts.json')
const NAMES = path.join(__dirname, '..', 'data', 'characterNames.json')
const KEYS = /^(noun|adj|item)\./
const CHARACTER = /^character\.(\d+)\.name$/

// A field is quoted when it holds a comma or a quote ("" for a quote)
function parse(text) {
    const rows = []
    let row = [], field = '', quoted = false
    for (let i = 0; i < text.length; i++) {
        const c = text[i]
        if (quoted) {
            if (c !== '"') field += c
            else if (text[i + 1] === '"') { field += '"'; i++ }
            else quoted = false
        } else if (c === '"') quoted = true
        else if (c === ',') { row.push(field); field = '' }
        else if (c === '\n' || c === '\r') {
            if (c === '\r' && text[i + 1] === '\n') i++
            row.push(field); field = ''
            rows.push(row); row = []
        } else field += c
    }
    if (field || row.length) rows.push([...row, field])
    return rows
}

const texts = {}
const names = {}
const [header, ...rows] = parse(fs.readFileSync(CSV, 'utf8').replace(/^\uFEFF/, ''))
// the columns are found by their name: the client may add a language
const column = name => {
    const i = header.indexOf(name)
    if (i < 0) throw new Error(`no column ${name} in ${CSV}`)
    return i
}
const KEY = column('key'), EN = column('en'), PT = column('pt')
for (const row of rows) {
    const key = row[KEY], en = row[EN], pt = row[PT]
    if (KEYS.test(key) && en) texts[key] = en
    const character = CHARACTER.exec(key)
    if (character && en) names[character[1]] = { en, pt }
}
fs.writeFileSync(OUT, JSON.stringify(texts, null, 2) + '\n')
console.log(`${Object.keys(texts).length} texts written to ${path.relative(process.cwd(), OUT)}`)
fs.writeFileSync(NAMES, JSON.stringify(names, null, 2) + '\n')
console.log(`${Object.keys(names).length} names written to ${path.relative(process.cwd(), NAMES)}`)
