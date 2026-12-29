// Keeps one answer to the panel small. Orca refuses anything over 1 MB, and then the whole panel is
// blank, so long texts are cut here and asked for whole when they are opened.
import { CLOSED } from './cards.mjs'

export const MAX = 3e5
export const size = x => Buffer.byteLength(JSON.stringify(x) ?? '')
export const cut = (s, max) => s.length > max ? s.slice(0, max).replace(/[\ud800-\udbff]$/, '') + '…' : s

const KEEP = new Set(['id', 'n', 'handle', 'ws', 'session', 'home', 'botId', 'status', 'state', 'stage', 'priority', 'items', 'by', 'what', 'key', 'event', 'label', 'question', 'risk', 'to', 'run', 'url', 'site']) // not text
const trim = (x, max, key) => typeof x === 'string' ? (KEEP.has(key) ? x : cut(x, max)) : Array.isArray(x) ? x.map(v => trim(v, max, key)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, trim(v, max, k)])) : x

/** What goes out in public, where and what it means is whole or not there, and then `publicCut` says so: a part of it would pass for all of it.
 *  Without a text of its own it may be quoted in the question, so that counts too. */
const trimCard = (c, max) => {
  const all = [c.public, ...c.publicMore ?? []].filter(Boolean), maybe = !c.risk || c.risk.includes('Public')
  const gone = c.publicCut || maybe && [...all, c.where, c.meaning, all.length ? null : c.question?.text].some(x => x?.length > max)
  return { ...trim(c, max), ...gone ? { public: null, publicMore: [], publicCut: true } : {} }
}

/** Shortens texts, the finished cards' first and from the last card up (`cards` is in order). Only when
 *  that is not enough are the oldest finished ones left out, and counted in `hidden`. */
export const fitBoard = (board, max = MAX) => {
  const loose = { ...board.loose, agents: board.loose.agents.slice(0, 50).map(a => ({ ...trim(a, 200), title: cut(a.title, 1000) })) }
  const cards = [...board.cards], sizes = cards.map(c => size(c) + 1)
  let total = size({ ...board, loose, cards: [] }) + sizes.reduce((a, b) => a + b, 0) + 20
  const open = board.cards.filter(c => !CLOSED.includes(c.status)).length
  const shorten = (from, to, ...lengths) => { for (const long of lengths) for (let i = to - 1; i >= from && total > max; i--) {
    cards[i] = { ...trimCard(cards[i], long), news: cards[i].news.slice(0, 5) }
    total += size(cards[i]) + 1 - sizes[i]
    sizes[i] = size(cards[i]) + 1
  } }
  const drop = down => { while (total > max && cards.length > down) { cards.pop(); total -= sizes[cards.length] } }
  shorten(open, cards.length, 1000, 300, 100, 30); shorten(0, open, 1000, 300); drop(open); shorten(0, open, 100, 30); drop(0)
  return { ...board, loose, cards, hidden: board.cards.length - cards.length }
}

/** One card with its texts whole, unless they are absurdly long. */
export const fitCard = (c, max) => { for (const long of [4000, 1000, 200]) { if (size(c) <= max) break; c = trimCard(c, long) } return c }

/** Past results, newest first: a line for each while there is room, then whole texts from the newest on. */
export const fitPast = (list, max) => {
  const past = [], room = max * 0.6
  let total = 0
  for (const r of list) {
    const x = { ...r, title: cut(r.title, 300), subject: cut(r.subject, 300), verdict: r.verdict && { ...r.verdict, why: cut(r.verdict.why, 500) }, ...r.body.length > 300 ? { body: cut(r.body, 300), cut: true } : {} }
    const s = size(x) + 1
    if (total + s > room) break
    past.push(x)
    total += s
  }
  for (let i = 0; i < past.length; i++) if (past[i].cut) {
    const more = size(list[i].body) - size(past[i].body)
    if (total + more > max) continue
    past[i] = { ...past[i], body: list[i].body }
    delete past[i].cut
    total += more
  }
  return { past, left: list.length - past.length }
}
