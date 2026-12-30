// The pictures and videos of an opened card as HTML: in the window, in a row under the text for the public, and over the whole panel.
// No DOM; `see.mjs` does what a page has to measure, scroll or press.
import { closed, explained } from './adapt.mjs'
import { CROSS, cut, e, isPublic, many, note } from './view.mjs'

const sign = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`, NEXT = sign('M6 3.5L10.5 8 6 12.5'), PREV = sign('M10 3.5L5.5 8l4.5 4.5')
const NUM = '一二三四五六七八九十', FEW = 6
/** The bot's own words for each picture, only when its text names picture 1 to n once each and in order; else the numbers stand alone. */
export const wordsFor = (text, n) => {
  const hits = [...String(text ?? '').matchAll(/第\s*(\d+|[一二三四五六七八九十])\s*張圖?|(?:Picture|Image)\s+(\d+)/gi)]
  if (!n || hits.length !== n || hits.some((h, i) => (Number(h[2] ?? h[1]) || NUM.indexOf(h[1]) + 1) !== i + 1)) return []
  const l = hits.map((h, i) => text.slice(h.index + h[0].length, hits[i + 1]?.index).split(/[。\n]|\. /)[0].replace(/^[\s是為：:,，「『"]+|^(is|shows)\s+/i, '').replace(/[\s、，,；;」』"]+$/, ''))
  return l.every(x => x && x.length <= 60) ? l : []
}
/* Which option a picture belongs to, only when its name or the bot's words for it say so. "v2" says nothing: that is as often the second try. */
const KIND = '(?:version|option|design|variant|版本|方案|設計|選項)', NTH = `第\\s*(\\d{1,2}|[${NUM}])\\s*[版個款案種]`
const mark = m => { const x = m?.slice(1).find(Boolean); return x ? String(NUM.indexOf(x) + 1 || x.toLowerCase()) : null }
const ofOption = s => mark(new RegExp(`^\\s*(?:${NTH}|${KIND}\\s*(\\d{1,2}|[a-z])(?![a-z0-9])|(\\d{1,2}|[a-z])\\s*[.、:：)）])`, 'i').exec(s))
const inName = new RegExp(`(?:^|[^a-z])(?:${NTH}|${KIND}[-_ ]?(\\d{1,2}|[a-z])(?![a-z0-9]))[-_ ]*`, 'i')
const bare = s => String(s).replace(/\.[a-z0-9]{2,5}$/i, '')
/** For each picture: { option, rest }, the option's own words and what its name says beside that; null when nothing says it. */
export const optionsOf = (question, pics, words = []) => {
  const none = pics.map(() => null), lists = (question?.decisions ?? []).map(d => d.options.map(o => ({ label: o.label, mark: ofOption(o.label) })))
  const once = l => l.length === 1 ? l[0] : null, flat = s => String(s).toLowerCase().replace(/[\s「」『』"“”]/g, '')
  const got = lists.map(l => pics.map((p, i) => {
    const said = words[i] && once(l.filter(o => flat(o.label).length > 1 && flat(words[i]).includes(flat(o.label))))
    if (said) return { option: said.label, rest: '' }
    const name = bare(p.name), hit = inName.exec(name), k = mark(hit), o = k && once(l.filter(o => o.mark === k))
    return o ? { option: o.label, rest: name.replace(hit[0], ' ').replace(/[-_\s]+/g, ' ').trim() } : null
  }))
  return once(got.filter(l => l.some(Boolean))) ?? none // two questions with a second version each: nobody knows which is meant
}
const COVER = /(?:^|[^a-z])(?:cover|poster|thumb(?:nail)?)(?![a-z])|封面|縮圖/i, stem = (s, r = '') => bare(s).replace(r, '').replace(/^[-_\s]+|[-_\s]+$/g, '').toLowerCase()
/** Which picture is the cover of which video, by their places: one with the video's own name, or one that is called a cover beside the only
 *  video of its comment. Never a guess: any other picture stays a picture. */
export const coversOf = (l, from = []) => {
  const of = new Map(), used = new Set(), sizes = from.reduce((n, g) => n + g.n, 0) === l.length ? from.map(g => g.n) : [l.length]
  let at = 0
  for (const n of sizes) {
    const here = l.slice(at, at + n).map((p, i) => ({ p, i: at + i })), films = here.filter(x => x.p.video), stills = here.filter(x => !x.p.video), named = stills.filter(x => COVER.test(bare(x.p.name)))
    at += n
    for (const f of films) { const c = stills.find(x => !used.has(x.i) && [stem(x.p.name), stem(x.p.name, COVER)].includes(stem(f.p.name))) ?? (films.length === 1 && named.length === 1 ? named[0] : null); if (c) { of.set(f.i, c.i); used.add(c.i) } }
  }
  return of
}
/** "1 video, 2 pictures", without the covers: those are not something more to look at. */
export const counted = (l, from) => { const n = l.filter(p => p.video).length, k = l.length - n - coversOf(l, from).size; return [n ? many(n, 'video') : '', k ? many(k, 'picture') : ''].filter(Boolean).join(', ') }
/** Everything about the pictures of a task as it is now: null when it has none. `at`: the one he looks at. */
export const seenOf = (t, s) => {
  const all = s.looks?.(t.n, t.pictures ?? []) ?? (t.pictures ?? []).map(p => ({ ...p, state: 'loading' }))
  if (!all.length) return null
  const covers = coversOf(all, t.picturesSay), hid = new Set(covers.values()), stay = (_, i) => !hid.has(i)
  const l = all.map(p => /\.gif$/i.test(p.name) ? { ...p, moves: true } : p).map((p, i) => covers.has(i) ? { ...p, cover: all[covers.get(i)] } : p).filter(stay), n = l.length
  const at = Math.max(0, l.findIndex(p => p.id === s.seeing?.[t.n])), known = l.filter(p => p.w)
  const from = t.picturesSay ?? [], asked = explained(t.question)
  const words = (from.length > 1 ? from.flatMap(g => { const w = wordsFor(g.text ?? asked, g.n); return w.length ? w : Array(g.n).fill('') }) : [from[0]?.text, asked].map(x => wordsFor(x, n)).find(l => l.length) ?? []).filter(stay)
  // By option when any is known, in the order they came; the others stand together, without a guess.
  const of = optionsOf(t.question, l, words), sorts = [...new Set(of.map(x => x?.option ?? null))].map(option => ({ option, l: l.flatMap((_, i) => (of[i]?.option ?? null) === option ? [i] : []) }))
  const told = of.some(Boolean), board = n > FEW || told && sorts.some(g => g.option && g.l.length > 1)
  return { l, n, at, words, of, sorts, board, all, films: l.filter(p => p.video), whole: l.filter(p => p.video || p.moves).map(p => p.id), played: s.played?.n === t.n ? s.played.ids : [], from, say: from.length === 1 && !words.length ? from[0].text : null, tall: known.length > 0 && known.every(p => p.h > p.w && p.w <= 440) }
}
/** Whose files are needed whole: what he sees, and what the next press may show. `row`: they stand in a row. */
export const nearOf = (v, row, full) => {
  const films = v.whole // one that plays must not go because he looks at another, and the small copy of a GIF stands still
  if (v.board && !full) return films // for the rest the small copies are what he sees
  const id = i => v.l[(i + v.n) % v.n].id, round = [...new Set([id(v.at), id(v.at + 1), id(v.at - 1)])]
  return [...new Set([...full || !row ? round : [], ...row ? v.l.map(p => p.id) : [], ...films])]
}

const kind = (v, i) => v.l[i].video ? 'Video' : 'Picture', // Videos and pictures are counted apart: the only video beside a picture is not "Video 2".
  like = (v, i) => v.l.filter(p => !p.video === !v.l[i].video), numbered = (v, i, of) => { const l = like(v, i); return l.length > 1 ? `${kind(v, i)} ${l.indexOf(v.l[i]) + 1}${of ? ` of ${l.length}` : ''}` : kind(v, i) }, nameOf = (v, i) => numbered(v, i, true)
/** What stands in its place when it cannot be shown. */
const gone = p => !p.video ? `Picture can't be shown` : p.big ? 'Video is too large to show here' : `Video can't be played here`
/** What is known of one: its option and what else its name says, else the bot's words for it. Never a guess. */
const wordsOf = (v, i) => v.of[i] ? [v.of[i].option, v.of[i].rest].filter(Boolean).join(', ') : v.words[i] || ''
const alt = (v, i) => e(`${nameOf(v, i)}${wordsOf(v, i) ? `: ${wordsOf(v, i)}` : ''}`)
const says = (v, i) => `<b>${wordsOf(v, i) ? i + 1 : numbered(v, i)}</b>${e(wordsOf(v, i))}`
const turns = middle => `<button data-turn="-1" aria-label="Previous">${PREV}</button>${middle}<button data-turn="1" aria-label="Next">${NEXT}</button>`
const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.2 3.2v9.6L13 8z"/></svg>', clock = x => x ? `${Math.floor(Math.round(x) / 60)}:${String(Math.round(x) % 60).padStart(2, '0')}` : ''
/** One video: its cover and a sign to play it. It starts only when he presses that, and from then on it has the browser's own controls. */
const film = (v, p) => {
  const i = v.l.indexOf(p), on = v.played.includes(p.id), face = p.cover?.small ?? p.small, long = clock(p.long)
  const [w, h] = p.w ? [p.w, p.h] : p.cover?.w ? [p.cover.w, p.cover.h] : [1280, 720], hold = `<img class="sh-hold" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'/%3E" alt="">`, still = face ? `<img src="${e(face)}" alt="">` : '' // `hold` has the size of the video, so a cover of another shape moves nothing
  const inside = p.state === 'bad' ? `${still}<p class="sh-say">${gone(p)}</p>` : !p.url ? `${still}<p class="sh-say wait" role="status">Loading video…</p>`
    : `<video src="${e(p.url)}"${face ? ` poster="${e(face)}"` : ''} preload="metadata" playsinline disablepictureinpicture disableremoteplayback controlslist="nodownload nofullscreen noremoteplayback"${on ? ' controls' : ''} aria-label="${alt(v, i)}"></video>${on ? '' : `<button class="sh-play" data-play="${e(p.id)}" aria-label="Play ${alt(v, i)}${long ? `, ${long}` : ''}"><i>${PLAY}</i>${long ? `<span>${long}</span>` : ''}</button>`}`
  return `<figure class="sh-film${h > w ? ' tall' : ''}${p.state === 'bad' ? ' bad' : on ? ' on' : ''}" data-shot="${e(p.id)}"><div>${hold}${inside}</div>${v.n > 1 ? `<figcaption>${says(v, i)}</figcaption>` : ''}</figure>`
}
const films = (v, l) => l.length ? `<div class="sh-films">${l.map(p => film(v, p)).join('')}</div>` : ''
/** The videos and the words that go with them: side by side when there is one upright video and room for both. */
export const beside = (v, l, words) => l.length ? `<div class="sh-two${l.length === 1 ? '' : ' more'}">${films(v, l)}${words ? `<div class="sh-words">${words}</div>` : ''}</div>` : words
/** What the bot wrote with a video, whole and open: often that is the post itself. Its reason may stand in place of the question's own words. */
const wrote = (t, m, v) => { const l = []; let at = 0; for (const g of v.from) { if (v.all.slice(at, at += g.n).some(p => p.video)) l.push(g.text ?? (t.reason ? explained(t.question) : '')) } return l.filter(x => x?.trim()).map(x => note(x, m)).join('') }
/** Many at once, to compare: a line for each option, or of three when no option is known. A press shows one at full size. */
const lines = (v, pub = false) => {
  const one = i => {
    const p = v.l[i], name = v.of[i]?.rest || v.words[i] || bare(p.name)
    return `<figure data-shot="${e(p.id)}">${p.state === 'bad' ? `<p class="sh-gone">Picture can't be shown</p>` : p.small ? `<button class="sh-pic" data-see="${e(p.id)}" aria-label="${alt(v, i)}. Show full size"><img src="${e(p.moves && p.url || p.small)}" width="${p.w}" height="${p.h}" alt=""></button>` : '<div class="sh-gone" role="status">Loading…</div>'}<figcaption><b>${i + 1}</b>${e(cut(name, 80))}</figcaption></figure>`
  }
  const three = l => l.length ? `<div class="sh-line">${l.slice(0, 3).map(one).join('')}</div>${three(l.slice(3))}` : ''
  return `<div class="sh-all">${v.say && !v.films.length ? `<p class="s">${e(cut(v.say, 300))}</p>` : ''}${v.sorts.map(g => `<section>${g.option ? `<h3>${e(g.option)}</h3>` : v.sorts.length > 1 ? '<h3>Not said which option</h3>' : ''}${pub ? '' : films(v, g.l.map(i => v.l[i]).filter(p => p.video))}${three(g.l.filter(i => !v.l[i].video))}</section>`).join('')}</div>`
}
const swap = says => says ? `<button class="sh-swap" data-swap>${says}</button>` : ''
const orca = (t, m) => m.can.has('item.open') ? `<div class="o-acts"><button data-item="${t.n}">Open the item in Orca</button></div>` : '<p>Open the item in Orca</p>'
const none = (t, m, p) => `<div class="sh-none"><p>${gone(p)}</p>${orca(t, m)}</div>`
/** Its own space while it is on its way, where its size is known. */
const wait = p => `<div class="sh-wait" role="status"><svg class="sh-hold" aria-hidden="true" width="${p.w ?? 240}" height="${p.h ?? 240}" viewBox="0 0 ${p.w ?? 240} ${p.h ?? 240}"></svg><span>Loading picture…</span></div>`
const press = (v, i) => { const p = v.l[i]; return `<button class="sh-pic" data-see="${e(p.id)}" aria-label="${alt(v, i)}. Show full size"><img src="${e(p.url)}" width="${p.w}" height="${p.h}" alt=""></button>` }
/** Filled in by `see.mjs`, which knows how large it is drawn. */
const size = p => `<p class="sh-size" data-of="${e(p.id)}" hidden></p>`

