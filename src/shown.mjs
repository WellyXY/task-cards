// The pictures and videos a bot put with a question or a comment, for him to see on the card. Orca has no command that hands one over: it lists
// where each picture is (`images[].path`), and writes every other file under the words (`filesIn`), and that file is read here. The folder they are in stands beside Orca's keys, so nothing else there is ever
// opened, and the folder itself is never listed. The page asks by an id; it never sees a path and cannot send one.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { kindOf } from './pics.mjs'

export const BIGGEST = 20 * 2 ** 20, LONGEST = 50 * 2 ** 20 // a picture; a video: Orca itself takes no file over 50 MB
const PART = 54e4 // a multiple of 3, so the parts of the text can be joined; Orca refuses an answer over 1 MB
const FOLDER = 'agent-session-attachments', TYPE = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm' }

/** Where Orca keeps what is attached, for the profile this Orca runs with. */
export const attached = (env = process.env, home = os.homedir(), system = process.platform) => path.join(env.ORCA_USER_DATA_PATH || (system === 'darwin' ? path.join(home, 'Library/Application Support/orca') : system === 'win32' ? path.join(env.APPDATA || path.join(home, 'AppData/Roaming'), 'orca') : path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'orca')), FOLDER)

const idOf = file => createHash('sha256').update(file).digest('hex').slice(0, 16)
/** The pictures Orca lists, each with an id for the page. */
export const listed = images => (Array.isArray(images) ? images : []).filter(x => typeof x?.path === 'string').map(x => ({ id: idOf(x.path), name: String(x.name ?? 'Picture'), path: x.path }))
/* A file that is no picture is on no list. Orca (`bot-item-comment-attachments.ts`) writes each as a line of its own at the very end, after an
 * empty one: @path, in quotes when it has a space. Only such a line counts, and only for a video in the folder of the attachments; a path
 * anywhere else in the words is words. A bot could write such a line itself, so what it leads to is checked like a picture when it is opened. */
const LINE = /^@(?:"([^"]+)"|'([^']+)'|([^\s@"'][^\s@]*))$/, INSIDE = new RegExp(`[\\\\/]${FOLDER}[\\\\/][^\\\\/]+[\\\\/]([^\\\\/]+)$`), VIDEO = /\.(?:mp4|m4v|mov|webm)$/i
/** { videos, words }: the videos under a text, and the text without those lines, for no path goes to the page. Of another file its name stays.
 *  `asks`: the first question of a comment that asks. Orca writes the questions after the files, so there the files end where the questions begin. */
export const filesIn = (text, asks = null) => {
  const all = String(text ?? ''), rows = asks ? all.split('\n') : [], at = rows.findLastIndex(r => r.replace(/^\s*\d+[.)]\s+/, '').trim() === asks?.trim())
  if (at > 0) { const { videos, words } = filesIn(rows.slice(0, at).join('\n')); if (words !== rows.slice(0, at).join('\n')) return { videos, words: [words, rows.slice(at).join('\n')].filter(Boolean).join('\n\n') } }
  const l = String(text ?? '').trimEnd().split('\n'), files = []
  for (let m, f; l.length && (m = LINE.exec(l.at(-1))) && INSIDE.test(f = m[1] ?? m[2] ?? m[3]); l.pop()) files.unshift({ id: idOf(f), name: INSIDE.exec(f)[1], path: f })
  if (!files.length || l.length && l.at(-1).trim()) return { videos: [], words: String(text ?? '') }
  const others = files.filter(f => !VIDEO.test(f.name)).map(f => `Attached: ${f.name}`)
  return { videos: files.filter(f => VIDEO.test(f.name)).map(f => ({ ...f, video: true })), words: [l.join('\n').trimEnd(), others.join('\n')].filter(Boolean).join('\n\n') }
}

/** The pictures that belong to the open question, oldest first, by the comment they came with (`text`: null for the question's own).
 *  A bot often puts them in the comment before the one that asks, so they are: the question's own, and those the bot that asks attached since
 *  the last question was closed, also after it asked. A question is closed when the item leaves Needs you, and a new round begins when the item is
 *  done or dropped. A question that only took the place of another one closes nothing: its pictures stay, unless the new one brought its own. */
