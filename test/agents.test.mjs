// Run with `node --test`. A worker whose workspace `worktree ps` does not list: Orca is a stub here, every name is made up.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adapt, crewOf } from '../panel/adapt.mjs'
import { page } from '../panel/view.mjs'
import { cards } from '../src/cards.mjs'
import { open } from '../src/open.mjs'
import { reader, snapshot } from '../src/read.mjs'

const NOW = Date.UTC(2026, 11, 29, 6), MIN = 6e4, CHAT = '11111111-1111-4111-8111-111111111111'
const worker = (d, { activity = 'working', verdict = 'live', outcome = 'in_progress', chat = CHAT, handle = null } = {}) => ({ dispatchId: d, taskId: `task_${d}`, agentTerminalHandle: handle, resource: { worktreeId: 'w1', endpointIncarnation: chat && `structured:${chat}` }, projection: { outcome, liveness: { verdict }, ...activity && { stage: { activity } } } })
const item = (number, ...links) => ({ number, title: `Item ${number}`, status: 'in_progress', links: links.map(([ref, ago]) => ({ kind: 'dispatch', ref, latest: ref, title: `Job ${ref}`, state: 'running', startedAt: NOW - ago * MIN, settledAt: null })), createdAt: 0, updatedAt: 0 })
/** The board as the worker makes it from what Orca answers, `chats` being what `worktree ps` lists. */
const board = async (workers, items, chats = []) => {
  const says = { 'bot list': { bots: [{ id: 'b1', name: 'Garden bot' }] }, 'item list': { items }, 'worker-list': { workers }, 'run-list': { runs: [{ id: 'r1' }] }, 'task-list': { tasks: workers.map(w => ({ id: w.taskId, title: `Job ${w.dispatchId}` })) }, inbox: { messages: [] }, 'worktree ps': { worktrees: [{ worktreeId: 'w1', agents: chats }] }, 'worker-show': { dispatch: {} } }
  const o = reader({ exec: async args => { const k = Object.keys(says).find(k => args.join(' ').includes(k)); return JSON.stringify({ ok: !!k, result: says[k] }) }, env: {} })
  return { ok: true, ...cards(await snapshot(o, () => NOW)) }
}
const chat = (state, x = {}) => ({ orcaSessionId: CHAT, state, taskTitle: null, stateStartedAt: NOW - MIN, updatedAt: NOW, ...x })
/** What the owner sees: the number on top, the list under it, and the lines on the cards. */
const seen = b => {
  const m = adapt(b, NOW, new Set()), html = place => page({ board: b, seen: b, now: NOW, open: null, place, can: new Set(), folds: { who: true } })
  const side = html('side'), full = html('full'), rows = h => [...h.matchAll(/data-a="([^"]+)"><button data-open/g)].map(x => x[1])
  assert.deepEqual(rows(full.cards), rows(side.cards), 'both pages show the same agents')
  for (const x of [side, full]) assert.match(x.sum, b.working ? new RegExp(`>${b.working} agents?\\b`) : /No agents/)
  return { top: b.working, list: (side.who.match(/<button/g) ?? []).length, crew: crewOf(m).filter(x => x.a.run === 'working').length, cards: rows(side.cards) }
}

test('a worker Orca says is live and working shows on its card and counts, also without a chat in the list', async () => {
  assert.deepEqual(seen(await board([worker('d1')], [item(1, ['d1', 5])])), { top: 1, list: 1, crew: 1, cards: ['d1'] })
})
test('also one Orca names no chat for, and one in a terminal', async () => {
  assert.deepEqual(seen(await board([worker('d1', { chat: null }), worker('d2', { chat: null, handle: 'term_1' })], [item(1, ['d1', 5], ['d2', 4])])), { top: 2, list: 2, crew: 2, cards: ['d1', 'd2'] })
})
test('nothing is said to work that Orca does not say works', async () => {
  for (const [why, x, ago] of [['just begun, no word yet', { activity: null }, 0], ['just begun, not live', { verdict: 'unknown' }, 0], ['live, activity unknown', { activity: 'unknown' }, 5], ['live, no activity given', { activity: null }, 5], ['not live', { verdict: 'unknown' }, 5], ['its process is gone', { verdict: 'exited' }, 5], ['handed in', { outcome: 'succeeded' }, 5], ['its turn is over', { activity: 'done' }, 5], ['waits', { activity: 'waiting' }, 5]]) {
    const b = await board([worker('d1', x)], [item(1, ['d1', ago])]), s = seen(b)
    assert.deepEqual([s.top, s.list, s.crew], [0, 0, 0], why)
  }
})
test('what the chat itself says goes before what is said of the worker', async () => {
  const s = seen(await board([worker('d1')], [item(1, ['d1', 5])], [chat('done')]))
  assert.deepEqual([s.top, s.list, s.crew], [0, 0, 0])
  assert.equal(seen(await board([worker('d1', { activity: 'unknown' })], [item(1, ['d1', 5])], [chat('working')])).top, 1)
})
test('a chat with two jobs is one agent, on the card of the job that is worked on', async () => {
  const items = [item(1, ['d1', 9]), item(2, ['d2', 3])]
  assert.deepEqual(seen(await board([worker('d1'), worker('d2')], items)), { top: 1, list: 1, crew: 1, cards: ['d2'] })
  assert.deepEqual(seen(await board([worker('d1'), worker('d2', { activity: 'unknown' })], items)), { top: 1, list: 1, crew: 1, cards: ['d1'] })
  assert.deepEqual(seen(await board([worker('d1'), worker('d2')], items, [chat('working', { taskTitle: 'Job d1' })])), { top: 1, list: 1, crew: 1, cards: ['d1'] })
})
test('one agent linked to two items counts once', async () => {
  assert.deepEqual(seen(await board([worker('d1')], [item(1, ['d1', 5]), item(2, ['d1', 5])])), { top: 1, list: 1, crew: 1, cards: ['d1'] })
})
test('opening it: its workspace when no chat can be reached, and the reason when Orca refuses', async () => {
  const [a] = (await board([worker('d1')], [item(1, ['d1', 5])])).cards[0].agents, asked = [], none = { call: async (...x) => { asked.push(x) } }
  const orca = call => ({ log() {}, host: { call } })
  const r = await open(a, orca(async (what, x) => { assert.deepEqual([what, x], ['workspace.open', { workspaceId: 'w1' }]) }), none)
  assert.equal(r.what, 'workspace'); assert.match(r.note, /Job d1/); assert.deepEqual(asked, [], 'no terminal is switched to without a handle')
  assert.deepEqual(await open(a, orca(async () => { throw new Error('no such workspace') }), none), { ok: false, error: 'Orca cannot open its workspace: no such workspace' })
})