/** The window: [class, bar, inside]. `instead`: what the pictures stand in place of, and a press brings back. */
export const windowed = (t, m, v, instead) => {
  const words = v.films.length ? wrote(t, m, v) : '', with1 = words && `<div class="sh-words under">${words}</div>`
  if (v.board) return ['shots flat', `<span>${counted(v.l)}</span>${swap(instead)}`, lines(v) + with1]
  const p = v.l[v.at]
  if (v.n === 1 && p.video) return ['shots flat solo film', `<span>Video</span>${swap(instead)}`, beside(v, [p], words)]
  const pick = v.n > 1 ? `<div class="sh-pick"><div>${v.l.map((x, i) => `<button data-shot="${e(x.id)}"${i === v.at ? ' aria-current="true"' : ''}><span class="th">${x.cover?.small ?? x.small ? `<img src="${e(x.cover?.small ?? x.small)}" alt="">` : `<i>${x.state === 'bad' ? CROSS : ''}</i>`}</span><span class="w">${says(v, i)}</span></button>`).join('')}</div></div>` : ''
  const main = p.video ? films(v, [p]) : p.state === 'bad' ? none(t, m, p) : p.url ? press(v, v.at) + size(p) : wait(p)
  return [`shots ${v.tall ? 'side' : 'flat'}${v.n > 1 ? '' : ' solo'}`, `${v.n > 1 ? `<div class="sh-turn">${turns(`<span aria-live="polite">${nameOf(v, v.at)}</span>`)}</div>` : '<span>Picture</span>'}${swap(instead)}`, `<div class="sh-body">${pick}<div class="sh-main">${main}</div></div>${with1}`]
}
export const back = v => swap(v.films.length === v.n ? v.n > 1 ? 'Videos' : 'Video' : v.films.length ? 'Video and pictures' : v.n > 1 ? 'Pictures' : 'Picture')
/** Under the text for the public, and never a part of it. The videos stand beside that text (`beside`). */
export const under = (t, m, v) => v.films.length === v.n ? '' : `<div class="sh-with"><p class="s">Attached${t.question ? ' to this question' : ''}. Not part of the text above.</p>${v.board ? lines(v, true) : row(v)}</div>`
const row = v => `<div class="sh-row">${v.l.map((p, i) => p.video ? '' : `<figure data-shot="${e(p.id)}"${p.w > p.h * 1.2 ? ' class="w3"' : ''}>${p.state === 'bad' ? `<p class="sh-gone">Picture can't be shown</p>` : p.url ? press(v, i) : wait(p)}<figcaption>${v.n > 1 ? says(v, i) : ''}${p.url ? size(p) : ''}</figcaption></figure>`).join('')}</div>`

