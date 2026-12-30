// The files attached to a task, on the opened card right under how it stands. No DOM.
// Only their names are here; app.mjs sends the id of one he presses (`data-file`), and the worker knows where it is (src/shown.mjs).
import { cut, e, hl, stamp } from './view.mjs'

const PAGE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2H4v12h8V4.5zM9.5 2v2.5H12"/></svg>', FEW = 3
/** Where this computer cannot open one from here, its name still stands. */
const one = (f, m, s, more = '') => { const says = `<bdi class="n">${hl(f.name, s.q)}</bdi>${more}${PAGE}`; return m.can.has('file.open') ? `<button class="lk main" data-file="${e(f.id)}" title="${e(cut(`Open ${f.name}`, 300))}">${says}</button>` : `<span class="lk main">${says}</span>` }
export const files = (t, m, s) => {
  const l = (t.files ?? []).filter(f => !f.old), to = s.more?.files ?? FEW
  return l.length ? `<div class="o-links o-files" role="group" aria-label="Attached files">${l.slice(0, to).map(f => one(f, m, s)).join('')}${l.length > to ? `<button class="o-all" data-more="files" data-to="${l.length}">Show all ${l.length} files</button>` : ''}</div>` : ''
}
/** A newer one of the same name stands above; these say from when they are. */
export const olderFiles = (t, m, s) => { const l = (t.files ?? []).filter(f => f.old); return l.length ? `<div class="o-links">${l.map(f => one(f, m, s, `<small>${stamp(f.at)}</small>`)).join('')}</div>` : '' }
