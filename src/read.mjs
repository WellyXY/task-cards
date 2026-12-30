// Reads Orca through its own CLI. Nothing here writes; the one thing that does is talk.mjs. Any failed read fails the whole snapshot, so the
// panel can say so instead of showing half a board as if it were complete.
import { execFile } from 'node:child_process'
import path from 'node:path'
import { fields, verdicts } from './fields.mjs'
import { filesIn, listed } from './shown.mjs'
import { did } from './trail.mjs'

const APP_BIN = '/Applications/Orca.app/Contents/Resources/bin'
const INBOX_LIMIT = 5000
export class ReadError extends Error {}

// A bot's or worker's ORCA_* variables would scope every answer to that caller. Keep only the
// one that says which profile this Orca uses.
export const cleanEnv = (env = process.env) => ({
  ...Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('ORCA_') || k === 'ORCA_USER_DATA_PATH')),
  PATH: [env.PATH, APP_BIN].filter(Boolean).join(path.delimiter)
})

const run = (args, timeout, env) => new Promise((ok, no) => {
  execFile('orca', args, { env, timeout, killSignal: 'SIGKILL', maxBuffer: 1 << 28 }, (err, out, errText) => {
    if (err?.killed) return no(new Error('it took too long'))
    if (out) return ok(out)
    no(new Error(errText?.trim().split('\n')[0] || err?.message || 'no output'))
  })
})

export const reader = ({ exec = run, env = cleanEnv(), timeout = 10e3 } = {}) => {
  const call = async (what, pick, ...args) => {
    const fail = why => { throw new ReadError(`${what} (${why})`) }
    let r
    try { r = await exec([...args, '--environment', 'local', '--json'], timeout, env) } catch (e) { fail(e.message) }
    try { r = JSON.parse(r) } catch { fail('the answer is not JSON') }
    if (!r.ok) fail(r.error?.message ?? 'the command failed')
    if (pick && !Array.isArray(r.result?.[pick])) fail(`the answer has no ${pick}`)
    return r.result
  }
  const all = async (what, pick, ...args) => {
    const rows = []
    let cursor
    do {
      const r = await call(what, pick, ...args, '--limit', '100', ...(cursor ? ['--cursor', cursor] : []))
      rows.push(...r[pick])
      cursor = r.nextCursor ?? r.page?.nextCursor
    } while (cursor)
    return rows
  }
  /** Orca's whole answer, a refusal too, for whoever must tell them apart; null when there was none. */
  const ask = async (args, wait = timeout) => { try { return JSON.parse(await exec([...args, '--environment', 'local', '--json'], wait, env)) } catch { return null } }
  /** Whether this Orca has the command that says something in a chat, and never twice. */
  const able = async () => { try { return (await exec(['agent', 'send', '--help'], timeout, env)).includes('--retry-request') } catch { return false } }
  /** Whether this Orca can open a file in a plugin's own page. */
  const opens = async () => { try { return (await exec(['plugin', 'open', '--help'], timeout, env)).includes('--editor') } catch { return false } }
  return { call, all, ask, able, opens }
}

const session = pane => /structured-agent-session-([0-9a-f-]{36})/.exec(pane ?? '')?.[1] ?? pane ?? null
/** Orca writes some times without a zone; they are UTC. */
const utc = s => Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/.test(s) ? s : `${s}Z`.replace(' ', 'T')) || null
const parse = s => { try { return JSON.parse(s) ?? {} } catch { return {} } }

