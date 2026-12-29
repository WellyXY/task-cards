// A made-up Orca for the tests: what `orca … --json` would answer, in the shapes of Orca 1.4.327. Nothing here starts a process.
import { board } from '../src/board.mjs'
import { memory, reader, readItem, snapshot } from '../src/read.mjs'
import { page } from '../panel/view.mjs'

export const NOW = new Date(2026, 11, 29, 14, 0, 0).getTime(), MIN = 6e4, HOUR = 36e5
export const sid = k => `${[...k].map(c => c.charCodeAt(0).toString(16)).join('').padEnd(8, '0').slice(0, 8)}-1111-4111-8111-${[...k].map(c => c.charCodeAt(0).toString(16)).join('').padEnd(12, '0').slice(-12)}`
const BOTS = [['b1', 'Garden bot'], ['b2', 'Docs bot']]

/** `w` may be changed between two reads; what happened stands still while `now` goes on (`t0`). items: { n, bot, status, title, card: [lines], links, events, … }; workers: { id, chat, item?, … };
 *  chats: { id, state, home?: bot id, bot?: bot id, … }; mail: messages; fail: (args) => message of an error, or null. */
export const world = (w = {}) => {
  w = Object.assign(w, { bots: w.bots ?? BOTS, items: w.items ?? [], workers: w.workers ?? [], chats: w.chats ?? [], mail: w.mail ?? [], calls: [], now: w.now ?? NOW, t0: w.now ?? NOW })
  const name = id => w.bots.find(b => b[0] === id)?.[1] ?? null
  const linksOf = i => [...i.links ?? [], ...w.workers.filter(x => [x.item].flat().includes(i.n)).map(x => ({ kind: 'dispatch', ref: x.ref ?? x.id, latest: x.id, title: x.title ?? `Job ${x.id}`, state: x.outcome === 'succeeded' ? 'completed' : x.outcome === 'failed' ? 'failed' : 'working', agent: 'claude', host: null, startedAt: x.at ?? w.t0 - 40 * MIN, settledAt: x.settled ?? null, report: x.report ?? null, reason: x.reason ?? null, pr: null }))]
  const eventsOf = i => i.events ?? [{ id: 'e1', kind: 'made', actor: { kind: 'bot', botId: i.bot, chatId: 'c' }, data: { title: i.title, status: 'planned' }, at: w.t0 - 9 * HOUR }, ...i.status === 'planned' ? [] : [{ id: 'e2', kind: 'status', actor: { kind: 'bot', botId: i.bot, chatId: 'c' }, data: { from: 'planned', to: i.status }, at: w.t0 - 8 * HOUR }],
    ...linksOf(i).filter(l => l.kind === 'dispatch').map((l, k) => ({ id: `e${3 + k}`, kind: 'linked', actor: { kind: 'bot', botId: i.bot, chatId: 'c' }, data: { links: [`dispatch:${l.ref}`] }, at: l.startedAt }))]
  const itemOf = i => ({ number: i.n, title: i.title ?? `Item ${i.n}`, description: i.description ?? (i.card ? `Words of the owner.\n<!-- card -->\n${i.card.join('\n')}` : null), doneMeans: i.doneMeans ?? null, status: i.status, chat: { id: i.chat ? sid(i.chat) : `home-${i.bot}`, kind: 'home', title: null },
    question: i.ask ? { eventId: i.ask.event ?? 'e9', asked: { at: w.t0 - HOUR, actor: { kind: 'bot', botId: i.bot, chatId: 'c' } }, text: i.ask.text ?? '', ...i.ask.q ? { decisions: [i.ask.q].flat().map(q => ({ question: q, multi: false, replies: (i.ask.options ?? ['Yes', 'No']).map((label, k) => ({ label, recommended: !k })) })) } : {} } : null,
    closeNote: i.closeNote ?? null, wait: i.wait ? { text: i.wait, at: w.t0 - HOUR } : null, links: linksOf(i), lastEventId: eventsOf(i).at(-1).id, snoozedUntil: null, createdAt: w.t0 - 9 * HOUR, updatedAt: i.updatedAt ?? w.t0 - i.n * MIN, closedAt: ['done', 'canceled'].includes(i.status) ? i.closedAt ?? w.t0 - i.n * HOUR : null })
  const workerOf = x => ({ dispatchId: x.id, taskId: `t-${x.id}`, agentTerminalHandle: x.handle ?? null, resource: { worktreeId: x.ws ?? 'w1', endpointIncarnation: x.chat ? `structured:${sid(x.chat)}` : null },
    projection: { parent: x.parent ? { taskId: `t-${x.parent}` } : null, outcome: x.outcome ?? 'in_progress', liveness: { verdict: x.verdict ?? 'live' }, stage: { activity: x.activity ?? null }, evidence: { lastObservedAt: x.heard ?? null }, provider: { id: 'claude' }, workspace: { id: x.ws ?? 'w1' } } })
  const chatOf = c => ({ orcaSessionId: sid(c.id), paneKey: `structured-agent-session-${sid(c.id)}`, parentPaneKey: c.parent ? `structured-agent-session-${sid(c.parent)}` : null, taskTitle: c.title ?? null, state: c.state ?? 'working', address: c.address ?? null, interrupted: c.interrupted ?? false, mainAgent: c.end ? { outcome: c.end } : null, stateStartedAt: c.since ?? w.t0 - 20 * MIN, updatedAt: c.seen ?? w.t0 - 5e3, lastAssistantMessage: c.says ?? null })
  const flag = (a, k) => a[a.indexOf(k) + 1]
  const answer = a => {
    const c = a.join(' '), is = x => c.startsWith(x)
    if (c.includes('--help')) return null
    if (is('bot list')) return { bots: w.bots.map(([id, name]) => ({ id, name })), unreachable: [] }
    if (is('bot item list')) return { items: w.items.filter(i => i.bot === flag(a, '--bot')).map(itemOf), nextCursor: null }
    if (is('bot item show')) { const i = w.items.find(i => i.n === Number(a[3])), l = eventsOf(i), after = a.includes('--after') ? l.findIndex(e => e.id === flag(a, '--after')) + 1 : 0; return { item: itemOf(i), events: l.slice(after), nextCursor: null } }
    if (is('orchestration worker-list')) return { workers: w.workers.filter(x => !x.gone).map(workerOf), nextCursor: null }
    if (is('orchestration worker-show')) { const x = w.workers.find(x => x.id === flag(a, '--dispatch')); return { dispatch: { dispatchedAt: new Date(x.at ?? w.t0 - 40 * MIN).toISOString(), completedAt: x.ended ? new Date(x.ended).toISOString() : null, lastFailure: x.reason ?? null } } }
    if (is('orchestration run-list')) return { runs: [{ id: 'r1' }] }
    if (is('orchestration task-list')) return { tasks: w.workers.map(x => ({ id: `t-${x.id}`, title: x.title ?? `Job ${x.id}` })) }
    if (is('orchestration inbox')) return { messages: w.mail }
    if (is('worktree ps')) { const by = Map.groupBy(w.chats.filter(c => !c.hidden), c => c.home ? `home-${c.home}` : c.ws ?? 'w1'); return { truncated: false, worktrees: [...by].map(([id, l]) => ({ worktreeId: id, bot: name(l[0].home ?? l[0].bot ?? null), botHome: !!l[0].home, agents: l.map(chatOf) })) } }
    throw new Error(`the made-up Orca does not know: ${c}`)
  }
  w.exec = async a => { w.calls.push(a.join(' ')); const no = w.fail?.(a); if (no) return JSON.stringify({ ok: false, error: { message: no } }); if (a.includes('--help')) return '--retry-request --editor'; return JSON.stringify({ ok: true, result: answer(a) }) }
  return w
}
/** A mail in which a worker hands in, or asks. */
export const handsIn = (x, over = {}) => ({ id: `m-${x.id}`, thread_id: `m-${x.id}`, type: 'worker_done', subject: over.subject ?? `Report of ${x.id}`, body: over.body ?? 'All done.', created_at: new Date(over.at ?? NOW - 5 * MIN).toISOString(), sender_pane_key: `structured-agent-session-${sid(x.chat)}`, payload: JSON.stringify({ dispatchId: x.id, taskId: `t-${x.id}`, outcome: over.outcome ?? 'succeeded' }) })
export const asks = (x, over = {}) => ({ id: `q-${x.id}`, thread_id: `q-${x.id}`, type: 'question', subject: 'Question', body: '?', created_at: new Date(over.at ?? NOW - 5 * MIN).toISOString(), sender_pane_key: `structured-agent-session-${sid(x.chat)}`, question_status: over.status ?? 'pending', payload: JSON.stringify({ dispatchId: x.id }) })

