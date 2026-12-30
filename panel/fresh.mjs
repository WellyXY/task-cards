// When the list was last read, with a button that reads it now. It stands in an element of its own, made here.
// There is no timer here: app.mjs draws them with everything else, and once a second with the running times.
import { ran } from './view.mjs'

/** `read` is when the last good read began: what he sees was true then. */
export const says = (read, now, busy) => busy ? 'Reading…' : !read ? 'Not read yet' : now - read < 5e3 ? 'Updated just now' : `Updated ${ran(now - read)} ago`

const make = (tag, props, ...inside) => { const x = Object.assign(document.createElement(tag), props); x.append(...inside); return x }

/** `again` reads anew. While that goes on `s.anew` is true. */
export const freshness = ({ s, again }) => {
  const words = make('span'), button = make('button', { type: 'button', title: 'Refresh now', ariaLabel: 'Refresh now', innerHTML: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v3h-3"/></svg>' })
  document.querySelector('header').append(make('div', { id: 'fresh' }, words, button))
  button.addEventListener('click', () => { if (!s.anew) void again() })
  return () => {
    const busy = !!s.anew || !s.board, text = says((s.board?.ok ? s.board : s.seen)?.at, Date.now(), busy)
    if (words.textContent !== text) words.textContent = text
    if (button.ariaDisabled !== String(busy)) button.ariaDisabled = String(busy) // not `disabled`, which would take the keyboard from it
  }
}