// What happened to an item. What the owner did, or told a bot to do, is not news to the owner, but his answers to a question are
// kept (`answer`: he wrote it in Orca, or a bot wrote down what he said), and so is when the card's 現在 was last rewritten (`now`).
const happened = e => {
  const d1 = e.data?.fields?.description, now = d1 && fields(d1.to)?.now
  // `step`: every change of its status, whoever made it, for the history on the open card.
  const step = e.kind === 'made' ? 'new' : e.kind === 'status' && e.data?.from !== e.data?.to ? e.data?.to : null
  return [...step ? [{ at: e.at, what: 'step', to: step, ...e.kind === 'made' && e.data?.status === 'in_progress' && { begun: true } }] : [], ...joined(e), ...comment(e), ...kept(e), ...now && now !== fields(d1.from)?.now ? [{ at: e.at, what: 'now' }] : [], ...seen(e), ...did(e)]
}
// `linked`: when an agent was put on this item, to tell which item it was on first.
const joined = e => { const refs = (Array.isArray(e.data?.links) ? e.data.links : []).flatMap(l => /^dispatch:(\S+)$/.exec(l)?.[1] ?? []); return ['linked', 'made'].includes(e.kind) && refs.length ? [{ at: e.at, what: 'linked', refs }] : [] }
// `comment`: anybody's words on it, with the pictures, videos and files that came with them, whose they are (`owner`: his own, `answers` the question they answer), and whether they ask him something. Which are shown: shown.mjs.
const comment = e => {
  if (e.kind !== 'commented') return []
  const { videos, files, words } = filesIn(e.data?.text, e.data?.ask?.questions?.[0]?.prompt), images = [...listed(e.data?.images), ...videos]
  return [{ at: e.at, what: 'comment', id: e.id, by: e.actor?.botId ?? null, ...e.actor?.kind === 'owner' && { owner: true, answers: e.data?.answers ?? null }, ...e.data?.ask && { asks: true }, images, ...files.length && { files }, ...images.length ? { text: words.length > 4000 ? `${words.slice(0, 4000)}…` : words } : {} }]
}
const kept = e => {
  const text = e.data?.text ?? e.data?.comment
  if (typeof text !== 'string' || !['owner', 'bot'].includes(e.actor?.kind)) return []
  const event = e.actor.kind === 'owner' && typeof e.data.answers === 'string' ? e.data.answers : null
  return event || e.actor.kind === 'bot' && /^\s*You said in chat\b/m.test(text) ? [{ at: e.at, what: 'answer', event, text: text.slice(0, 4000) }] : []
}
const seen = e => {
  if (e.actor?.kind === 'owner' || e.data?.actsFor?.some(x => x.kind === 'owner')) return []
  const text = e.data?.text ?? e.data?.comment
  if (e.kind === 'made') return [{ at: e.at, what: 'new' }]
  if (e.kind === 'status' && e.data.from !== e.data.to) return [{ at: e.at, what: 'status', from: e.data.from, to: e.data.to }]
  const d = e.data?.fields?.description, from = d && fields(d.from)?.stage, to = d && fields(d.to)?.stage
  return [...(to && to !== from ? [{ at: e.at, what: 'stage', from: from ?? null, to }] : []), ...verdicts(text).map(v => ({ at: e.at, what: 'verdict', ...v }))]
}

// Events are only in `item show`, one call per item, so each is read once and then only what is
// newer. A closed item nobody opened is skipped until `readItem` asks for it.
export const readItem = async (o, i, memo) => {
  const had = memo.items.get(i.n)
  if (!i.last || had?.last === i.last) return
  let after = had?.last, more = true
  const events = []
  while (more) { // Orca gives 50 at a time
    const r = await o.call(`Log of #${i.n}`, 'events', 'bot', 'item', 'show', String(i.n), ...(after ? ['--after', after] : [])), to = r.nextCursor
    events.push(...r.events); more = !!to && to !== after; after = to
  }
  memo.items.set(i.n, { last: events.at(-1)?.id ?? i.last, log: [...(had?.log ?? []), ...events.flatMap(happened)] })
}
const CLOSED = ['done', 'canceled']
const events = async (o, items, memo) => {
  const due = items.filter(i => !CLOSED.includes(i.status) || memo.items.has(i.n) || i.updatedAt > (memo.since ?? Infinity))
  await Promise.all(Array.from({ length: 8 }, async () => { for (let i; (i = due.pop());) await readItem(o, i, memo) }))
  return items.map(i => ({ ...i, log: memo.items.get(i.n)?.log ?? [] }))
}

