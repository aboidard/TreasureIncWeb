// Writes the English of the texts of the items (data/itemTexts.json) from the strings.csv of the Unity client, where the
// engine's keys live (an item stores keys: "noun.babiole", "adj.terne", "item.desc.common.15").
//   node scripts/sync-item-texts.js [path/to/strings.csv]
// Run it again when the client gets a new noun, adjective or description.
const fs = require('fs')
const path = require('path')

const CSV = process.argv[2] || path.join(__dirname, '..', '..', 'Treasure_inc_app_i18n', 'Assets', 'Localization', 'strings.csv')
const OUT = path.join(__dirname, '..', 'data', 'itemTexts.json')
const KEYS = /^(noun|adj|item)\./

// key,en,fr: a field is quoted when it holds a comma or a quote ("" for a quote)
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
for (const [key, en] of parse(fs.readFileSync(CSV, 'utf8')).slice(1)) {
    if (KEYS.test(key) && en) texts[key] = en
}
fs.writeFileSync(OUT, JSON.stringify(texts, null, 2) + '\n')
console.log(`${Object.keys(texts).length} texts written to ${path.relative(process.cwd(), OUT)}`)
