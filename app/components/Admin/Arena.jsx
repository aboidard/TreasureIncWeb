import React, { useCallback, useEffect, useRef, useState } from 'react'
import { adminFetch, formatDate, formatValue } from '@/utils/adminApi'
import { SKILL_NAMES } from './Characters'
import { Button, ErrorBanner, Panel, Spinner, inputClassName } from './ui'

// told apart by a color-blind reader too, and always with their number beside
const PLAYERS_COLOR = '#3987e5'
const MARIUS_COLOR = '#d95926'

// below, a rate says too little to be judged
const MIN_FIGHTS = 30
const MIN_TEAMS = 5
// a gap smaller than this one, in points, is not worth a change of the settings
const MIN_GAP = 5

const LEVELS = { easy: 'Facile', balanced: 'Équilibré', hard: 'Difficile' }
const RARITIES = { common: 'commun', uncommon: 'peu commun', rare: 'rare', epic: 'épique', legendary: 'légendaire' }
const STATES = {
    OPEN: { label: 'En cours', color: 'bg-gray-600' },
    CLOSING: { label: 'Clôture imminente', color: 'bg-gray-600' },
    CLOSED: { label: '✓ Clôturée', color: 'bg-green-700' },
    LATE: { label: '⚠ Clôture en retard', color: 'bg-red-700' },
}

// a day without time is read as UTC: it must be written as UTC too
const dayText = (day, options) => new Date(day).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...options })
const shortDay = day => dayText(day, { day: 'numeric', month: 'short' })
const weekText = week => `Semaine du ${dayText(week, { day: 'numeric', month: 'long', year: 'numeric' })}`
const share = (part, total) => (total > 0 ? 100 * part / total : null)
const percent = value => (value === null ? '—' : `${Math.round(value)} %`)
const signed = value => `${value > 0 ? '+' : ''}${formatValue(value)}`
const sum = (list, key) => list.reduce((total, item) => total + item[key], 0)
/** The margin of error of a rate over so many fights, in points (95 %). */
const margin = (rate, fights) => 196 * Math.sqrt((rate / 100) * (1 - rate / 100) / fights)

function Tile({ label, value, hint }) {
    return (
        <div className="bg-gray-900 rounded-md px-4 py-3">
            <div className="text-gray-400 text-sm">{label}</div>
            <div className="font-kenvector text-2xl text-white my-1">{value}</div>
            {hint && <div className="text-gray-400 text-xs">{hint}</div>}
        </div>
    )
}

function Table({ head, children }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
                <thead className="text-gray-400 border-b border-gray-600">
                    <tr>{head.map((label, i) => <th key={i} className="py-2 pr-4 font-normal">{label}</th>)}</tr>
                </thead>
                <tbody>{children}</tbody>
            </table>
        </div>
    )
}

const Row = ({ children, className = '' }) => <tr className={`border-b border-gray-700 ${className}`}>{children}</tr>
const Cell = ({ children, className = '' }) => <td className={`py-2 pr-4 whitespace-nowrap ${className}`}>{children}</td>

/** Its number is always written beside. */
function Bar({ value, max, color = PLAYERS_COLOR, className = 'w-32' }) {
    return (
        <span className={`inline-block align-middle h-2 bg-gray-700 rounded ${className}`} aria-hidden="true">
            <span className="block h-2 rounded" style={{ width: `${max > 0 ? 100 * value / max : 0}%`, backgroundColor: color }} />
        </span>
    )
}

const Alert = ({ children }) => (
    <p role="alert" className="bg-red-900 bg-opacity-80 text-red-100 rounded-md px-4 py-3 mb-4 text-sm">⚠ {children}</p>
)

const Note = ({ children }) => <p className="text-gray-400 text-xs mt-3">{children}</p>

// ---- the closing on Monday

function alerts(week) {
    const name = `Semaine du ${shortDay(week.week)}`
    const found = []
    if (week.state === 'LATE') {
        found.push(`${name} : terminée mais pas clôturée. Les récompenses ne sont pas parties ; vérifiez que le moteur tourne et cherchez arena_close_failed dans ses journaux.`)
    }
    if (week.duplicates > 0) {
        found.push(`${name} : ${week.duplicates} cadeau(x) envoyé(s) en double.`)
    }
    if (week.state === 'CLOSED' && week.ranked > 0 && !week.gifts.some(g => g.prize)) {
        found.push(`${name} : ${week.ranked} joueur(s) classé(s), mais aucune récompense de classement envoyée.`)
    }
    return found
}

