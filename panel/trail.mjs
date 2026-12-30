// Steps for a card whose bot wrote none: what Orca recorded (src/trail.mjs), the newest rows and how it stands now. No DOM.
import { ANSWER, closed, columnOf, HOW } from './adapt.mjs'
import { cut, e, hl, note, plain, sign as mark, TICK } from './view.mjs'

const SHOWN = 5, z = n => String(n).padStart(2, '0'), vh = s => `<span class="vh">${s}</span>`
/** Only the hour when it was today, as on the cards. */
const when = (ms, now) => {
  if (!ms) return ''
  const d = new Date(ms), at = `${z(d.getHours())}:${z(d.getMinutes())}`
  return `<time datetime="${d.toISOString()}">${d.toDateString() === new Date(now).toDateString() ? at : `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}, ${at}`}</time>`
}
const STATUS = { planned: 'Not started', in_progress: 'In progress', waiting: 'Waiting', needs_you: 'Needs you', done: 'Done', canceled: 'Dropped' }, SHUT = ['done', 'canceled']
const waits = text => text ? `Waiting for ${(text.split(/[；;]/).map(x => x.trim()).find(Boolean) ?? text).replace(/^\s*等\s*(?=.)/, '')}` : 'Waiting'
const status = x => SHUT.includes(x.to) ? `${STATUS[x.to]}${x.text ? `: ${x.text}` : ''}` : SHUT.includes(x.from) ? 'Reopened' : x.to === 'waiting' ? waits(x.text) : STATUS[x.to] ?? x.to
/** What a row says. Null for a kind this panel does not know: it is left out. */
const SAYS = { made: () => 'Created', status, moved: x => `Moved to ${x.text}`, asked: x => `Asked you: ${x.text}`, answer: x => `You answered: ${x.text}`, said: x => `You said: ${x.text}`, wrote: (x, t) => `${cut(t.bot, 40)}: ${x.text}`, agent: x => x.text || 'Agent without a name' }
// view.mjs and this file use each other, so its sign is asked for only when a row is drawn.
const AGENT = { run: ['<i class="mark run"></i>', 'Running'], done: [null, 'Finished'], back: ['<i></i>', 'Sent back'] }
const BAD = ['stopped', 'problem']
const wide = s => [...s].reduce((n, c) => n + (c > '\u2e80' ? 2 : 1), 0)

const row = (t, m, s) => x => {
  const [own, state] = x.k === 'agent' ? AGENT[x.is] ?? (HOW[x.is] ? [mark(x.is, x.taken), ''] : AGENT.back) : [x.k === 'status' && x.to === 'done' ? null : '<i></i>', ''], sign = own ?? TICK
  const text = plain(SAYS[x.k](x, t)), under = (x.answer ? ANSWER : HOW[x.is]) ?? (x.is === 'back' && x.why ? `Sent back: ${plain(x.why)}` : '')
  const key = `tr-${x.at}-${x.k}`, on = !!s.folds?.[key], body = `<span class="tx">${state && vh(`${state}: `)}${hl(text, s.q)}</span>${under ? `<span class="un${BAD.includes(x.is) && !x.taken ? ' red' : ''}">${hl(under, s.q)}</span>` : ''}`
  const long = Math.max(wide(text), wide(under)) > 56 // about two lines at the narrowest; a shorter one is never cut
  return `<li class="${x.is ?? (sign === TICK ? 'done' : 'dot')}${on ? ' open' : ''}"><span class="m">${sign}</span>${long ? `<button class="w" data-fold="${key}" data-on="${on ? '' : 1}" aria-expanded="${on}">${body}</button>` : `<span class="w">${body}</span>`}${when(x.at, m.now)}</li>`
}

/** ['steps', 'Steps', html]. `says`: the one sentence of the card now. Until the records are read only the last row is there.
 *  `words`: what the bot said last, { text, at }. It goes first, whole, and is then no row of its own. */
export const trail = (t, m, s, says, words = null) => {
  const got = s.past?.ok ? s.past.trail : null, rows = (got?.rows ?? []).filter(x => SAYS[x.k] && !(words && x.k === 'wrote' && x.at === words.at)), over = closed(t), end = got?.end
  const now = t.status === 'in_progress' && columnOf(t) === 'do' && !t.agents.some(a => a.stuck)
  // An agent that runs has its own row; the last one does not repeat its name, nor the wait or the state just above it.
  const own = says && rows.some(x => (x.is === 'run' || HOW[x.is] && !BAD.includes(x.is)) && plain(x.text) === says) ? '' : says
  const tail = rows.at(-1), same = !over && !t.now && !t.unheard && tail?.k === 'status' && tail.to === t.status && !SHUT.includes(tail.from)
  const asks = !over && !own && t.status === 'needs_you' && tail?.k === 'asked' // the question itself is how it stands
  const text = asks ? plain(tail.text) : over ? plain(end?.text ?? (got ? '' : t.result ?? t.closeNote?.trim().split('\n')[0])) || STATUS[t.status] : own || (same && t.status === 'waiting' ? plain(waits(tail.text)) : STATUS[t.status] ?? t.status)
  const at = over ? end?.at ?? t.closedAt : t.now ? t.nowAt : t.unheard ? null : got?.since
  const twice = same || asks || !!tail?.text && plain(tail.text) === text // said once, in the last row
  const before = twice ? rows.slice(0, -1) : rows, all = !!s.folds?.['tr-all'], hidden = Math.max(0, before.length - SHOWN), l = all ? before : before.slice(-SHOWN)
  const more = hidden ? `<button class="o-all" data-fold="tr-all" data-on="${all ? '' : 1}" aria-expanded="${all}">${all ? 'Show fewer' : `Show ${hidden} earlier`}</button>${all && got.more ? `<p class="s">${got.more} older not shown. Open in Orca to see them.</p>` : ''}` : ''
  const state = t.status === 'done' ? 'done' : now ? 'now' : 'later'
  const last = words ? `<div class="o-last"><p class="s">${e(cut(t.bot, 40))} ${when(words.at, m.now)}</p>${note(words.text, m, s.q)}</div>` : ''
  return ['steps', words ? 'Latest' : 'Steps', `${last}${more}<ul class="o-steps o-trail">${l.map(row(t, m, s)).join('')}<li class="${state} end"><span class="m">${state === 'done' ? TICK : '<i></i>'}</span><span class="w">${text === STATUS[t.status] ? '' : vh(`${STATUS[t.status] ?? 'Now'}: `)}${hl(cut(text, 600), s.q)}</span>${when(at, m.now)}</li></ul>`]
}
