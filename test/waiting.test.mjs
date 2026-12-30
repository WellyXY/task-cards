// A card in Waiting: what stands in it and in which order, and that nothing stands for what nobody wrote.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { row } from '../panel/rows.mjs'

const NOW = 1.8e12
const m = (from = null) => ({ now: NOW, board: { bots: [{ id: 'b1', name: 'Garden bot' }] }, goals: null, answers: [], moved: () => !!from, from: () => from })
const task = x => ({ n: 7, title: 'Winter version', short: null, name: null, bot: 'Garden bot', botId: 'b1', status: 'waiting', state: 'wait', agents: [], handedTo: [], elsewhere: [], priority: '中', priorityBy: 'none', todo: null, waits: null, waitingFor: null, ...x })
const html = (x, from) => row(task(x), m(from), {})
const words = h => h.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

test('title, what it waits for with its time, what is left, then bot, number, priority and who has it', () => {
  const h = html({ priority: '高', priorityBy: 'bot', todo: 'Check **every** link', waits: { who: 'The store review', when: 'Thursday' }, handedTo: [{ n: 9, bot: 'Notes bot', working: 0, on: false, status: 'waiting' }] })
  assert.match(words(h), /^Winter version ?Waiting for The store review · Thursday ?Still to do: Check every link ?Priority: High ?Garden bot ?#7 With Notes bot · Waiting$/)
  assert.match(h, /title="The store review · Thursday"/); assert.match(h, /title="Check every link"/)
  assert.match(h, /<div class="last">.*class="hand".*<\/div><\/div>$/, 'who has it stands in the last line')
})
test('only a title: no label, no chip, no empty line', () => {
  const h = html({})
  assert.equal(words(h).replace(/ /g, ''), 'Winterversion' + 'Gardenbot#7'); assert.doesNotMatch(h, /class="(?:for|todo|pr)|Not set/)
})
test('one of the two texts, or only a time', () => {
  assert.doesNotMatch(html({ todo: 'Order two more' }), /Waiting for/); assert.doesNotMatch(html({ waits: { who: 'Mia', when: null } }), /Still to do| · /)
  assert.match(words(html({ waits: { who: null, when: 'Friday' } })), /Waiting for Friday/)
})
test('what became of his own answer is a sentence of its own, and a moved card says from where', () => {
  const h = words(html({ unheard: 'Approved. No update from the bot yet.', waits: { who: 'your OK', when: null } }, 'Notes bot'))
  assert.match(h, /Approved\. No update from the bot yet\. ?Moved from Notes bot/); assert.doesNotMatch(h, /Waiting for|your OK/)
})