function GiftList({ gifts }) {
    if (gifts.length === 0) return '—'
    const byRarity = [...gifts].sort((a, b) => Object.keys(RARITIES).indexOf(b.rarity) - Object.keys(RARITIES).indexOf(a.rarity))
    return byRarity.map(g => (
        <div key={`${g.prize}${g.rarity}${g.gems}`}>
            {formatValue(g.items)} × {RARITIES[g.rarity] || g.rarity}
            {g.gems > 0 && <span className="text-gray-400"> · {formatValue(g.gems)} gemmes</span>}
        </div>
    ))
}

function Closings({ weeks }) {
    return (
        <Panel title="Clôture du lundi">
            {weeks.flatMap(alerts).map(text => <Alert key={text}>{text}</Alert>)}
            <Table head={['Semaine du', 'État', 'Joueurs', 'Classés', 'Coffres ouverts', 'Récompenses du classement',
                'Coffres non ouverts envoyés', 'Cadeaux récupérés']}>
                {weeks.map(w => {
                    const state = STATES[w.state] || { label: w.state, color: 'bg-gray-600' }
                    const sent = sum(w.gifts, 'sent')
                    const claimed = sum(w.gifts, 'claimed')
                    return (
                        <Row key={w.week} className="align-top">
                            <Cell>{shortDay(w.week)}</Cell>
                            <Cell>
                                <span className={`${state.color} text-white text-xs rounded-full px-3 py-1`}>{state.label}</span>
                                {w.closedAt && <div className="text-gray-400 text-xs mt-1">{formatDate(w.closedAt)}</div>}
                            </Cell>
                            <Cell>{formatValue(w.players)}</Cell>
                            <Cell>{formatValue(w.ranked)}</Cell>
                            <Cell>{formatValue(w.chestsOpened)}</Cell>
                            <Cell><GiftList gifts={w.gifts.filter(g => g.prize)} /></Cell>
                            <Cell><GiftList gifts={w.gifts.filter(g => !g.prize)} /></Cell>
                            <Cell>{sent > 0 ? `${formatValue(claimed)} sur ${formatValue(sent)} (${percent(share(claimed, sent))})` : '—'}</Cell>
                        </Row>
                    )
                })}
            </Table>
            <Note>
                Si aucun cadeau n&apos;est récupéré plusieurs jours après une clôture, vérifiez la boîte à cadeaux dans le jeu.
            </Note>
        </Panel>
    )
}

// ---- who plays

function Participation({ report, week, current }) {
    const { teams, days, rules } = report
    const max = Math.max(...days.map(d => d.attacks), 0)
    const playerDays = sum(days, 'players')
    const fullDays = sum(days, 'full')
    return (
        <Panel title="Participation">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                <Tile label="Équipes inscrites à ce jour" value={formatValue(teams.total)}
                    hint={`dont ${formatValue(teams.chosenThisWeek)} choisie(s) cette semaine, les autres sont reconduites`} />
                <Tile label="Joueurs ayant attaqué" value={formatValue(week.players)}
                    hint={current && teams.total > 0 ? `${percent(share(week.players, teams.total))} des équipes inscrites` : 'dans la semaine'} />
                <Tile label="Joueurs classés" value={formatValue(week.ranked)}
                    hint={`au moins ${rules.minAttacks} attaques dans la semaine`} />
                <Tile label={`Journées à ${rules.attacksPerDay} attaques`} value={percent(share(fullDays, playerDays))}
                    hint="des journées jouées, toutes attaques utilisées" />
            </div>
            {days.length > 0 &&
                <Table head={['Jour', 'Attaques', 'Joueurs', `Ont utilisé leurs ${rules.attacksPerDay} attaques`]}>
                    {days.map(d => (
                        <Row key={d.day}>
                            <Cell>{dayText(d.day, { weekday: 'long', day: 'numeric', month: 'short' })}</Cell>
                            <Cell><Bar value={d.attacks} max={max} /> <span className="ml-2">{formatValue(d.attacks)}</span></Cell>
                            <Cell>{formatValue(d.players)}</Cell>
                            <Cell>{formatValue(d.full)} ({percent(share(d.full, d.players))})</Cell>
                        </Row>
                    ))}
                </Table>}
        </Panel>
    )
}

