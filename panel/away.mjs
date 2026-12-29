// What he put away from the list (the designer's answer of 12-28): the button on a card, the way in under Done, the view itself, and the line with Undo. No DOM.
import { mayArchive } from './adapt.mjs'

const svg = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`
const BOX = svg('M2.5 3h11v3h-11zM3.5 6v7h9V6M6.5 8.7h3'), NEXT = svg('M6 3.5L10.5 8 6 12.5'), PREV = svg('M10 3.5L5.5 8l4.5 4.5')
/** Over the number of a card, which gives way to it under the mouse or the keyboard. */
export const swap = (t, ref) => t.archived ? `<i class="aw">${ref}<button class="aw-do" data-restore="${t.n}" aria-label="Restore task ${t.n}">Restore</button></i>`
  : mayArchive(t) ? `<i class="aw">${ref}<button class="aw-do" data-archive="${t.n}" title="Archive" aria-label="Archive task ${t.n}">${BOX}</button></i>` : `<i>${ref}</i>`
/** The same in the top bar of the opened card. */
export const top = t => t.archived ? `<button class="aw-top" data-restore="${t.n}">Restore</button>` : mayArchive(t) ? `<button class="aw-top" data-archive="${t.n}" title="Archive" aria-label="Archive">${BOX}<span>Archive</span></button>` : ''
/** At the heading of Done, for the finished ones in it; dropped ones are not among them. */
export const all = n => n ? `<button class="aw-all" data-archive-all title="Archive all done" aria-label="Archive all done">${BOX}<span>Archive all</span></button>` : ''
export const entry = n => n ? `<button class="aw-in" data-away="1">Archived ${n}${NEXT}</button>` : ''
export const view = (m, draw) => {
  const { away, awayMore } = m.shown, n = away.length + awayMore
  return `<section class="col done away" data-col="archived" aria-label="Archived"><div class="head"><button class="aw-back" data-away="">${PREV}Back</button><h2>Archived</h2><b>${n}</b></div><div class="list">${away.map(t => draw({ t })).join('')}${awayMore ? `<p class="empty">${awayMore} older not listed</p>` : ''}${n ? '' : '<p class="empty">No archived tasks like that.</p>'}</div></section>`
}
export const undo = n => `<span>${n > 1 ? `${n} archived` : 'Archived'}</span><button class="link" data-undo>Undo</button>`
