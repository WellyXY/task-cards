// What happened on an item, for a card whose bot wrote no steps: only what Orca recorded, with its own time. Nothing is worked out.
// `did` keeps the few words of each event when the log is read; `trailOf` puts them in order with the agents and leaves out what is said twice.
import { fields } from './fields.mjs'

const LONG = 600, FIRST = 300, MOST = 100, NEAR = 10e3, CLOSED = ['done', 'canceled']
const cut = (s, max) => [...s].length > max ? [...s].slice(0, max).join('') + '…' : s
/** One line, without a file's path and with a link as its words. */
const flat = s => String(s ?? '').replace(/@"[^"\n]*"/g, '').replace(/\[([^\]\n]+)\]\([^)\n]+\)/g, '$1').replace(/^[ \t]*(?:#+|>|[-*])[ \t]+/gm, '').replace(/\s+/g, ' ').trim()
/** The first line with words in it; a very short one, a heading for example, brings the next along. */
const first = (s, least = 8) => { let out = ''; for (const x of String(s ?? '').split('\n').map(flat)) { if (x) out += (out && ' ') + x; if ([...out].length >= least) break } return cut(out, FIRST) }
/** All of it with its lines, without a file's path. */
const tidy = s => cut(s.replace(/@"[^"\n]*"/g, '').replace(/\n{3,}/g, '\n\n').trim(), LONG)
/** A bot's own words in a comment, whole: without his that it wrote down, its verdicts and a file's path. */
export const own = s => String(s ?? '').replace(/^[ \t]*(?:You said in chat|判決)[：:].*$/gm, '').replace(/@"[^"\n]*"/g, '').replace(/\n{3,}/g, '\n\n').trim()
/** What he said, as a bot wrote it down: the line, or only what is quoted when it is quoted; what follows is the bot's. */
const quoted = s => { const x = /^\s*You said in chat[：:]\s*(?:「([^]*?)」(?=[^」]*$|。|$)|([^\n]*))/.exec(s); return x ? flat(x[1] ?? x[2]) : '' }

/** One event of `item show` in few words; an event that is not known here is left out. */
export const did = e => {
  const d = e.data ?? {}, by = e.actor?.kind, row = (k, x = {}) => ({ at: e.at, what: 'did', k, ...x })
  if (e.kind === 'made') return [row('made')]
  if (e.kind === 'status') return d.from === d.to ? [] : [row('status', { from: d.from, to: d.to, ...d.note && { text: CLOSED.includes(d.to) ? first(d.note, 1) : cut(flat(d.note), LONG) } })]
  if (e.kind === 'reassigned') return d.to?.name ? [row('moved', { text: cut(flat(d.to.name), 80) })] : []
  if (e.kind !== 'commented' || !['owner', 'bot'].includes(by)) return [] // Orca's own are letters between agents
  const text = String(d.text ?? '')
  if (by === 'owner') return flat(text) ? [row(typeof d.answers === 'string' ? 'answer' : 'said', { text: cut(flat(text), LONG) })] : []
  const said = quoted(text), asks = (d.ask?.questions ?? []).map(q => flat(q.prompt)).filter(Boolean).join(' / ')
  const out = [...said ? [row('said', { text: cut(said, LONG) })] : [], ...asks ? [row('asked', { text: cut(asks, LONG) })] : []]
  if (out.length || /^\s*判決[：:]/.test(text)) return out
  const words = text.replace(/^[ \t]*判決[：:].*$/gm, ''), own = first(words), bare = /^[ \t]*判決[：:]/m.test(text) && /[：:]$/.test(own) // only the heading of verdicts
  return own && !bare ? [row('wrote', { text: own, whole: tidy(words) })] : []
}

const second = at => Math.floor(at / 1e3) // Orca keeps an agent's start only to the second
// A second job of the same chat has no `run` of its own.
const standing = a => { const is = a.run ?? a.pulse?.state; return is === 'needs_you' ? 'permission' : ['permission', 'asked', 'helpers', 'paused', 'unclear', 'stopped'].includes(is) ? is : 'run' }
const agentsOf = (i, past, live) => {
  const ended = past.filter(r => r.by === 'link' && r.at).map(r => ({ at: r.at, k: 'agent', id: r.id, text: cut(flat(r.title), LONG), is: r.state === 'done' ? r.verdict && ['退回', '沒過'].includes(r.verdict.state) ? 'back' : 'done' : r.told ? 'problem' : 'stopped', ...r.taken && { taken: true }, ...r.verdict?.why && { why: cut(flat(r.verdict.why), LONG) } }))
  const known = new Set(ended.map(r => r.id)), runs = new Map(live.filter(a => a.by === 'link').map(a => [a.id, a]))
  for (const l of i.links) if (l.kind === 'dispatch' && l.startedAt && !l.settledAt && l.state === 'working' && !runs.has(l.latest ?? l.ref)) runs.set(l.latest ?? l.ref, { id: l.latest ?? l.ref, title: l.title, since: l.startedAt })
  // One that is on two items runs on one of them only (`main`), here as in the lists.
  return [...ended, ...[...runs.values()].filter(a => a.since && !known.has(a.id) && (a.main ?? i.n) === i.n).map(a => ({ at: a.since, k: 'agent', id: a.id, text: cut(flat(a.title), LONG), is: standing(a), ...a.asksAnswer && { answer: true }, ...a.taken && { taken: true } }))]
}

/** { rows, more, since, end }: the oldest first. `more`: older ones left out. `since`: when its status last changed. `end`: for a closed item how it ended, in the bot's own words or null. */
export const trailOf = (i, log, past, live = []) => {
  const l = log.filter(e => e.what === 'did').map(({ what, ...e }) => e), agents = agentsOf(i, past, live), closed = CLOSED.includes(i.status)
  // Opened for a moment only to be closed again, as a bot does to write a better closing sentence: the closing is there once.
  const all = l.filter(e => e.k === 'status'), again = new Set(all.flatMap((e, j) => CLOSED.includes(e.from) && all[j + 1]?.to === e.from && all[j + 1].at - e.at < NEAR ? [all[j - 1], e] : []))
  const last = all.at(-1), shut = closed && last?.to === i.status ? last : null
  const starts = [...agents.filter(a => a.is === 'run').map(a => a.at), ...i.links.map(x => x.startedAt).filter(Boolean)]
  // A change of status is a line of its own only when nothing beside it says why it changed.
  const near = (e, kinds, within = NEAR) => l.some(x => kinds.includes(x.k) && Math.abs(x.at - e.at) < within)
  const told = e => e.k !== 'status' ? false : e === shut || !CLOSED.includes(e.from) && (e.to === 'needs_you' ? near(e, ['asked']) : e.to === 'in_progress' && (near(e, ['answer', 'said']) || near(e, ['made'], 6e4) || starts.some(at => Math.abs(at - e.at) < NEAR)))
  const rows = [...l.filter(e => !told(e) && !again.has(e)), ...agents].map((e, j) => [e, j]).sort(([a, x], [b, y]) => second(a.at) - second(b.at) || x - y).map(([e]) => e)
  // Asked again in the same words, or his answer written down once more: said once.
  const answered = (e, j) => {
    const q = rows.slice(0, j).findLast(x => ['asked', 'answer', 'said'].includes(x.k)), head = q?.k === 'asked' && e.k === 'said' && `${q.text} → `
    return head && e.text.startsWith(head) ? { ...e, k: 'answer', text: e.text.slice(head.length) } : e
  }
  const once = rows.map(answered).filter((e, j) => {
    const talk = rows.slice(0, j).filter(x => ['asked', 'answer', 'said'].includes(x.k)).at(-1)
    return !(talk && (e.k === 'asked' && talk.k === 'asked' && talk.text === e.text || e.k === 'said' && talk.k !== 'asked' && e.text.endsWith(talk.text)))
  })
  // His "now" counts as how it ended only when it was written with the closing or after it. An older one tells of work that went on.
  const wrote = log.findLast(e => e.what === 'now')?.at, at = i.closedAt ?? shut?.at ?? null
  const card = fields(i.about) // the conclusion the bot wrote for the Done list goes first, then its closing sentence
  return { rows: once.slice(-MOST).map(({ id, whole, ...e }) => e), more: Math.max(0, once.length - MOST), since: last?.at ?? l[0]?.at ?? null,
    ...closed && { end: { at, text: cut(flat(card?.result), LONG) || first(i.closeNote, 1) || shut?.text || (wrote && at && wrote > at - NEAR ? cut(flat(card?.now), LONG) : '') || null } } }
}