// ---- the opponents and the balance

/** Whether a level is won as often as aimed at, as far as so many fights can tell. */
function verdict({ fights, wins }, target) {
    if (fights < MIN_FIGHTS) return { text: 'trop peu de combats', className: 'text-gray-400' }
    const rate = share(wins, fights)
    const gap = rate - target
    if (Math.abs(gap) <= MIN_GAP + margin(rate, fights)) return { text: '✓ conforme', className: 'text-green-400' }
    return { text: gap > 0 ? '⚠ trop facile' : '⚠ trop difficile', className: 'text-yellow-300' }
}

function WinRate({ fights, wins }) {
    if (fights === 0) return '—'
    const rate = share(wins, fights)
    return <>{percent(rate)} <span className="text-gray-400">± {Math.ceil(margin(rate, fights))} · {formatValue(fights)} combats</span></>
}

function Legend({ color, children }) {
    return (
        <span className="inline-flex items-center gap-2 mr-4">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: color }} />{children}
        </span>
    )
}

function OpponentsPanel({ report }) {
    const { opponents, rules, fights } = report
    const marius = sum(opponents.filter(o => o.marius), 'fights')
    const levels = Object.keys(LEVELS).map(level => {
        const [players, sent] = [false, true].map(m => opponents.find(o => o.level === level && o.marius === m)
            || { fights: 0, wins: 0 })
        return { level, players, marius: sent, all: { fights: players.fights + sent.fights, wins: players.wins + sent.wins } }
    })
    return (
        <Panel title="Adversaires et équilibre">
            <p className="mb-3 text-sm text-gray-200">
                <span className="font-kenvector text-2xl text-white mr-2">{percent(share(marius, fights))}</span>
                des combats contre l&apos;Équipe de Marius ({formatValue(marius)} sur {formatValue(fights)})
            </p>
            <div className="text-xs text-gray-300 mb-2">
                <Legend color={PLAYERS_COLOR}>Joueurs</Legend><Legend color={MARIUS_COLOR}>Équipe de Marius</Legend>
            </div>
            <Table head={['Niveau', 'Répartition des combats', 'Part de Marius', 'Victoires contre des joueurs',
                'Victoires contre Marius', 'Visé', 'Bilan']}>
                {levels.map(l => {
                    const target = rules.winPercent[l.level]
                    const result = verdict(l.all, target)
                    return (
                        <Row key={l.level}>
                            <Cell>{LEVELS[l.level]}</Cell>
                            <Cell>
                                {l.all.fights > 0 &&
                                    <span className="flex w-40 h-2" style={{ gap: 2 }} aria-hidden="true">
                                        {l.players.fights > 0 && <span className="rounded" style={{ flexGrow: l.players.fights, backgroundColor: PLAYERS_COLOR }} />}
                                        {l.marius.fights > 0 && <span className="rounded" style={{ flexGrow: l.marius.fights, backgroundColor: MARIUS_COLOR }} />}
                                    </span>}
                            </Cell>
                            <Cell>{percent(share(l.marius.fights, l.all.fights))}</Cell>
                            <Cell><WinRate {...l.players} /></Cell>
                            <Cell><WinRate {...l.marius} /></Cell>
                            <Cell>{target} %</Cell>
                            <Cell className={result.className}>{result.text}</Cell>
                        </Row>
                    )
                })}
            </Table>
            <Note>
                Marius envoie une équipe quand aucun joueur ne convient : si sa part reste haute, il manque des joueurs de force
                proche. Les victoires sont celles de l&apos;attaquant ; « ± » est la marge d&apos;erreur due au nombre de combats.
            </Note>
        </Panel>
    )
}

function skillVerdict({ teams, fights, gap }) {
    if (teams < MIN_TEAMS || fights < MIN_FIGHTS) return { text: 'trop peu de données', className: 'text-gray-400' }
    if (Math.abs(gap) < MIN_GAP || Math.abs(gap) <= margin(50, fights)) return { text: '', className: '' }
    return { text: gap > 0 ? '⚠ gagne beaucoup' : '⚠ gagne peu', className: 'text-yellow-300' }
}

