// What the list says in states a user can come across. Run with `node --test`. Orca is made up (world.mjs): nothing reaches a bot.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asks, boardOf, cardOf, columnOf, handsIn, HOUR, MIN, NOW, shows, words, world } from './world.mjs'

const item = (n, status = 'in_progress', over = {}) => ({ n, bot: 'b1', status, title: `Item ${n}`, ...over })
const both = async (spec, check, over) => { for (const place of ['side', 'full']) await check(await shows(world(structuredClone(spec)), over, place), place) }
const says = (spec, re, n = 1) => both(spec, (p, place) => assert.match(cardOf(p, n), re, place))

test('a card in progress always says why it has no agent line', async t => {
  await t.test('an agent whose chat Orca does not list', () => says({ items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a' }] }, /An agent is on it, but Orca does not show its chat\./))
  await t.test('one that has just begun', () => says({ items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a', at: NOW - 3e4 }] }, /An agent has just been put on it\./))
  await t.test('also when the bot has not begun the item', () => says({ items: [item(1, 'planned')], workers: [{ id: 'a1', item: 1, chat: 'a' }] }, /An agent is on it, but/))
  await t.test('one whose chat has another job, on no card', () => says({ items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a' }, { id: 'a2', chat: 'a', title: 'Second' }], chats: [{ id: 'a', title: 'Second' }] }, /Its agent has another job in the same chat\. It is shown there, under No card\./))
  await t.test('one linked that is not among the agents here', () => says({ items: [item(1, 'in_progress', { links: [{ kind: 'dispatch', ref: 'r1', latest: 'r1', title: 'Far', state: 'working', startedAt: NOW - HOUR, settledAt: null }] })] }, /An agent is linked to it, but Orca does not list that agent here\./))
  await t.test('one its bot sent without a link', () => says({ items: [item(1)], workers: [{ id: 'a1', chat: 'a' }], chats: [{ id: 'h', home: 'b1', state: 'done', end: 'success' }, { id: 'a', parent: 'h' }] }, /No agent is linked to it\. One that Garden bot sent is under No card\./))
  await t.test('one that handed in while the bot rests', () => says({ items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a', outcome: 'succeeded', settled: NOW - HOUR }], mail: [handsIn({ id: 'a1', chat: 'a' })] }, /No agent is on it now\. The last one handed in its work\./))
  await t.test('and while the bot works', () => says({ items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a', outcome: 'succeeded', settled: NOW - HOUR }], mail: [handsIn({ id: 'a1', chat: 'a' })], chats: [{ id: 'h', home: 'b1' }] }, /No agent is on it now\. Garden bot is working in its own chat\./))
  await t.test('one that did not finish', () => says({ items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a', outcome: 'failed', settled: NOW - HOUR }] }, /No agent is on it now\. The last one did not finish\./))
  await t.test('a bot that does it itself, as before', async () => {
    await says({ items: [item(1)] }, /Garden bot does this in its own chat, so there is no agent to follow here\. It is not working right now\./)
    await says({ items: [item(1)], chats: [{ id: 'h', home: 'b1' }] }, /no agent to follow here\.(?! It is not)/)
  })
  await t.test('and says nothing beside a line', () => both({ items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a' }], chats: [{ id: 'a' }] }, p => assert.doesNotMatch(p.cards, /class="alone"/)))
})

test('a bot that waits for the owner in its own chat is not said to rest', async () => {
  for (const [state, what] of [['blocked', 'permission'], ['waiting', 'answer']]) {
    await both({ items: [item(1)], chats: [{ id: 'h', home: 'b1', state }] }, p => { assert.match(cardOf(p, 1), new RegExp(`Garden bot is waiting for your ${what} in its own chat\\.`)); assert.doesNotMatch(p.cards, /not working right now/) })
    await both({ chats: [{ id: 'h', home: 'b1', state }] }, p => assert.match(words(p.cards), new RegExp(`Garden bot is waiting for your ${what}`)))
  }
})

test('what the bot wrote is shown also when it gave no options', async () => {
  await both({ items: [item(1, 'needs_you', { ask: { text: 'Please look at the draft and tell me' } })] }, p => { assert.match(cardOf(p, 1), /Please look at the draft and tell me/); assert.doesNotMatch(p.cards, /did not write what to decide/) })
  assert.match(words((await shows(world({ items: [item(1, 'needs_you', { ask: { text: 'Please look at the draft' } })] }), { open: 1 })).detail), /Please look at the draft/)
  await both({ items: [item(1, 'needs_you', { ask: { text: 'Long words' }, card: ['等你：Pick a colour'] })] }, p => assert.match(cardOf(p, 1), /Pick a colour/))
  await both({ items: [item(1, 'needs_you')] }, p => assert.match(cardOf(p, 1), /did not write what to decide/))
})

test('an agent that waits for an answer is not said to wait for permission', async () => {
  for (const [state, line, other] of [['waiting', 'Waiting for your answer', /permission/], ['blocked', 'Waiting for your permission', /your answer/]]) {
    const spec = { items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a', title: 'Plant' }], chats: [{ id: 'a', state, title: 'Plant' }] }
    await both(spec, p => { assert.equal(columnOf(p, 1), 'you'); assert.match(cardOf(p, 1), new RegExp(line)); assert.doesNotMatch(cardOf(p, 1), other) })
    assert.doesNotMatch(words((await shows(world(structuredClone(spec)), { open: 1, folds: { det: true } })).detail), other)
    await both({ ...spec, items: [] }, p => assert.match(words(p.cards), new RegExp(line)))
  }
})

test('a second card of one agent says it is being done only while that agent works', async () => {
  const of = chat => ({ items: [item(1), item(2)], workers: [{ id: 'a1', item: [1, 2], chat: 'a' }], chats: [{ id: 'a', ...chat }] })
  await says(of({}), /Being done in #1/, 2)
  for (const chat of [{ state: 'blocked' }, { state: 'done', end: 'success' }, { state: 'done', end: 'failure', since: NOW - HOUR }]) {
    await both(of(chat), p => { assert.match(cardOf(p, 2), /Its agent is on #1/); assert.doesNotMatch(p.cards, /Being done/) })
    assert.doesNotMatch(words((await shows(world(of(chat)), { open: 2 })).detail), /Being done/)
  }
})

test('what an old list shows can still be opened after a read failed', async () => {
  const w = world({ items: [item(1)], workers: [{ id: 'a1', item: 1, chat: 'a' }], chats: [{ id: 'a' }] }), b = boardOf(w)
  assert.equal(b.agent('a1'), undefined)
  assert.equal((await b.refresh()).ok, true)
  w.fail = a => a[0] === 'worktree' ? 'Orca is busy' : null
  assert.equal((await b.refresh()).ok, false)
  assert.equal(b.agent('a1')?.id, 'a1')
  assert.equal(b.shown(1)?.n, 1)
  assert.equal(b.card(1), undefined, 'nothing is answered or archived by an old list')
})

test('a wait note that begins with a mark is not an empty place', () => says({ items: [item(1, 'waiting', { wait: '；the seeds arrive' })] }, /the seeds arrive/))

test('a card without a priority can be given one', async () => {
  const of = card => shows(world({ items: [item(1, 'planned', card && { card })] }), { open: 1, folds: { det: true } })
  const none = (await of()).detail, set = (await of(['Priority: Low'])).detail
  assert.match(none, /<select data-level="1" data-is=""[^>]*><option value="" disabled selected>Not set/)
  assert.doesNotMatch(none, /Let the bot decide/)
  assert.match(set, /data-is="低"/)
  assert.doesNotMatch(set, />Not set</)
})
