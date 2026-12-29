// The tasks the owner put away from the list. archive.json in the plugin's own folder: { "<item>": { at, from } }, `from` is the section it was in.
// It only hides a card here: Orca is never told, so the item, its status and whatever wakes its bot stay as they are.
import fs from 'node:fs'
import path from 'node:path'
import { adapt, columnOf, mayArchive } from '../panel/adapt.mjs'
import { why } from './store.mjs'

const REFUSED = { you: 'It needs you', do: 'It is in progress' }
/** The section a card stands in, by the page's own rule, so that what is archived and what he sees never disagree. */
const asShown = c => adapt({ at: 0, cards: [c], loose: { agents: [], past: 0 } }, 0).tasks[0], sectionOf = c => columnOf(asShown(c))

export const archive = ({ dir, card, now = Date.now, log = () => {} }) => {
  const file = path.join(dir, 'archive.json')
  const read = () => {
    let text
    try { text = fs.readFileSync(file, 'utf8') } catch (e) { if (e.code === 'ENOENT') return {}; throw e }
    const all = JSON.parse(text)
    if (!all || typeof all !== 'object' || Array.isArray(all) || Object.values(all).some(x => !Number.isFinite(x?.at))) throw new SyntaxError('there is no archive in it')
    return all
  }
  const write = all => { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); fs.writeFileSync(file + '.new', JSON.stringify(all, null, 1) + '\n', { mode: 0o600 }); fs.renameSync(file + '.new', file) }
  /** Changes it. A file that is not an archive is set aside first, never written over. */
  const change = edit => {
    let all
    try { all = read() } catch (e) { if (!(e instanceof SyntaxError)) throw e; fs.renameSync(file, `${file}.broken-${now()}`); all = {} }
    edit(all); write(all)
  }
  const failed = e => ({ ok: false, error: why(e) })
  return {
    /** Puts away those it may; `not` says why the others stay. */
    put: ns => {
      const at = now(), done = [], not = [], add = {}
      for (const n of ns) {
        const c = card(n), k = c && sectionOf(c)
        if (!c || !mayArchive(asShown(c))) not.push({ n, error: !c ? 'It cannot be read now' : c.agents.some(a => a.run && a.by !== 'guess') && k !== 'you' ? 'An agent is on it' : REFUSED[k] })
        else { add[n] = { at, from: k }; done.push(n) }
      }
      try { if (done.length) change(all => Object.assign(all, add)) } catch (e) { return failed(e) }
      return { ok: true, at, done, not }
    },
    back: ns => { try { change(all => { for (const n of ns) delete all[n] }); return { ok: true } } catch (e) { return failed(e) } },
    /** The board with `archived` (when) on each card that is put away. One that went on to another open section since comes back by itself, for good.
     *  When the archive cannot be read, nothing is hidden and a note says why. `items` is every item, also those the board had no room for. */
    mark: (s, items) => {
      if (!s.ok) return s
      let all
      try { all = read() } catch (e) { return { ...s, notes: [`The archive could not be read, so every task is shown: ${why(e)}`, ...s.notes ?? []] } }
      if (!Object.keys(all).length) return s
      const back = s.cards.filter(c => { const x = all[c.n], k = x && sectionOf(c); return x && k !== 'done' && k !== x.from }).map(c => c.n)
      // Shown even when that could not be written; the next read tries again.
      if (back.length) { for (const n of back) delete all[n]; try { change(l => { for (const n of back) delete l[n] }) } catch (e) { log(`archive: ${why(e)}`) } }
      const shown = new Set(s.cards.map(c => c.n)), more = items.filter(i => all[i.n] && !shown.has(i.n)).length
      return { ...s, cards: s.cards.map(c => all[c.n] ? { ...c, archived: all[c.n].at } : c), hidden: Math.max(0, (s.hidden ?? 0) - more), archivedMore: more }
    }
  }
}
