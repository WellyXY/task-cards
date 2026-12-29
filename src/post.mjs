// Reads the posts a bot wrote for an item. A card is text anyone's agent may have written, so it can
// only name a file in our own posts folder, never a path, and a link there is not followed.
import fs from 'node:fs/promises'
import { constants as C } from 'node:fs'
import path from 'node:path'

const LABEL = { short: 'Short', long: 'Long', 'short-en': 'English, short', 'long-en': 'English, long' }
const MAX = 5e4

const readOne = async ({ file }, dir) => {
  if (!file) return { error: 'The card does not name the post file' }
  if (!/^[^./\\\0][^/\\\0]*\.md$/.test(file) || file.includes('..')) return { error: `A post can only be a file name in ${dir}` }
  let f
  try {
    if (!(await fs.lstat(dir)).isDirectory()) return { error: `${dir} is not a folder` }
    f = await fs.open(path.join(dir, file), C.O_RDONLY | C.O_NOFOLLOW | C.O_NONBLOCK)
    const s = await f.stat()
    if (!s.isFile()) return { error: 'This is not a post file' }
    if (s.size > MAX) return { error: 'The post file is too big' }
    const text = await f.readFile('utf8')
    const posts = [...text.matchAll(/^<!-- ([a-z][a-z-]*) -->\n([\s\S]*?)\n<!-- \/\1 -->$/gm)].map(([, id, body]) => ({ id, label: LABEL[id] ?? id, text: body.trim() }))
    return posts.length ? { posts } : { error: 'No post is marked in the file' }
  } catch (e) { return { error: { ENOENT: `There is no such file in ${dir}`, ELOOP: 'A post file cannot be a link' }[e.code] ?? `The file cannot be read (${e.code})` } } finally { await f?.close() }
}

/** A card's posts, two files at most, as one answer. `dir` is the only folder they may be in. */
export const readPost = async (list, dir) => {
  if (!list?.length) return null
  const read = await Promise.all(list.slice(0, 2).map(p => readOne(p, dir)))
  const say = key => [...new Set(key.filter(Boolean))].join(', ') || null
  const file = say(list.map(p => p.file)), state = say(list.map(p => p.state)), error = say(read.map(r => r.error))
  // Ids stay unique when a card names several files: the panel opens and copies by id.
  const posts = read.flatMap((r, i) => (r.posts ?? []).map(p => i ? { ...p, id: `${p.id}-${i + 1}`, label: `${p.label} (${list[i].file})` } : p))
  return posts.length ? { ok: true, file, state, posts, error } : { ok: false, file, state, error }
}
