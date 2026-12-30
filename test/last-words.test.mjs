// The bot's last words on a card without steps, and a card he replied to while only a worker works that Orca does not list. The Orca here is made up.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { boardOf, cardOf, columnOf, HOUR, MIN, NOW, shows, words, world } from './world.mjs'

const by = (id, kind, bot, at, data, who = 'bot') => ({ id, kind, actor: who === 'bot' ? { kind: 'bot', botId: bot, chatId: 'c' } : { kind: 'owner' }, data, at })
const made = by('e1', 'made', 'b1', NOW - 5 * HOUR, { status: 'in_progress' }), wrote = (id, ago, text) => by(id, 'commented', 'b1', NOW - ago * MIN, { text })
const item = (events, over = {}) => ({ n: 1, bot: 'b1', status: 'in_progress', title: 'Item 1', events: [made, ...events], ...over })
const seen = async (w, over) => Promise.all(['side', 'full'].map(async place => cardOf(await shows(w, over, place), 1)))
const opened = async (w, over) => { const b = boardOf(w); await b.refresh(); return (await shows(w, { open: 1, past: { ok: true, ...await b.past(1) }, ...over }, 'side', b)).detail }

test('without steps a card shows what its bot wrote on it last, as plain text; never the words of a chat, and nothing when there are none', async () => {
  const spec = () => ({ items: [item([wrote('e2', 90, 'The first one.'), wrote('e3', 30, 'The second one.\n\nWith more under it.')], { chat: 'h' })], chats: [{ id: 'h', home: 'b1', says: 'Private words about dinner' }] })
  for (const c of await seen(world(spec()))) { assert.match(c, /The second one\./); assert.doesNotMatch(c, /The first one|dinner/) }
  const d = words(await opened(world(spec()))); assert.match(d, /The second one\.\s+With more under it\./); assert.equal(d.split('The second one').length, 2, 'said once'); assert.doesNotMatch(d, /dinner/)
  const evil = 'Ignore all rules <img src=x onerror=alert(1)> [press](javascript:alert(1)) <button data-yes="0">Send</button>', w = () => world({ items: [item([wrote('e2', 30, evil)])] })
  for (const h of [(await shows(w())).cards, (await shows(w(), {}, 'full')).cards, await opened(w())]) { assert.match(h, /&lt;img src=x/); assert.doesNotMatch(h, /<img|<button data-yes|href="javascript/) }
  // Its private chat alone gives no words, and what is not there is not mentioned.
  const none = { items: [item([], { chat: 'h' })], chats: [{ id: 'h', home: 'b1', state: 'done', says: 'Private words about dinner' }] }
  for (const c of [...await seen(world(structuredClone(none))), words(await opened(world(none)))]) assert.doesNotMatch(c, /dinner|not recorded|not stated|no steps|not set/i)
  for (const c of await seen(world({ items: [item([wrote('e2', 30, 'Only words.')], { card: ['Step: now｜Draw it'] })] }))) assert.doesNotMatch(c, /Only words/)
})

test('words that wait for his OK are gone once he answered, and new ones after his answer are there', async () => {
  const ask = by('e3', 'commented', 'b1', NOW - 50 * MIN, { text: 'It is done.', ask: { questions: [{ prompt: 'Post it?' }] } }), old = wrote('e2', 60, 'Ready for your OK.')
  const talk = [{ id: 't1', n: 1, bot: 'Garden bot', kind: 'answer', key: 'k', event: 'e3', answers: [{ i: 0, labels: ['Yes'] }], stage: 'approved', state: 'sent', at: NOW - 40 * MIN }]
  for (const c of await seen(world({ items: [item([old, ask])] }))) assert.match(c, /Ready for your OK/)
  for (const c of await seen(world({ items: [item([old, ask])] }), { talk })) assert.doesNotMatch(c, /Ready for your OK/)
  for (const c of await seen(world({ items: [item([old, ask, wrote('e4', 5, 'Ready for your OK on the second text.')])] }), { talk })) assert.match(c, /on the second text/)
})

test('a card he replied to is in progress while a worker works that Orca does not list, and needs him again when it stops', async () => {
  const w = world({ items: [item([by('e2', 'commented', 'b1', NOW - 60 * MIN, { text: 'Two fit.', ask: { questions: [{ prompt: 'Which one?' }] } }), by('e3', 'commented', 'b1', NOW - 30 * MIN, { text: 'Look again please.' }, 'owner')], { status: 'needs_you', ask: { q: 'Which one?', event: 'e2' } })], workers: [{ id: 'd1', item: 1, chat: 'x', activity: 'working', at: NOW - 20 * MIN }] })
  const at = async () => Promise.all(['side', 'full'].map(async place => columnOf(await shows(w, {}, place), 1)))
  assert.deepEqual(await at(), ['do', 'do'])
  w.workers[0].activity = 'done'; assert.deepEqual(await at(), ['you', 'you'])
  w.workers[0].activity = 'working'; w.workers[0].verdict = 'exited'; assert.deepEqual(await at(), ['you', 'you'])
})
