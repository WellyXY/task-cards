// What a place showed when the owner left it, so it can come back the same: Orca unloads the wide tab
// when he goes to another one. Kept in memory only, and gone when the worker restarts.
const PLACES = ['full', 'side'], MOST = 65536
const no = error => ({ ok: false, error })

export const views = () => {
  const kept = new Map(), handed = new Map()
  const check = ({ at, view } = {}) => {
    if (!PLACES.includes(at)) return no('unknown place')
    if (!view || typeof view !== 'object' || Array.isArray(view)) return no('nothing to keep in it')
    let text
    try { text = JSON.stringify(view) } catch { return no('nothing to keep in it') }
    return Buffer.byteLength(text) > MOST ? no('too much to keep') : { ok: true, text }
  }
  const put = (to, input) => { const r = check(input ?? {}); if (!r.ok) return r; to.set(input.at, r.text); return { ok: true } }
  return {
    save: input => put(kept, input),
    /** What goes along to the other place, `at`, when he changes between the two. It is held until that place takes it, and it is given out once. */
    hand: input => handed.has(input?.at) ? no('something is on its way there') : put(handed, input),
    take: input => {
      const { at } = input ?? {}, text = handed.get(at)
      if (!PLACES.includes(at)) return no('unknown place')
      handed.delete(at)
      return { ok: true, view: text ? JSON.parse(text) : null }
    },
    /** The side panel is closed, so there is no page to give its words: what was kept of it goes to the full page from here. The same things
     *  go along as from an open page (`parcel` in keep.mjs), and they leave the one place for the other. Gives back the way to undo it. */
    move: () => {
      const was = kept.get('side')
      if (!was || handed.has('full')) return () => {}
      const v = JSON.parse(was), drafts = {}, stay = {}
      for (const [k, d] of Object.entries(v.drafts ?? {})) (v.sent?.[k] ? stay : drafts)[k] = d // words on their way are not moved
      const { open = null, chat, picked } = v
      if (!put(handed, { at: 'full', view: { open, ...chat && { chat }, ...chat === 'list' && picked?.list && { picked: { list: picked.list } }, drafts } }).ok) return () => {}
      kept.set('side', JSON.stringify({ ...v, drafts: stay }))
      return () => { handed.delete('full'); kept.set('side', was) }
    },
    get: input => {
      const { at } = input ?? {}
      return PLACES.includes(at) ? { ok: true, view: kept.has(at) ? JSON.parse(kept.get(at)) : null } : no('unknown place')
    }
  }
}