const ofQuestion = (i, log) => {
  const own = i.images ?? [], mine = { text: null, images: own }, here = i.question?.event ?? null
  let l = [], open = false
  for (const e of log) {
    if (e.what === 'step') { if (open && e.to !== 'needs_you' || ['done', 'canceled'].includes(e.to)) l = []; open = e.to === 'needs_you' }
    if (e.what !== 'comment') continue
    if (e.asks && e.id === here) { l.push(mine); continue }
    if (e.asks && own.length) { l = []; continue }
    if (e.by === i.asker && e.images.length) l.push({ text: e.text ?? '', images: e.images })
  }
  if (!l.includes(mine)) l.push(mine)
  const had = new Set()
  return l.map(g => ({ ...g, images: g.images.filter(p => !had.has(p.id) && had.add(p.id)) })).filter(g => g.images.length)
}
/** While a question is open: what belongs to it, else what the newest comment brought; older ones beside it would pass for a part of what it asks.
 *  In every other state: what was attached last. They stay after he answered, and a later comment without any does not take them away. */
const groups = (i, log) => {
  const open = i.status === 'needs_you' && i.question, l = open ? ofQuestion(i, log) : [], last = log.findLast(e => e.what === 'comment' && (open || e.images.length))
  return l.length ? l : last?.images?.length ? [{ text: last.text ?? '', images: last.images }] : []
}
export const picturesOf = (i, log = i.log ?? []) => groups(i, log).flatMap(g => g.images)
/** What the page gets of them: never where they are. `picturesSay`: for each comment they came with, how many and its words; null words are the question's own. */
export const faces = (i, log = i.log ?? []) => { const l = groups(i, log); return { pictures: l.flatMap(g => g.images.map(({ id, name, video }) => ({ id, name, ...video && { video } }))), picturesSay: l.map(g => ({ n: g.images.length, text: g.text })) } }

const no = error => ({ ok: false, error })
/** A video by its own first bytes: the box every MP4 and MOV begins with, or the mark of a WebM. */
const filmOf = b => b.length < 12 ? null : b.toString('latin1', 4, 8) === 'ftyp' ? 'mp4' : b.readUInt32BE(0) === 0x1a45dfa3 ? 'webm' : null
/** One part of one picture or video. Every part is checked from the start, as if nothing had been read before. */
export const readShown = async (file, from = 0, root = attached()) => {
  let f = null
  try {
    if (!Number.isInteger(from) || from < 0 || from % PART) return no('That is not a part of a picture')
    // Orca puts each in a folder of its own: exactly that deep, written as Orca writes it, with nothing that leads out of it.
    const at = path.relative(root, file).split(path.sep)
    if (!path.isAbsolute(file) || path.normalize(file) !== file || file.includes('\0') || at.length !== 2 || at.some(x => !x || x.startsWith('.')) || path.join(root, ...at) !== file) return no('It is not where Orca keeps pictures')
    // No link on the way, not in its last step and not before it.
    const real = await fs.promises.realpath(root)
    if (await fs.promises.realpath(file) !== path.join(real, ...at)) return no('It is a link')
    f = await fs.promises.open(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0))
    const s = await f.stat(), is = await fs.promises.lstat(path.join(real, ...at))
    if (!s.isFile() || !is.isFile() || is.ino !== s.ino || is.dev !== s.dev) return no('It is not a file')
    if (s.size > LONGEST) return no('It is too big')
    if (from >= s.size) return no('There is no such part')
    const head = Buffer.alloc(Math.min(32, s.size)); await f.read(head, 0, head.length, 0)
    const still = kindOf(head), kind = still ?? filmOf(head)
    if (!kind) return no('It is not a picture or a video')
    if (still && s.size > BIGGEST) return no('It is too big')
    const part = Buffer.alloc(Math.min(PART, s.size - from)), { bytesRead } = await f.read(part, 0, part.length, from)
    if (bytesRead !== part.length) return no('It changed while it was read')
    return { ok: true, type: TYPE[kind], data: part.toString('base64'), next: from + bytesRead < s.size ? from + bytesRead : null }
  } catch (e) { return no(e.code === 'ENOENT' ? 'It is gone' : e.code === 'ELOOP' ? 'It is a link' : 'It could not be opened') } finally { await f?.close().catch(() => {}) }
}