const noStore = () => ({ dir: '/nowhere', look: () => ({}), looked () {}, saved: () => ({}), keep: l => ({ all: l }), talk: () => [], talked () {}, set () {} })
/** The plugin's own board over such an Orca. */
export const boardOf = (w, over = {}) => { const memo = memory(), o = reader({ exec: w.exec }); return board({ read: () => snapshot(o, () => w.now, memo), readItem: i => readItem(o, i, memo), memo, store: noStore(), now: () => w.now, ...over }) }
export const fresh = () => ({ board: null, seen: null, open: null, past: null, result: null, bodies: {}, q: '', f: {}, finding: false, folds: {}, more: {}, pasts: {}, loose: null, can: ['say', 'approve', 'full.open', 'item.open'], note: null, held: {}, mine: [], hushed: new Set(), drafts: {}, picked: {}, sent: {}, moved: {}, whose: {}, say: null, latest: null, wide: true, chat: null, list: false, came: new Set(), ticks: new Map(), conf: {}, asking: {}, redo: new Set(), batch: null, atOpen: null })
/** What the page shows of it, as HTML by place. */
export const shows = async (w, over = {}, place = 'side', b = boardOf(w)) => { const x = { ...await b.refresh(), talk: over.talk ?? [] }; return page({ ...fresh(), board: x, seen: x.ok ? x : over.seen ?? null, place, now: w.now, ...over }) }
export const words = html => String(html ?? '').replace(/<svg[^]*?<\/svg>/g, '').replace(/<\/(p|li|section|h2|h4|button|div|ul)>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim()
/** One card's own words. */
export const cardOf = (p, n) => { const at = p.cards.indexOf(`data-t="${n}"`); if (at < 0) return null; const to = /<div class="card|<\/section>/.exec(p.cards.slice(at)); return words(`<i ${p.cards.slice(at, at + (to?.index ?? 1e9))}`) }
export const columnOf = (p, n) => [...p.cards.matchAll(/data-col="(\w+)"|data-t="(\d+)"/g)].reduce((s, m) => m[1] ? { ...s, col: m[1] } : Number(m[2]) === n ? { ...s, is: s.col } : s, {}).is ?? null
