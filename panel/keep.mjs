// What this place looks like right now, packed for the worker to hold: Orca throws the page away when he
// goes to another tab, and loads it anew when he comes back. No DOM here.
const isMap = x => !!x && typeof x === 'object' && !Array.isArray(x)
const each = (x, ok, make = v => v) => Object.fromEntries(isMap(x) ? Object.entries(x).filter(([, v]) => ok(v)).map(([k, v]) => [k, make(v)]) : [])
const str = x => typeof x === 'string', num = Number.isFinite

const idsOf = d => (d.pics ?? []).map(p => p.id).filter(Boolean)
const some = (l, make = x => x) => l.length ? { pics: l.map(make) } : {}, again = id => ({ key: id, id })
/** Whatever he typed, pasted or sent and is not settled yet belongs to one bot, and to one card or to none. Under this name, and never under another. */
export const boxKey = (bot, n = null) => bot == null ? null : n === null ? `list:${bot}` : `${n}:${bot}`
/** The same for one that failed earlier and that he sent again from its own link. */
export const linkKey = id => `again:${id}`
/** What he writes on a card is for the bot, and about the question, that stood there when he began: `to` and `ask`. A box that is empty begins anew. */
const has = d => !!d && (!!d.text.trim() || !!d.pics?.length), mark = d => d.to ? { to: d.to, ask: d.ask ?? null } : {}
export const begin = (d, c) => { if (!has(d)) { d.to = c.botId; d.ask = c.askId ?? null } }
/** Why a mere Enter does not send it any more: the card has another bot (`bot`: the one he wrote it for), or asks something he had not seen when he began. */
export const stale = (d, c) => { if (!has(d) || d.sending) return null; const bot = d.to && d.to !== c.botId ? d.to : null, ask = !!c.askId && (d.ask ?? null) !== c.askId; return bot || ask ? { bot, ask } : null }
/** Two that come together in one box: when they differ, neither the bot nor the question of one may pass for that of both. */
const both = (a, b, bot) => ({ to: a.to === b.to || b.to === bot ? a.to : b.to, ask: (a.ask ?? null) === (b.ask ?? null) ? a.ask ?? null : 'mixed' })
export const join = (a, b, bot) => !has(a) ? mark(b) : !has(b) ? mark(a) : a.to && b.to ? both(a, b, bot) : {}
/** The card has another bot now. What is in its box stays there, the same object, so a picture on its way goes on; `stale` keeps it from going out by itself. */
export const follow = (s, c) => {
  const to = boxKey(c.botId, c.n)
  if (has(s.drafts[to])) return
  const k = Object.keys(s.drafts).findLast(k => k.startsWith(`${c.n}:`) && k !== to && has(s.drafts[k]) && !s.drafts[k].sending && !s.sent[k])
  if (!k) return
  const d = s.drafts[to] = s.drafts[k]
  delete s.drafts[k]
  d.to ??= k.slice(k.indexOf(':') + 1); d.error = null
}
const ids = l => Array.isArray(l) ? l.filter(str).slice(0, 6) : []
/** `s.sent` has the words that are on their way, by the box they were typed in: { text, said, since, n, bot }. They are no longer the box's,
 *  but for `held`: nobody knows whether the bot got them, so they stay in the box and are not sent from it again. */
const isHis = (s, k, d) => !!s.sent[k] && !s.sent[k].held && d.text.trim() === s.sent[k].text
export const pack = (s, now) => ({
  open: s.open, result: s.result, q: s.q, f: s.f, finding: s.finding, approving: s.list === true, ...s.arch && { arch: true }, folds: s.folds, more: s.more, ...s.chat && { chat: s.chat }, picked: s.picked, latest: s.latest, sent: s.sent,
  hushed: [...s.hushed].slice(-100), held: each(s.held, h => h.until > now), moved: each(s.moved, h => h.until > now), whose: s.whose, spoke: [...s.spoke].slice(-20),
  drafts: each(Object.fromEntries(Object.entries(s.drafts).map(([k, d]) => [k, { text: isHis(s, k, d) ? '' : d.text, error: d.error, ...mark(d), ...some(idsOf(d).filter(id => s.sent[k]?.held || !s.sent[k]?.pics?.includes(id))) }])), d => d.text || d.pics)
})

