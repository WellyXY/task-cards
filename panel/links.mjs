// The links to what a task made: on the opened card right under its name, and as a small sign on a row of Done. No DOM.
// The real site always stands beside the name, whole: a name is a bot's word and may say anything. app.mjs opens it (`data-web`), only by his press.
import { cut, e, hl } from './view.mjs'

const OUT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4h6v6M12 4l-8 8"/></svg>', FEW = 3
const age = x => x.age ? `<small>${e(x.age)}</small>` : ''
/** Named, or by its site when nobody named it. */
const one = (x, s, main) => `<button class="${main ? 'lk main' : 'lk'}" data-web="${e(x.url)}" title="${e(cut(x.url, 500))}">${x.name ? `<bdi class="n">${hl(x.name, s.q)}</bdi>${age(x)}<span class="at">${e(x.site)}</span>` : `<bdi class="n at">${e(x.site)}</bdi>${age(x)}`}${OUT}</button>`
/** What stands at the top: all that is not called old, or the first when everything is. The old ones wait in Details, so that he does not open the wrong one. */
const current = t => { const l = t.links ?? [], now = l.filter(x => !x.old); return now.length ? now : l.slice(0, 1) }
export const links = (t, s) => {
  const l = current(t), to = s.more?.links ?? FEW
  return l.length ? `<div class="o-links">${l.slice(0, to).map(x => one(x, s, true)).join('')}${l.length > to ? `<button class="o-all" data-more="links" data-to="${l.length}">Show all ${l.length} links</button>` : ''}</div>` : ''
}
export const older = (t, s) => { const now = current(t); return (t.links ?? []).filter(x => !now.includes(x)).map(x => `<div>${one(x, s)}</div>`).join('') }
export const sign = t => { const x = t.links?.[0], says = x && e(`Open ${x.name ? `${x.name} (${x.site})` : x.site}`); return x ? `<button class="lk-sign" data-web="${e(x.url)}" title="${says}" aria-label="${says}">${OUT}</button>` : '' }