function Skills({ report }) {
    const { skills, skillTeams } = report
    const name = id => (SKILL_NAMES[id] || [id])[0]
    const unused = Object.keys(SKILL_NAMES).filter(id => !skills.some(s => s.skill === id))
    return (
        <Panel title="Compétences">
            <Table head={['Compétence', `Équipes qui l'ont (sur ${formatValue(skillTeams)})`, 'Combats', 'Victoires',
                'Écart de victoires', '']}>
                {skills.map(s => {
                    const result = skillVerdict(s)
                    return (
                        <Row key={s.skill}>
                            <Cell>{name(s.skill)}</Cell>
                            <Cell>
                                <Bar value={s.teams} max={skillTeams} />{' '}
                                <span className="ml-2">{percent(share(s.teams, skillTeams))}</span>
                                <span className="text-gray-400"> · {formatValue(s.teams)}</span>
                            </Cell>
                            <Cell>{formatValue(s.fights)}</Cell>
                            <Cell>{percent(share(s.wins, s.fights))}</Cell>
                            <Cell>{signed(s.gap)} pts</Cell>
                            <Cell className={result.className}>{result.text}</Cell>
                        </Row>
                    )
                })}
            </Table>
            {unused.length > 0 && <Note>Jamais utilisées cette semaine : {unused.map(name).join(', ')}.</Note>}
            <Note>
                L&apos;écart compare les équipes qui ont la compétence à toutes celles dans la même situation (attaque ou défense, même
                niveau, joueur ou Marius). C&apos;est un indice : les autres compétences de l&apos;équipe comptent aussi. Les équipes de
                Marius ne sont pas comptées.
            </Note>
        </Panel>
    )
}

/** How the arena is doing (Maestro GET /admin/arena). The power of the teams is not told: it stays in the engine. */
export default function Arena() {
    const [selected, setSelected] = useState(null)
    const [report, setReport] = useState(null)
    const [error, setError] = useState(null)
    const [loading, setLoading] = useState(false)
    // only the answer to the last request is shown
    const last = useRef(0)

    const load = useCallback(async () => {
        const request = ++last.current
        setLoading(true)
        try {
            const answer = await adminFetch(`/arena${selected ? `?week=${selected}` : ''}`)
            if (request !== last.current) return
            setReport(answer)
            setError(null)
        } catch (e) {
            if (request === last.current) setError(e)
        } finally {
            if (request === last.current) setLoading(false)
        }
    }, [selected])

    useEffect(() => { load() }, [load])

    const week = report && report.weeks.find(w => w.week === report.week)
    return (
        <>
            <Panel title="Arène"
                actions={<>
                    {report &&
                        <select value={selected || report.week} onChange={e => setSelected(e.target.value)}
                            aria-label="Semaine" className={inputClassName}>
                            {report.weeks.map(w => <option key={w.week} value={w.week}>{weekText(w.week)}</option>)}
                        </select>}
                    <Button variant="ghost" onClick={load} disabled={loading}>{loading ? <Spinner /> : '↻ Rafraîchir'}</Button>
                </>}>
                <ErrorBanner error={error} onRetry={load} />
                <p className="text-gray-400 text-xs">
                    Données générées le {formatDate(report && report.generatedAt)}. La semaine choisie s&apos;applique à la
                    participation, aux adversaires et aux compétences.
                </p>
            </Panel>
            {week &&
                <div className={error || loading ? 'opacity-50' : ''}>
                    <Closings weeks={report.weeks} />
                    <Participation report={report} week={week} current={week === report.weeks[0]} />
                    {report.fights > 0 ? <>
                        <OpponentsPanel report={report} />
                        <Skills report={report} />
                    </> :
                        <Panel title="Adversaires, équilibre et compétences">
                            <p className="text-gray-300 text-sm">
                                {week.attacks > 0
                                    ? 'Le détail des combats de cette semaine est effacé : le moteur le garde 14 jours.'
                                    : 'Aucun combat cette semaine.'}
                            </p>
                        </Panel>}
                </div>}
        </>
    )
}
