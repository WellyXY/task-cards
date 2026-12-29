// The pictures he pastes in a message box: the little ones over his words, and the way of each to the worker, in parts, as soon as it is pasted.
const PART = 44e3, KEEP = 2e6, LONG = 2000, MOST = 6, TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const nap = ms => new Promise(r => setTimeout(r, ms))
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = () => no(r.error); r.readAsDataURL(blob) })
const drawn = (img, long, type, q) => new Promise((ok, no) => {
  const k = Math.min(1, long / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k))
  const x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height) }
  x.drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => b ? ok(b) : no(new Error('it could not be read')), type, q)
})
/** The pictures in what was pasted or dropped. Words that come with one (a table cell, a web page) are what he meant then. */
export const inside = (data, dropped = false) => {
  const l = [...data?.items ?? []].filter(x => x.kind === 'file' && x.type.startsWith('image/')).map(x => x.getAsFile()).filter(Boolean)
  return l.length && (dropped || !data.getData('text/plain').trim()) ? l : []
}

export const shots = ({ s, ask, draft, draw }) => {
  s.small ??= {}
  const asked = new Set()
  /** Sends it, each part once more when Orca says that it is too much at once. Gives why not, or null. */
  const up = p => p.going ??= (async () => {
    let blob = p.blob, r
    if (!TYPES.includes(blob.type) || blob.size > KEEP) { blob = await drawn(p.img, LONG, 'image/png'); for (const q of [.9, .75, .5]) if (blob.size > KEEP) blob = await drawn(p.img, LONG, 'image/jpeg', q) }
    const of = Math.ceil(blob.size / PART)
    for (let at = 0; at < of; at++) {
      const data = await b64(blob.slice(at * PART, (at + 1) * PART))
      for (let k = 0; ; k++) { r = await ask('pic.put', { key: p.key, at, of, data }); if (r.ok || !/rate|too many/i.test(r.error ?? '') || k > 5) break; await nap(2e3) }
      if (!r.ok) return r.error
    }
    p.id = r.id; s.small[p.id] = p.url
    if (p.gone) { void ask('pic.drop', { id: p.id }); return null }
    await ask('pic.small', { id: p.id, data: p.url.split(',')[1] })
    p.blob = p.img = null
    draw() // kept with the box from now on
    return null
  })().catch(e => e.message).then(error => { p.going = null; return error })

  const add = async (k, files) => {
    const d = draft(k)
    d.error = d.bad = null
    for (const blob of files) {
      if ((d.pics ??= []).length >= MOST) { d.bad = `At most ${MOST} pictures at once.`; break }
      const p = { key: `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`, id: null, blob }
      d.pics.push(p)
      try {
        p.img = await createImageBitmap(blob)
        for (const [long, q] of [[560, .82], [400, .7], [240, .6]]) { const b = await drawn(p.img, long, 'image/jpeg', q); if (b.size < 44e3) { p.url = `data:image/jpeg;base64,${await b64(b)}`; break } }
      } catch { d.pics = d.pics.filter(x => x !== p); d.bad = 'That picture could not be read.'; continue }
      draw(); void up(p)
    }
    draw()
  }
  return {
    add,
    remove: (k, key) => { const d = draft(k), p = d.pics?.find(p => p.key === key); if (!p) return; p.gone = true; d.pics = d.pics.filter(x => x !== p); d.error = d.bad = null; if (p.id) void ask('pic.drop', { id: p.id }); draw() },
    /** All of them with the worker: { ids }, or { error }. What failed before is tried again. */
    ready: async l => { for (const p of l) if (!p.id) { const error = await up(p); if (error || !p.id) return { error: `a picture did not come through (${error ?? 'no answer'})` } } return { ids: l.map(p => p.id) } },
    /** The little ones over his words. */
    strip: (el, l = []) => {
      const key = l.map(p => p.key + !!(p.url ?? s.small[p.id])).join()
      if (el.dataset.is === key) return
      el.dataset.is = key; el.hidden = !l.length
      el.replaceChildren(...l.map((p, i) => {
        const box = document.createElement('span'), img = document.createElement('img'), x = document.createElement('button')
        img.src = p.url ?? s.small[p.id] ?? 'data:,'; img.alt = `Picture ${i + 1}`
        x.type = 'button'; x.dataset.unpic = p.key; x.ariaLabel = x.title = `Remove picture ${i + 1}`; x.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>'; box.append(img, x); return box
      }))
    },
    /** Reads the little ones that are to be seen and are not here yet. */
    need: async ids => {
      const l = [...new Set(ids)].filter(id => id && !s.small[id] && !asked.has(id))
      if (!l.length) return
      for (const id of l) asked.add(id)
      for (const id of l) { const r = await ask('pic.get', { id }); s.small[id] = r.ok ? `data:image/jpeg;base64,${r.data}` : ''; if (r.threw) { delete s.small[id]; asked.delete(id) } }
      draw()
    }
  }
}
