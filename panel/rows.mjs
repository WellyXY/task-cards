// The cards of Waiting and the rows of Done, on both pages. No DOM.
// Every word is the bot's or Orca's own. What nobody wrote is not there: a level is never guessed, and what was only sent never looks accepted.
import { columnOf, COLUMNS, LEVELS } from './adapt.mjs'
import { hands } from './handed.mjs'
import { sign } from './links.mjs'
import { came, cut, e, lastWords, open, plain, who } from './view.mjs'

const STEP = 20
const LOOK = { 高: 'h', 中: 'm', 低: 'l' }
const tag = t => t.priorityBy === 'none' || !LOOK[t.priority] ? '' : `<span class="pr ${LOOK[t.priority]} tip" title="${t.byOwner ? 'Set by you' : 'Set by the bot'}"><span class="lab">Priority: </span>${LEVELS[t.priority]}</span>`
const text = (x, kind = '') => x ? `<p class="cut tip${kind}" title="${e(cut(plain(x), 1000))}">${e(cut(plain(x), 300))}</p>` : ''
/** What it is stands in front, in the same line of text; `more` follows it, and all of it is in the tip. */
const told = (kind, label, x, more = '') => x || more ? `<p class="${kind} cut tip" title="${e(cut(plain([x, more].filter(Boolean).join(' · ')), 1000))}"><span class="is">${label}</span> ${[x && e(cut(plain(x), 300)), more && `<span class="when">${e(cut(plain(more), 100))}</span>`].filter(Boolean).join('<span class="when">&nbsp;· </span>')}</p>` : ''
const date = (ms, now) => { const d = new Date(ms); return d.toDateString() === new Date(now).toDateString() ? 'today' : `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}` }

/** A card like one in progress: the task, what it waits for, what is left, and last whose it is, who has it now, and how much it matters.
 *  With neither of the two, what the bot said last. `unheard`: he answered and the bot has not written since, so what it says it waits for may be that answer. */
const waiting = (t, m, s) => `${open(t)}${t.unheard ? text(t.unheard, ' for') : told('for', 'Waiting for', t.waits?.who, t.waits?.when)}${told('todo', 'Still to do:', t.todo)}${t.waits || t.todo ? '' : text(lastWords(t, m, s)?.text)}${came(t, m)}<div class="last">${tag(t)}${who(t, m)} ${hands(t, m)}</div>`
/** Among the archived ones a task that is still open stands in the same row as the finished, and says so. */
export const isRow = t => !!t.archived || ['wait', 'done'].includes(columnOf(t))
export const row = (t, m, s) => {
  const k = columnOf(t), over = k === 'done' && !t.dropped
  const quiet = t.dropped ? 'Dropped' : !over ? COLUMNS[k] : t.result ? '' : [`Done ${date(t.at, m.now)}`, plain(m.goals?.tasks[t.n]?.outcome)].filter(Boolean).join('. ') // what came of a guess about a goal
  const body = () => `<div class="res">${k === 'done' ? sign(t) : ''}${quiet ? `<p class="none cut tip" title="${e(cut(quiet, 1000))}">${e(cut(quiet, 300))}</p>` : text(t.result)}${over ? text(t.outside, ' out') : ''}</div>`
  return `<div class="card${s.open === t.n ? ' open' : ''}${m.moved(t) ? ' moved' : ''}" data-t="${t.n}">${k === 'wait' && !t.archived ? waiting(t, m, s) : `${open(t)}${who(t, m)}${body()}${came(t, m)}`}</div>`
}
/** Beside the name of Waiting. */
export const heads = '<em class="sub">Not finished yet</em>'
/** The newest finished ones, and more of them by the press. */
export const some = (l, draw, s) => {
  const first = s.place === 'full' ? 10 : 6, n = Math.max(first, s.more?.finished ?? first), left = l.length - n
  const more = left > 0 ? `<button data-more="finished" data-to="${n + STEP}" data-left="${left}">Show ${Math.min(STEP, left)} more<svg class="v" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3"/></svg></button>` : '', fewer = n > first && l.length > first ? `<button data-more="finished" data-to="${first}" data-fewer>Show fewer</button>` : ''
  return l.slice(0, n).map(draw).join('') + (more || fewer ? `<div class="tail">${more}${fewer}</div>` : '')
}