/** Beside a question that goes out in public: every picture he should have seen and cannot, by its name. He can still answer. */
export const missing = (t, m, v) => !v || !isPublic(t) ? '' : [...v.l.map((p, i) => [p, nameOf(v, i)]), ...v.l.flatMap(p => p.cover ? [[p.cover, 'Cover']] : [])].map(([p, name]) => p.state !== 'bad' ? '' : `<p class="sh-lost">${name}: ${e(cut(p.name, 80))} can't be shown. ${m.can.has('item.open') ? `<button data-item="${t.n}">Open the item in Orca</button>` : 'Open the item in Orca'}</p>`).join('')

/** The question and its answers once more, for when the real ones are out of sight. `opts`: the buttons as they stand in the question, or
 *  null when there is more to it than one press; then one button goes back up to them. */
export const bar = (question, opts) => `<div class="o-ask${opts ? '' : ' up'}"><p class="o-say" title="${e(question)}">${e(question)}</p>${opts ?? ''}<div class="o-acts to-up"><button data-up>Answer</button></div></div>`

/** Over the whole panel, at its own size. */
export const over = (t, m, v, ask) => {
  const p = v.l[v.at]
  return `<div class="f-top"><p>${v.n > 1 ? `<b>${v.at + 1} of ${v.n}</b>` : `<b>${kind(v, v.at)}</b>`}${e(wordsOf(v, v.at) || v.l[v.at].name)}</p>${v.n > 1 ? `<div class="sh-turn">${turns('')}</div>` : ''}<button class="x" data-smaller>Close ${CROSS}</button></div>${closed(t) ? '' : ask}<div class="f-in" tabindex="0" aria-label="${alt(v, v.at)}">${p.video ? films(v, [p]) : p.state === 'bad' ? none(t, m, p) : p.url ? `<div><img src="${e(p.url)}" width="${p.w}" height="${p.h}" alt="${alt(v, v.at)}"></div>` : wait(p)}</div>`
}
