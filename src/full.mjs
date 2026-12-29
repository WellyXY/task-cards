// Opens the board as a wide tab. Orca shows a plugin's page in a tab only for a file, and the tab is named
// after it, so there is one small file, in a folder of its own: Orca lists that folder as a workspace, and
// a file put in one of his projects could end up in a commit. That row is hidden from the sidebar once.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { why } from './store.mjs'

export const NAME = 'Task cards'
/** The key this copy is installed under: `local.` from a folder, else the owner of its repository. Orca keeps a plugin in a folder named after its key. */
export const keyOf = (here = fileURLToPath(import.meta.url)) => here.split(/[\\/]/).findLast(x => /^[\w-]+\.task-cards$/.test(x)) ?? 'local.task-cards'

export const full = ({ o, dir, back = async () => {}, show = async () => {}, log = () => {}, key = keyOf() }) => {
  const folder = path.join(dir, NAME), file = path.join(folder, `${NAME}.taskboard`), done = path.join(dir, 'board-row'), came = path.join(dir, 'board-from')
  const real = f => { try { return fs.realpathSync(f) } catch { return f } }
  // `board-row` names the project that was hidden. When he shows it again it stays; only a new one, made
  // after he removed it, is hidden again. The name is written first, so that nothing is ever hidden twice.
  const tidy = async () => {
    const r = await o.ask(['repo', 'list'], 4e3)
    if (!r?.ok) throw new Error(r?.error?.message ?? 'Orca did not answer')
    const mine = r.result.repos?.find(x => (x.executionHostId ?? 'local') === 'local' && !x.connectionId && real(x.path) === real(folder))
    if (!mine) return
    let was = null
    try { was = fs.readFileSync(done, 'utf8') } catch (e) { if (e.code !== 'ENOENT') throw e }
    if (was === mine.id) return
    fs.writeFileSync(done, mine.id, { mode: 0o600 })
    if (mine.hiddenAt) return
    const hid = await o.ask(['repo', 'hide', '--repo', `id:${mine.id}`, '--host', 'local'], 4e3)
    if (!hid?.ok) { fs.rmSync(done, { force: true }); throw new Error(hid?.error?.message ?? 'Orca did not answer') }
  }
  // The workspace he is in, and whether it is one of the board's own: earlier versions had theirs beside this one.
  const now = async () => {
    const x = (await o.ask(['worktree', 'ps', '--limit', '1000'], 2e3))?.result?.worktrees?.find(w => w.isActive)
    return x && { id: x.worktreeId, ours: real(x.path).startsWith(real(dir) + path.sep) }
  }
  let can = false, asking = null
  return {
    file,
    /** Whether this Orca can open a file in a plugin's page; asked until it says yes. */
    able: () => can || (asking ??= o.opens().then(yes => { can = yes; asking = null; return yes })),
    open: async () => {
      try {
        fs.mkdirSync(folder, { recursive: true, mode: 0o700 })
        try { fs.writeFileSync(file, 'This file only opens Task cards in Orca. There is no data in it.\n', { flag: 'wx', mode: 0o600 }) } catch (e) { if (e.code !== 'EEXIST') throw e }
        // Where he comes from is kept on disk: Orca forgets the way back when it restarts.
        try { const x = await now(); if (x && !x.ours) fs.writeFileSync(came, x.id, { mode: 0o600 }) } catch (e) { log(`The way back was not noted: ${why(e)}`) }
        await o.call('Open Task cards', null, 'plugin', 'open', key, '--editor', file)
      } catch (e) { return { ok: false, error: why(e) } }
      try { await tidy() } catch (e) { log(`The row in the sidebar was not hidden: ${why(e)}`) } // the board is open all the same
      return { ok: true }
    },
    /** Back to the side panel. The page stands in a workspace of its own, so first back to the one he came from. */
    shut: async () => {
      const lost = e => log(`No way back to the workspace: ${why(e)}`) // the side panel opens all the same, beside the page
      try { await back() } catch (e) { lost(e) }
      try { if ((await now())?.ours) await show(fs.readFileSync(came, 'utf8')) } catch (e) { lost(e) } // there was no way back, or it led to another board
      try { await o.call('Open the side panel', null, 'plugin', 'open', key, '--panel', 'cards') } catch (e) { return { ok: false, error: why(e) } }
      return { ok: true }
    }
  }
}
