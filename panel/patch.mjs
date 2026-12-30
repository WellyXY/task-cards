// Turns what is on the page into the new HTML by changing only what differs. An element that stays is the
// same element: its scroll, the keyboard, a selection and a press that has begun all stay with it.
const KEYS = ['col', 't', 'a', 'post', 'id', 'card', 'result', 'fold', 'open', 'way', 'jump', 'item', 'row', 'said', 'tick', 'pick', 'ans', 'down', 'pic', 'reply', 'talk', 'shot', 'archive', 'restore', 'away', 'web', 'file']
const own = x => x.id || KEYS.filter(k => x.dataset?.[k] !== undefined).map(k => `${k}=${x.dataset[k]}${k === 'way' ? x.dataset.v : k === 'pick' || k === 'ans' ? `:${x.dataset.k}` : ''}`).join()
/** Every child by a name: its own, or its place after the last one that has one, so that a text never becomes the text under another line. */
const named = x => {
  let last = ''; const n = new Map(), out = new Map()
  for (const c of x.childNodes) {
    const key = c.nodeType === 1 && own(c)
    if (key) last = key
    const base = `${last}|${c.nodeName}|${key ? '' : c.className ?? ''}`, i = n.get(base) ?? 0
    n.set(base, i + 1); out.set(`${base}|${i}`, c)
  }
  return out
}
const turn = (old, now) => {
  if (old.nodeType !== 1) { if (old.nodeValue !== now.nodeValue) old.nodeValue = now.nodeValue; return }
  if (old.dataset?.down !== undefined) return // written by app.mjs
  if (old.isEqualNode(now)) return
  for (const { name } of [...old.attributes]) if (!now.hasAttribute(name)) old.removeAttribute(name)
  for (const { name, value } of now.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value)
  if (now.dataset?.since !== undefined) return // its text is written by app.mjs, every second
  children(old, now)
}
const children = (old, now) => {
  const had = named(old), want = named(now)
  for (const [k, c] of had) if (!want.has(k)) c.remove()
  let at = old.firstChild
  for (const [k, c] of want) {
    const x = had.get(k)
    if (!x) { old.insertBefore(c, at); continue }
    if (x === at) at = at.nextSibling; else old.insertBefore(x, at)
    turn(x, c)
  }
}
export const patch = (root, html) => { const t = document.createElement('template'); t.innerHTML = html; children(root, t.content) }
