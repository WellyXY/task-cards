// The links to what a task made, for the top of the opened card. Only what somebody wrote down as such: the card's 成品 lines; without one, the
// links above the card's mark and what is attached to the item. Never from comments, reports, a quoted text or a text for the public.
import { PUBLIC } from './fields.mjs'

const MOST = 20, NEW = /^(?:最新版?|新版?|new(?:est)?\b)/i, OLD = /^(?:舊版?|old\b|previous\b)|舊版|\bold version\b/i
const BRACKETED = /\[((?:\\.|[^[\]\\\n])*)\]\(\s*<?(https:\/\/(?:[^\s()<>]|\([^\s()]*\))+)>?(?:\s+["'][^\n]*?["'])?\s*\)/.source, BARE = /https:\/\/[^\s<>"'`|｜（）「」『』，。；：、！？]+/.source
const ANY = () => new RegExp(`${BRACKETED}|(${BARE})`, 'gi')

/** The address as the browser will read it, and where that is; null for all but plain https. A name and password before the site only disguise it. */
const goes = u => { try { const x = new URL(u); return u.length <= 2000 && x.protocol === 'https:' && !x.username && !x.password && x.hostname ? { url: x.href, site: x.host.replace(/^www\./, '') } : null } catch { return null } }
/** An address in a sentence does not end with the sign that ends the sentence. */
const bare = u => { u = u.replace(/[.,;:!?*_~]+$/, ''); while (u.endsWith(')') && u.split(')').length > u.split('(').length) u = u.slice(0, -1); return u }
const clean = s => String(s ?? '').replace(/\\([!-/:-@[-`{-~])/g, '$1').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim()
// A name that is an address itself says nothing, and may say another one than where it goes.
const named = s => { s = clean(s); return s && !/^(?:https?:\/\/|www\.)/i.test(s) ? [...s].slice(0, 120).join('') : null }
const found = line => [...line.matchAll(ANY())].flatMap(m => { const to = goes(m[2] ?? bare(m[3])); return to ? [{ ...to, name: named(m[1]), at: m.index }] : [] })

/** "名稱｜https…" as the card has it; a link in brackets, or only the address, is understood too. */
export const made = line => found(line).slice(0, 1).map(({ at, ...x }) => ({ ...x, name: x.name ?? named(line.slice(0, at).replace(/[｜|：:\s]+$/, '')), age: null })).map(x => ({ ...x, old: OLD.test(x.name ?? '') }))

/** What stands above the card's mark, the new before the old. What is quoted, in a block of its own or for the public is a text, not a result. */
export const above = about => {
  const out = []
  let block = false
  for (const l of String(about ?? '').split('\n')) {
    if (/<!-- card -->/.test(l) && !/^[ \t]*>/.test(l) || PUBLIC.test(l)) break
    if (/^[ \t]*(?:```|~~~)/.test(l)) { block = !block; continue }
    if (block || /^[ \t]*>/.test(l)) continue
    const start = l.replace(/^[\s#*•\-+]+/, ''), says = (NEW.exec(start) ?? OLD.exec(start))?.[0], old = OLD.test(start)
    // The word stands beside the name, unless the name says it already.
    for (const { at, ...x } of found(l)) out.push({ ...x, age: says && !x.name?.toLowerCase().includes(says[0].toLowerCase()) ? says : null, old: old || OLD.test(x.name ?? '') })
  }
  return out
}

/** What is attached in Orca: a pull request by its page, or by its number when Orca has not looked it up, and any other address. */
const attached = links => links.flatMap(l => {
  const [, repo, n] = /^([\w.-]+\/[\w.-]+)#(\d+)$/.exec(l.ref ?? '') ?? [], to = goes(l.kind === 'pr' ? l.url ?? (repo ? `https://github.com/${repo}/pull/${n}` : '') : l.kind === 'url' ? l.ref ?? '' : '')
  return to ? [{ ...to, name: l.kind === 'pr' ? [n ? `Pull request #${n}` : 'Pull request', clean(l.name)].filter(Boolean).join(': ').slice(0, 120) : named(l.name), age: null, old: false }] : []
})

/** Every address once: the main one first, and what is called old (`old`) after all others. */
export const linksOf = (i, written = []) => {
  const all = written.length ? written : [...above(i.about), ...attached(i.links).sort((a, b) => !a.name - !b.name)]
  return all.filter((x, k) => all.findIndex(y => y.url === x.url) === k).sort((a, b) => a.old - b.old).slice(0, MOST)
}