/** The other way. Whatever is not as `pack` made it is left out. */
export const unpack = v => {
  const x = isMap(v) ? v : {}
  return {
    open: Number.isInteger(x.open) ? x.open : null, result: str(x.result) ? x.result : null, q: str(x.q) ? x.q : '', f: each(x.f, str), finding: x.finding === true, list: x.approving === true, ...x.arch === true && { arch: true }, ...(x.chat === 'list' || x.chat === 'card' && Number.isInteger(x.open)) && { chat: x.chat }, folds: each(x.folds, b => b === true), more: each(x.more, num),
    picked: each(x.picked, str), latest: str(x.latest) ? x.latest : null, hushed: new Set(Array.isArray(x.hushed) ? x.hushed.filter(str) : []), held: each(x.held, h => isMap(h) && str(h.was) && num(h.until)),
    moved: each(x.moved, h => isMap(h) && str(h.from) && num(h.until)), whose: each(x.whose, l => Array.isArray(l) && l.length === 2 && l.every(str)), spoke: new Set(Array.isArray(x.spoke) ? x.spoke.filter(str) : []),
    sent: each(x.sent, d => isMap(d) && str(d.text) && str(d.said) && num(d.since), d => ({ text: d.text, said: d.said, since: d.since, n: Number.isInteger(d.n) ? d.n : null, bot: str(d.bot) ? d.bot : null, ...some(ids(d.pics)), ...str(d.ask) && { ask: d.ask }, ...d.held === true && { held: true } })), drafts: each(x.drafts, d => isMap(d) && str(d.text), d => ({ text: d.text, error: str(d.error) ? d.error : null, sending: false, ...str(d.to) && mark({ to: d.to, ask: str(d.ask) ? d.ask : null }), ...some(ids(d.pics), again) }))
  }
}

// The worker has the words on its list at once, takes them off if they are refused within 3 seconds, and takes the same words within 10 seconds as said once.
const SURE = 4e3, TWICE = 1e4
/** Whether the box still has just what was sent from it. */
export const unchanged = (d, x) => !!d && d.text.trim() === x.text && String(idsOf(d)) === String(x.pics ?? [])
/** Words that were on their way when the page went: the bots got them, or they go back in their box. True while that is not certain yet. */
export const settle = (s, talk, now) => {
  let wait = false
  for (const [k, { text, said, since, pics = [], held, n = null, bot = null, ask = null, going }] of Object.entries(s.sent)) {
    if (going || s.drafts[k]?.sending) continue // sent from this page, which hears the answer itself
    const x = talk.find(x => (x.to ?? x.bot) === bot && (x.n ?? null) === n && x.text === said && String(x.pics ?? []) === String(pics) && (x.at >= since || x.at >= since - TWICE && x.state !== 'failed'))
    // This reading may have been under way before the words were.
    if ((held || k.startsWith('again:')) && !x && now - since < SURE) { wait = true; continue }
    if (k.startsWith('again:')) {
      if (x?.sending || x?.unsure) { s.sent[k].held = true; continue }
      delete s.sent[k]
      if (x) { s.latest = x.id; s.spoke.add(x.id) }
      continue
    }
    if (held) {
      const d = s.drafts[k], same = unchanged(d, s.sent[k])
      if (same && (x?.sending || x?.unsure)) continue
      delete s.sent[k]
      if (x) { s.latest = x.id; s.spoke.add(x.id) }
      if (!same) continue
      if (!x || x.state === 'failed' && x.again) d.error = x?.note ?? 'It did not go out'
      else { d.text = ''; delete d.pics }
      continue
    }
    if (x && x.state === 'sent' && now - x.at < SURE) { wait = true; continue }
    delete s.sent[k]
    if (x) { s.latest = x.id; s.spoke.add(x.id); continue }
    const typed = s.drafts[k]?.text, of = n === null ? {} : join({ text, to: bot, ask }, s.drafts[k], bot)
    s.drafts[k] = { text: typed ? `${text}\n${typed}` : text, error: 'It did not go out', sending: false, ...of, ...some([...pics.map(again), ...s.drafts[k]?.pics ?? []]) }
  }
  return wait
}

/* From the side panel to the full page and back: the open card, the chat and what he has not sent yet go along. Words are taken out of
   the place he leaves, so that no message stands in two boxes and goes out twice. */
/** The boxes that may go: not one with words on their way, and not one with a picture that is still being read. */
export const movable = s => Object.keys(s.drafts).filter(k => { const d = s.drafts[k]; return !d.sending && !s.sent[k] && !(d.pics ?? []).some(p => !p.id) && (d.text.trim() || d.pics?.length) })
export const parcel = (s, keys = movable(s)) => ({ open: s.open, ...s.chat && { chat: s.chat }, ...s.chat === 'list' && s.say && { picked: { list: s.say.bot } }, drafts: Object.fromEntries(keys.map(k => [k, { text: s.drafts[k].text, error: null, ...mark(s.drafts[k]), ...some(idsOf(s.drafts[k])) }])) })
/** Puts what came along in the boxes here. What he had already typed here stays, above it. */
export const unparcel = (s, v) => {
  const { open, chat = null, drafts, picked } = unpack(v)
  for (const [k, d] of Object.entries(drafts)) {
    const had = s.drafts[k], pics = [...had?.pics ?? [], ...d.pics ?? []].filter((p, i, l) => !p.id || l.findIndex(x => x.id === p.id) === i)
    s.drafts[k] = { ...had ?? { error: null, sending: false }, text: had?.text.trim() && had.text !== d.text ? `${had.text}\n${d.text}` : d.text || had?.text || '', ...join(had, d, k.slice(k.indexOf(':') + 1)), ...pics.length && { pics } }
  }
  if (picked.list) s.picked.list = picked.list // the box that opens is the one of the bot he was writing to
  return { open, chat }
}
