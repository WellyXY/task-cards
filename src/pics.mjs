// The pictures he pastes. A page may send at most 64 KB at once, so one comes in parts; it is put together here and kept as a file next
// to talk.json, and the message names that file: `orca agent send` takes words only, and a bot on this computer can open the file itself.
import fs from 'node:fs'
import path from 'node:path'
import { why } from './store.mjs'

export const MOST = 6, BIG = 4 * 2 ** 20, SMALL = 45e3
const PART = 60e3, PARTS = Math.ceil(BIG / 3e4), DAY = 864e5
const ID = /^p[a-z0-9]{8,24}$/, KEY = /^[a-z0-9]{6,40}$/, B64 = /^[A-Za-z0-9+/]+={0,2}$/
const no = error => ({ ok: false, error })
/** What it is by its own first bytes, never by its name. */
export const kindOf = b => b.length < 24 ? null : b.readUInt32BE(0) === 0x89504e47 && b.toString('latin1', 12, 16) === 'IHDR' ? 'png' : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg' : /^GIF8[79]a/.test(b.toString('latin1', 0, 6)) ? 'gif' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null

/** `used()`: the ids that are in what he said; those stay. null when that could not be read, and then all stay. */
export const pics = ({ dir, used = () => [], now = Date.now, log = () => {} }) => {
  const folder = path.join(dir, 'pictures'), coming = new Map()
  const names = () => { try { return fs.readdirSync(folder) } catch (e) { if (e.code === 'ENOENT') return []; throw e } }
  const find = id => { const f = typeof id === 'string' && ID.test(id) && names().find(f => f.startsWith(`${id}.`)); return f ? path.join(folder, f) : null }
  const wipe = id => { for (const f of names()) if (f.startsWith(`${id}.`) || f === `small-${id}.jpg`) fs.rmSync(path.join(folder, f), { force: true }) }
  const write = (name, data) => { fs.mkdirSync(folder, { recursive: true, mode: 0o700 }); const f = path.join(folder, name); fs.writeFileSync(`${f}.new`, data, { mode: 0o600 }); fs.renameSync(`${f}.new`, f) }
  /** What he pasted and never sent goes after a day, and so does one whose message is no longer kept. */
  const tidy = () => { try { const l = used(); if (!l) return; const stay = new Set(l); for (const f of names()) { const id = /^(?:small-)?(p[a-z0-9]+)\./.exec(f)?.[1]; if (id && !stay.has(id) && now() - fs.statSync(path.join(folder, f)).mtimeMs > DAY) fs.rmSync(path.join(folder, f), { force: true }) } } catch (e) { log(`pictures: ${e.message}`) } }
  return {
    tidy,
    /** One part of a picture; the last one gives its id. `small` comes with it: what the page shows of it later. */
    put: ({ key, at, of, data, small = null } = {}) => {
      if (!KEY.test(key ?? '') || !Number.isInteger(of) || of < 1 || of > PARTS || !Number.isInteger(at) || at < 0 || at >= of || typeof data !== 'string' || data.length > PART || !B64.test(data)) return no('The picture did not come through')
      for (const [k, c] of coming) if (now() - c.at > 6e5) coming.delete(k)
      const c = coming.get(key) ?? { parts: [], size: 0 }
      if (c.parts[at] === undefined) { c.parts[at] = Buffer.from(data, 'base64'); c.size += c.parts[at].length }
      c.at = now()
      if (c.size > BIG) { coming.delete(key); return no('The picture is too big') }
      coming.set(key, c)
      if (Object.keys(c.parts).length < of) return { ok: true }
      coming.delete(key)
      const all = Buffer.concat(c.parts), kind = kindOf(all), id = `p${now().toString(36)}${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}`
      if (!kind) return no('That is not a picture a bot can open')
      tidy()
      try { write(`${id}.${kind}`, all) } catch (e) { return no(`The picture could not be saved: ${why(e)}`) }
      return { ok: true, id }
    },
    /** The little one shown in the chat. Without it the chat only says that there was a picture. */
    small: ({ id, data } = {}) => {
      if (!find(id) || typeof data !== 'string' || data.length > PART || !B64.test(data)) return no('No such picture')
      const b = Buffer.from(data, 'base64')
      if (kindOf(b) !== 'jpg' || b.length > SMALL) return no('That is not a small picture')
      try { write(`small-${id}.jpg`, b); return { ok: true } } catch (e) { return no(why(e)) }
    },
    get: ({ id } = {}) => { try { return find(id) ? { ok: true, data: fs.readFileSync(path.join(folder, `small-${id}.jpg`), 'base64') } : no('No such picture') } catch (e) { return no(why(e)) } },
    drop: ({ id } = {}) => { if (find(id) && used()?.includes(id) === false) wipe(id); return { ok: true } },
    /** Where a picture is, or null. */
    file: find
  }
}
