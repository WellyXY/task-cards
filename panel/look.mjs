// The pictures and videos of an open card: read from the worker part by part, by the id it gave, and kept as long as the card is open.
// Only one that the page could really open is `ready`; whatever goes wrong on the way makes it `bad`, and he is told so.
// Whole ones are kept only where he looks or may look next; of every other one there is a small copy.
const AGAIN = 2e4 // the worker did not answer at all: that says nothing about the picture, so it is asked again
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
/** A copy for the small ones, twice as large as the largest of them is drawn (`.sh-line` in shots.css). */
const little = async (img, w = img.naturalWidth, h = img.naturalHeight) => {
  const k = Math.min(1, 800 / w, 1100 / h), c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k))
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height)
  return URL.createObjectURL(await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('empty')))))
}
/** A video as far as its first picture, which stands for it when it has no cover. Nothing plays here. */
const film = async url => {
  const v = document.createElement('video')
  try {
    v.muted = true; v.preload = 'auto'
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('it cannot be played')); setTimeout(no, 15e3, new Error('it takes too long')); v.src = url })
    if (!v.videoWidth || !v.videoHeight) throw new Error('no picture in it')
    return { url, small: await little(v, v.videoWidth, v.videoHeight), w: v.videoWidth, h: v.videoHeight, long: Number.isFinite(v.duration) ? v.duration : null }
  } finally { v.removeAttribute('src'); v.load() }
}
const opened = async blob => {
  const url = URL.createObjectURL(blob), img = new Image()
  if (blob.type.startsWith('video/')) try { return await film(url) } catch (x) { URL.revokeObjectURL(url); throw x }
  try { img.src = url; await img.decode(); if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty'); return { url, small: await little(img), w: img.naturalWidth, h: img.naturalHeight } } catch (x) { URL.revokeObjectURL(url); throw x }
}

/** Whether the end of it is there. A browser shows a file that was cut off as half a picture, and he would take that for all of it. */
const whole = (b, type) => {
  const v = new DataView(b.buffer, b.byteOffset, b.length), four = at => String.fromCharCode(...b.subarray(at, at + 4))
  if (type === 'image/png') { for (let at = 8; at + 12 <= b.length; at += 12 + v.getUint32(at)) if (four(at + 4) === 'IEND') return true; return false }
  if (type === 'video/mp4') { let at = 0, moov = false; while (at + 8 <= b.length) { const n = v.getUint32(at), size = n === 1 && at + 16 <= b.length ? Number(v.getBigUint64(at + 8)) : n || b.length - at; if (size < 8) return false; moov ||= four(at + 4) === 'moov'; at += size } return moov && at === b.length }
  if (type === 'video/webm') return true // says nowhere how long it is; the page finds out when it opens it
  if (type === 'image/webp') return v.getUint32(4, true) + 8 <= b.length
  if (type === 'image/jpeg') {
    let at = 2
    while (at + 4 <= b.length && b[at] === 0xff && b[at + 1] !== 0xda) at += b[at + 1] === 0xff ? 1 : 2 + v.getUint16(at + 2) // up to where the picture itself begins: a small one in front has an end of its own
    for (; at + 1 < b.length; at++) if (b[at] === 0xff && b[at + 1] === 0xd9) return true
    return false
  }
  return b.at(-1) === 0x3b || b.lastIndexOf(0x3b) > b.length - 1024 // a GIF
}

const nap = ms => new Promise(r => setTimeout(r, ms)), EVERY = 150 // Orca lets a plugin's pages ask 120 times in 10 seconds, and a long video must leave room for the rest
export const looks = ({ ask, draw = () => {}, open = opened, drop = url => url && URL.revokeObjectURL(url), now = Date.now }) => {
  const had = new Map(), name = (n, id) => `${n}:${id}`
  let want = [], near = new Set(), going = false // want: { n, id } in the order they are read; near: the names of those kept whole
  const read = async ({ n, id, video }) => {
    const l = []
    let type, from = 0
    do {
      let r = await ask('card.picture', { n, id, from })
      for (let k = 0; k < 4 && !r.ok && /rate|too many/i.test(r.error ?? ''); k++) { await nap(2e3); r = await ask('card.picture', { n, id, from }) }
      if (!r.ok) return { state: 'bad', big: /too big/.test(r.error ?? ''), again: r.threw ? now() + AGAIN : null }
      if (video && r.next !== null) { await nap(EVERY); if (!want.some(x => x.n === n && x.id === id)) return { state: 'bad', again: null } } // he went on
      type = r.type; l.push(bytes(r.data)); from = r.next
    } while (from !== null)
    try { if (!!video !== type.startsWith('video/')) throw new Error('not what its name says'); const blob = new Blob(l, { type }); if (!whole(new Uint8Array(await blob.arrayBuffer()), type)) throw new Error('cut off'); return { state: 'ready', ...await open(blob) } } catch { return { state: 'bad', again: null } }
  }
  const free = x => { drop(x.url); drop(x.small) }
  const due = ({ n, id }) => { const x = had.get(name(n, id)); return !x || (x.state === 'bad' ? x.again && x.again <= now() : !x.url && near.has(name(n, id))) }
  const go = async () => {
    if (going) return
    going = true
    try {
      for (let x; (x = want.find(due));) {
        const k = name(x.n, x.id), got = await read(x), was = had.get(k)
        if (!want.some(y => name(y.n, y.id) === k)) { free(got); continue } // he went on to another card
        if (got.url && !near.has(k)) { drop(got.url); got.url = null }
        had.set(k, got); draw()
        if (was) setTimeout(free, 1e3, was) // the page may still show the old copy
      }
    } finally { going = false }
  }
  return {
    /** How each stands now: { id, name, state: 'loading' | 'ready' | 'bad', url, small, w, h }. A ready one without `url` is on its way again. */
    of: (n, pictures = []) => pictures.map(p => ({ ...p, state: 'loading', ...had.get(name(n, p.id)) })),
    /** Reads what is not here yet: `first`, the ids he sees now or next, and then the rest. What is on this card no more is let go. */
    need: (n, pictures = [], first = []) => {
      const on = new Set(pictures.map(p => name(n, p.id)))
      near = new Set(first.map(id => name(n, id)))
      const films = new Set(pictures.filter(p => p.video).map(p => p.id)), all = [...new Set([...first, ...pictures.map(p => p.id)])].map(id => ({ n, id, video: films.has(id) })).filter(x => on.has(name(n, x.id)))
      want = [...all.filter(x => !x.video), ...all.filter(x => x.video)] // the covers and pictures first: a video is a hundred times as large
      for (const [k, x] of had) if (!on.has(k)) { had.delete(k); free(x) } else if (x.url && !near.has(k)) { drop(x.url); x.url = null }
      return go()
    }
  }
}