/** What stays true between reads, so it is asked once. `since`: when the owner last looked. */
export const memory = () => ({ items: new Map(), lost: new Map(), jobs: new Map(), since: null })

export async function snapshot(o = reader(), now = Date.now, memo = memory()) {
  const at = now()
  const botsRead = o.call('List of bots', 'bots', 'bot', 'list').then(async r => {
    if (r.unreachable?.length) throw new ReadError('List of bots (one cannot be reached)')
    const bots = r.bots.map(b => ({ id: b.id, name: b.name }))
    const items = await Promise.all(bots.map(async b => (await o.all(`Items of ${b.name}`, 'items', 'bot', 'item', 'list', '--bot', b.id, '--all')).map(i => ({
      n: i.number, bot: b.name, botId: b.id, title: i.title, about: i.description ?? null, doneMeans: i.doneMeans ?? '', status: i.status,
      createdAt: i.createdAt, updatedAt: i.updatedAt, closedAt: i.closedAt, closeNote: i.closeNote ?? null, chat: i.chat?.id ?? null, last: i.lastEventId ?? null, wait: i.wait?.text ?? null,
      asks: i.question?.decisions?.map(d => d.question ?? '') ?? [], images: [...listed(i.question?.images), ...filesIn(i.question?.text, i.question?.decisions?.[0]?.question).videos], words: i.question && !i.question.decisions?.length ? filesIn(i.question.text).words.trim() : '', asker: i.question?.asked?.actor?.botId ?? b.id,
      files: filesIn(i.question?.text, i.question?.decisions?.[0]?.question).files, askedIn: i.question?.eventId ?? null, askedAt: i.question?.asked?.at ?? null,
      question: i.question?.decisions?.length ? {
        event: i.question.eventId ?? null, at: i.question.asked ?? null, text: i.question.text ?? '',
        decisions: i.question.decisions.map(d => ({ question: d.question ?? '', multi: d.multi === true, options: (d.replies ?? []).map(r => ({ label: r.label, detail: r.detail ?? null, suggested: r.recommended === true })) }))
      } : null,
      links: i.links.map(l => ({
        kind: l.kind, ref: l.ref, latest: l.latest, title: l.title, state: l.state, agent: l.agent, startedAt: l.startedAt, settledAt: l.settledAt,
        subject: l.report?.subject ?? null, body: l.report?.body ?? null, reason: l.reason ?? null, url: l.pr?.url ?? null, name: l.pr?.title ?? l.name ?? null, prState: l.pr?.state ?? (l.kind === 'pr' ? l.state : null) ?? null
      }))
    }))))
    return { bots, items: await events(o, items.flat(), memo) }
  })
  const workers = o.all('List of agents', 'workers', 'orchestration', 'worker-list', '--full').then(l => l.map(w => ({
    d: w.dispatchId, t: w.taskId, parent: w.projection.parent?.taskId ?? null, live: w.projection.outcome === 'in_progress', failed: w.projection.outcome === 'failed', alive: w.projection.liveness?.verdict === 'live', activity: w.projection.stage?.activity ?? null, exited: w.projection.liveness?.verdict === 'exited', heard: w.projection.evidence?.lastObservedAt ?? null,
    agent: w.projection.provider?.id ?? null, handle: w.agentTerminalHandle ?? null, ws: w.resource?.worktreeId ?? w.projection.workspace?.id ?? null,
    s: (w.resource?.endpointIncarnation ?? '').replace('structured:', '') || null
  })))
  const tasks = o.all('List of runs', 'runs', 'orchestration', 'run-list').then(async runs =>
    (await Promise.all(runs.map(x => o.call('Task titles', 'tasks', 'orchestration', 'task-list', '--run', x.id)))).flatMap(x => x.tasks.map(t => [t.id, t.title])))
  const mail = o.call('Agent reports', 'messages', 'orchestration', 'inbox', '--limit', String(INBOX_LIMIT), '--full').then(r => {
    if (r.messages.length >= INBOX_LIMIT) throw new ReadError(`Agent reports (more than ${INBOX_LIMIT}, not all were read)`)
    // Who asked something and has no answer yet: its turn is over, but it did not stop. Orca marks what a worker asks its sender; what it asks a bot is answered in that thread.
    const said = new Set(r.messages.filter(m => m.thread_id && m.thread_id !== m.id).map(m => m.thread_id))
    const asked = r.messages.filter(m => m.type === 'question').flatMap(m => {
      const p = parse(m.payload), open = m.question_status ? m.question_status === 'pending' : !!p.botRequest && !said.has(m.id)
      return open ? [{ d: p.dispatchId ?? null, s: session(m.sender_pane_key), at: Date.parse(m.created_at) }] : []
    })
    const mail = r.messages.filter(m => m.type === 'worker_done').map(m => {
      const p = parse(m.payload)
      return { d: p.dispatchId, t: p.taskId, outcome: p.outcome, subject: m.subject, body: m.body, at: Date.parse(m.created_at), s: session(m.sender_pane_key) }
    }).filter(m => m.d)
    return { mail, asked }
  })
  const ps = o.call('State of agents', 'worktrees', 'worktree', 'ps', '--limit', '1000').then(r => {
    if (r.truncated) throw new ReadError('State of agents (more than 1000 workspaces, not all were read)')
    return Object.fromEntries(r.worktrees.flatMap(w => w.agents.map(a => [a.orcaSessionId ?? a.paneKey, {
      ws: w.worktreeId, home: w.botHome ? w.bot : null, bot: w.bot ?? null, parent: session(a.parentPaneKey), title: a.taskTitle ?? null, state: a.state, term: a.address ?? null, end: a.interrupted === true ? 'cancellation' : a.mainAgent?.outcome ?? null, since: a.stateStartedAt, seen: a.updatedAt, says: a.lastAssistantMessage ?? null
    }])))
  })
  const [b, w, t, { mail: m, asked }, p] = await Promise.all([botsRead, workers, tasks, mail, ps])
  // An agent in a terminal has no chat: its job names the terminal, and so does its line here.
  const inTerm = new Map(Object.entries(p).flatMap(([id, a]) => a.term?.startsWith('term_') ? [[a.term, id]] : []))
  for (const x of w) if (!p[x.s]) x.s = inTerm.get(x.handle) ?? x.s
  // An agent that ended without handing in leaves no mail. If no item says when either, ask once.
  const told = new Set([...m.map(x => x.d), ...b.items.flatMap(i => i.links.filter(l => l.settledAt).flatMap(l => [l.ref, l.latest]))])
  await Promise.all(w.filter(x => x.failed && !told.has(x.d) && !memo.lost.has(x.d)).map(async x => {
    const { dispatch: d } = await o.call('Agent that did not hand in', null, 'orchestration', 'worker-show', '--dispatch', x.d, '--full')
    memo.lost.set(x.d, { d: x.d, t: x.t, s: x.s, at: Date.parse(d?.completedAt) || null, why: d?.lastFailure ?? d?.terminationReason ?? '' })
  }))
  // When a job began is on the card it is linked to. For one on no card, ask once: it never changes. Not knowing it stops nothing.
  const linked = new Set(b.items.flatMap(i => i.links.filter(l => l.startedAt).map(l => l.latest ?? l.ref)))
  await Promise.all(w.filter(x => x.live && !linked.has(x.d) && !memo.jobs?.has(x.d)).map(async x => {
    const r = await o.ask(['orchestration', 'worker-show', '--dispatch', x.d]), at = r?.ok ? utc(r.result?.dispatch?.dispatchedAt) : null
    if (at) memo.jobs?.set(x.d, at)
  }))
  for (const x of w) x.started = memo.jobs?.get(x.d) ?? null
  return { lost: w.flatMap(x => memo.lost.get(x.d) ?? []), at, ...b, workers: w, tasks: Object.fromEntries(t), mail: m, asked, agents: p }
}
