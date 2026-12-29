// What he does with the pictures of an open card: another one, full size and back, the steps in their place. And what only a page can
// know: whether the real answers are out of sight, whether they fit on one line, and how large a picture is drawn.
import { nearOf } from './frames.mjs'

const $ = q => document.querySelector(q), flag = (x, k, on) => { if (x.classList.contains(k) !== !!on) x.classList.toggle(k, !!on) }
const TOP = 48, SMALL = .6

export const sees = ({ s, draw, look, shown }) => {
  const one = () => $('#info .one'), bar = () => $('#info .o-ask')
  const stick = () => {
    const o = one(), b = bar()
    if (!o || !b) return
    const real = [...o.querySelectorAll('.o-lead .ask .o-acts')].at(-1), on = !!real && !o.closest('[inert]') && real.getBoundingClientRect().bottom < o.getBoundingClientRect().top + TOP
    if (b.hidden === on) b.hidden = !on
    flag(o, 'stuck', on)
  }
  /** First without "Suggested", then one button that goes up. */
  const fit = () => {
    for (const b of document.querySelectorAll('.o-ask:not(.up)')) {
      const was = b.hidden, acts = b.querySelector('.o-acts'), css = getComputedStyle(b)
      b.hidden = false; delete b.dataset.fit
      const w = b.clientWidth - 2 * parseFloat(css.paddingLeft), room = css.flexDirection === 'column' ? w : w - 216, wide = () => [...acts.children].reduce((n, x) => n + x.offsetWidth + 8, -8) > room
      if (wide()) b.dataset.fit = 'bare'
      if (wide()) b.dataset.fit = 'one'
      b.hidden = was
    }
  }
  const measure = () => {
    for (const p of document.querySelectorAll('#info .sh-size')) {
      const img = p.closest('.sh-main,figure').querySelector('.sh-pic img'), k = img ? img.clientWidth / Number(img.getAttribute('width')) : 0, on = k > 0 && k < SMALL
      if (p.hidden === on) p.hidden = !on
      const text = `Shown at ${Math.round(k * 100)}%.`
      if (on && p.dataset.is !== text) { const b = document.createElement('button'); b.dataset.see = p.dataset.of; b.textContent = 'See full size'; p.replaceChildren(`${text} `, b); p.dataset.is = text }
    }
  }
  /** A line of three is as high as makes it end at the right edge; one with fewer keeps the height of its own. */
  const line = () => {
    for (const x of document.querySelectorAll('#info .sh-line')) {
      const l = [...x.children]
      if (l.length < 3 || !x.clientWidth) continue
      const wide = l.reduce((n, f) => { const i = f.querySelector('img'); return n + (i ? i.getAttribute('width') / i.getAttribute('height') : .72) }, 0), tall = `${Math.floor((x.clientWidth - parseFloat(getComputedStyle(x).columnGap) * (l.length - 1)) / wide)}px`
      if (x.style.getPropertyValue('--tall') !== tall) x.style.setProperty('--tall', tall)
    }
  }
  const settle = () => { line(); fit(); measure(); stick() }
  /** The small one that is chosen stays in sight in its own row or column. */
  const follow = () => {
    const k = $('#info .sh-pick>div'), on = k?.querySelector('[aria-current]')
    if (!on) return
    const a = k.getBoundingClientRect(), b = on.getBoundingClientRect()
    k.scrollLeft += Math.min(0, b.left - a.left - 60) + Math.max(0, b.right - a.right + 60)
    k.scrollTop += Math.min(0, b.top - a.top - 60) + Math.max(0, b.bottom - a.bottom + 60)
  }
  const to = i => {
    const { one: t, pics: v } = shown()
    if (!v) return
    s.seeing = { ...s.seeing, [t.n]: v.l[(i + v.n) % v.n].id }
    draw(); follow()
    if (s.full) { const f = $('#full .f-in'); if (f) f.scrollTop = f.scrollLeft = 0; return }
    // A new picture starts at its top when the old one was scrolled.
    const o = one(), body = $('#info .sh-body')
    if (!o?.classList.contains('stuck') || !body) return
    const over = $('#info .o-bar').getBoundingClientRect().bottom - body.getBoundingClientRect().top
    if (over > 0) o.scrollTop -= over
  }
  const shut = () => {
    if (!s.full) return
    s.full = false; draw(); follow()
    const { pics: v } = shown(), at = v && [...document.querySelectorAll('#info [data-see]')].find(x => x.dataset.see === v.l[v.at].id)
    ;(at ?? $('#info .sh-turn button') ?? $('#detail')).focus({ preventScroll: true })
  }
  /** Back to the real question and its buttons. */
  const up = () => { shut(); const o = one(); if (o) o.scrollTop = 0; stick(); $('#info .o-lead .ask button:not(:disabled)')?.focus({ preventScroll: true }) }
  // Only one plays at a time, and none where he cannot see it: under a picture at full size, or under the chat.
  const hush = but => { for (const x of document.querySelectorAll('.sh-film video')) if (x !== but && !x.paused) x.pause() }
  document.addEventListener('play', ev => hush(ev.target), true)
  const play = async id => {
    const n = shown().one.n
    s.played = { n, ids: [...s.played?.n === n ? s.played.ids : [], id] }; draw()
    const x = document.querySelector(`${s.full ? '#full' : '#info'} .sh-film[data-shot="${CSS.escape(id)}"] video`)
    if (!x) return
    x.focus({ preventScroll: true }); x.closest('.sh-film').scrollIntoView({ block: 'nearest' })
    try { await x.play() } catch { /* its own controls are there, and say how it stands */ }
  }
  return {
    stick, settle, shut, up,
    /** After every draw. */
    drawn: () => { const { one: t, pics: v, row } = shown(); if (s.played && s.played.n !== t?.n) s.played = null; if ($('#info')?.inert) for (const x of document.querySelectorAll('#info .sh-film video')) x.pause(); settle(); void look.need(t?.n ?? null, v ? t.pictures : [], v ? nearOf(v, row, s.full) : []) },
    /** True when the press was for the pictures. */
    click: d => {
      const { one: t, pics: v } = shown()
      if ('smaller' in d) shut()
      else if ('up' in d) up()
      else if (!v) return false
      else if (d.play) void play(d.play)
      else if (d.see) { s.seeing = { ...s.seeing, [t.n]: d.see }; s.full = true; draw(); $('#full .f-in')?.focus({ preventScroll: true }) }
      else if (d.shot) to(v.l.findIndex(p => p.id === d.shot))
      else if (d.turn) to(v.at + Number(d.turn))
      else if ('swap' in d) { s.swapped = !s.swapped; draw(); $('#info .sh-swap')?.focus({ preventScroll: true }) }
      else return false
      return true
    },
    /** Left and right: another picture, unless he types, or the picture itself can go that way. */
    key: ev => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[ev.key], { pics: v, row } = shown(), f = $('#full .f-in')
      if (!by || !v || v.n < 2 || s.chat || ev.metaKey || ev.ctrlKey || ev.altKey || ev.shiftKey || ev.target.closest?.('video,input,textarea,select,[contenteditable]')) return false
      if (s.full ? f && f.scrollWidth > f.clientWidth : row || s.swapped) return false
      to(v.at + by)
      return true
    }
  }
}
