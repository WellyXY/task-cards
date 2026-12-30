// What a bot does in its own chat, which no agent line can show: a bot that is at work or waits for him and has no open item, and a card in progress with no agent on it. No DOM.
import { columnOf } from './adapt.mjs'
import { cut, e, face, runTime } from './view.mjs'

/** The bots at work with no open item, for the In progress column. With a filter only the bot he looks for: they have no stage, priority or goal. */
export const itemless = (board, f = {}) => f?.goal || f?.stage || f?.priority ? [] : (board.busy ?? []).filter(b => b.itemless && (!f?.bot || f.bot === b.bot)).map(b => ({ b }))
/** Not a task, so it is not counted as a card. A press opens the bot's chat. */
export const busy = (l, m) => l.map(({ b }) => {
  const time = runTime({ run: 'working', since: b.since }, m)
  return `<div class="card nocard busy" data-a="${e(b.chat)}"><button class="nm" data-open="${e(b.chat)}" title="Open its chat in Orca"><b>${e(cut(b.bot, 80))} ${b.asks ? ASKS[b.asks] : 'is working, no item opened yet'}</b></button><p class="who">${face(m, b.botId)}<span class="el">In its own chat</span>${!b.asks && time ? `<i>${time}</i>` : ''}</p></div>`
}).join('')
/** What its own chat waits for, when that is him. */
const ASKS = { permission: 'is waiting for your permission', answer: 'is waiting for your answer' }
const LAST = { done: 'handed in its work', failed: 'did not finish', stopped: 'was stopped' }
/** Why a card in progress has no agent line, for every case in which there is none; only what Orca says is claimed. That the bot rests is said
 *  only when none of its chats is at work: Orca does not say which card a chat is on. */
export const alone = (t, m) => {
  if (columnOf(t) !== 'do' || t.handed || t.agents.some(a => a.run) || t.elsewhere.length || t.handedTo.length || !t.agents.length && t.status !== 'in_progress') return ''
  const bot = e(cut(t.bot, 40)), own = m.busy.find(b => b.botId === t.botId), asks = own?.asks ? ` ${bot} ${ASKS[own.asks]} in its own chat.` : '', says = x => `<p class="alone">${x}${asks}</p>`
  if (t.agents.length) return says(t.agents.some(a => a.aside) ? 'Its agent has another job in the same chat. It is shown there, under No card.' : t.agents.some(a => a.since && m.now - a.since < 12e4) ? 'An agent has just been put on it.' : 'An agent is on it, but Orca does not show its chat.')
  if (t.unlisted) return says('An agent is linked to it, but Orca does not list that agent here.')
  const sent = m.loose.agents.filter(a => a.run && a.from === t.bot).length
  if (sent) return says(`No agent is linked to it. ${sent === 1 ? 'One' : sent} that ${bot} sent ${sent === 1 ? 'is' : 'are'} under No card.`)
  if (t.past) return says(`No agent is on it now.${own ? own.asks ? '' : ` ${bot} is working in its own chat.` : t.last?.by === 'link' && LAST[t.last.state] ? ` The last one ${LAST[t.last.state]}.` : ''}`)
  return says(`${bot} does this in its own chat, so there is no agent to follow here.${own ? '' : ' It is not working right now.'}`)
}
