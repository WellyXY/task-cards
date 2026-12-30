// The line on a card whose work another bot has: who, and how many of its agents work on it now. No ring and no time, those agents are counted on the other card. No DOM.
import { HOW } from './adapt.mjs'
import { cut, e, many } from './view.mjs'

const STANDS = { needs_you: 'Needs you', waiting: 'Waiting', done: 'Done', canceled: 'Dropped' }
/** "working" only when somebody is. What waits for him is said also while others work, but not of a card that stands in In progress; one that waits and has agents on it does not wait. */
const says = (h, m) => {
  const how = [h.working && `${many(h.working, 'agent')} working`, !h.working && h.paused && HOW.paused, h.on && h.status === 'waiting' || h.status === 'needs_you' && m.tasks.find(t => t.n === h.n)?.handed ? '' : STANDS[h.status]].filter(Boolean).join(' · ')
  return `With <b>${e(cut(h.bot, 40))}</b>${how && ` · ${how}`}`
}
export const hands = (t, m) => t.handedTo.map(h => `<p class="hand">${h.n === null ? `<span>${says(h, m)}</span>` : `<button data-card="${h.n}" title="Open #${h.n}">${says(h, m)}</button>`}</p>`).join('')
