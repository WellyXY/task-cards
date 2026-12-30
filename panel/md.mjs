// A bot's Markdown as formatted text. `parse` turns it into plain data, `build` makes elements from that: only the tags named here,
// and every word as a text node. Nothing a bot wrote is ever read as HTML, no picture is loaded, and a link is http, https or a task.
const WEB = /^https?:\/\/[^\s<>"]+$/i, ITEM = /^item:(\d{1,9})$/
const web = u => { try { const x = new URL(u); return WEB.test(u) && /^https?:$/.test(x.protocol) && !x.username && !x.password ? x.href : null } catch { return null } }
const last = l => l[l.length - 1]
/* A reply must never hold the page up. One longer than LONG, with more pieces than MANY, or with more signs that begin nothing than ODD,
   is shown whole as plain text; and up to there every step here takes time in step with the length. */
const LONG = 4e4, MANY = 8000, ODD = 2000
let made = 0, odd = 0
const HEAVY = new Error('too much to format')
const count = (n = 1) => { if ((made += n) > MANY) throw HEAVY }
const miss = () => { if (++odd > ODD) throw HEAVY }

/* In a line: { t: text } | { k: 'b' | 'i' | 's', c: [...] } | { k: 'code', t } | { k: 'a', url, c } | { k: 'item', n, c } */
const MARK = [
  [/^(`+)(?!`)([\s\S]*?[^`])\1(?!`)/, m => ({ k: 'code', t: m[2].startsWith(' ') && m[2].endsWith(' ') && m[2].trim() ? m[2].slice(1, -1) : m[2] })],
  [/^!?\[((?:\\.|[^[\]\\]|\[[^[\]]*\])*)\]\(\s*<?((?:[^\s()<>]|\([^\s()]*\))*)>?(?:\s+["'(][^\n]*?["')])?\s*\)/, (m, d) => link(m[2], m[1], d)],
  [/^<(https?:\/\/[^\s<>]+)>/i, m => address(m[1])],
  [/^https?:\/\/[^\s<>"'`|（）「」『』，。；：、！？]+/i, m => { const u = trim(m[0]); return web(u) ? { ...address(u), size: u.length } : null }],
  [/^\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)/, (m, d) => ({ k: 'b', c: inline(m[1], d) })],
  [/^__(?=\S)([\s\S]*?\S)__(?![\w_])/, (m, d) => ({ k: 'b', c: inline(m[1], d) }), true],
  [/^~~(?=\S)([\s\S]*?\S)~~/, (m, d) => ({ k: 's', c: inline(m[1], d) })],
  [/^\*(?=[^\s*])([^*\n]*[^\s*])\*(?!\*)/, (m, d) => ({ k: 'i', c: inline(m[1], d) })],
  [/^_(?=[^\s_])([^_\n]*[^\s_])_(?![\w_])/, (m, d) => ({ k: 'i', c: inline(m[1], d) }), true]
]
const trim = u => {
  let to = u.length, more = u.split(')').length - u.split('(').length
  while (to && '.,;:!?*_~'.includes(u[to - 1])) to--
  while (more > 0 && u[to - 1] === ')') { to--; more-- }
  return u.slice(0, to)
}
/** An address nobody named is shown short: where it goes, and how it ends. */
const address = u => {
  const url = web(u)
  if (!url) return { t: u }
  const x = new URL(url), path = decode(x.pathname).replace(/\/$/, ''), end = last(path.split('/'))
  return { k: 'a', url, c: [{ t: x.hostname.replace(/^www\./, '') + (path ? path.length < 25 && path.split('/').length < 3 ? path : `/…/${end.length > 30 ? end.slice(0, 30) + '…' : end}` : '') }] }
}
const decode = s => { try { return decodeURI(s) } catch { return s } }
const link = (to, label, d) => {
  const item = ITEM.exec(to), url = web(to), c = inline(label, d, true)
  return item ? { k: 'item', n: Number(item[1]), c } : url ? label.trim() && !WEB.test(label.trim()) ? { k: 'a', url, c } : address(url) : { k: 'say', c: label.trim() ? c : [{ t: to }] }
}
const SIGN = /[`![<*_~\\]|https?:\/\//gi
export const inline = (s, depth = 0, inLink = false) => {
  const out = [], text = t => { if (last(out)?.t !== undefined && !last(out).k) last(out).t += t; else if (t) out.push({ t }) }
  if (depth > 5) return [{ t: s }]
  for (let i = 0; i < s.length;) {
    const c = s[i]
    // Up to the next sign that could start something.
    SIGN.lastIndex = i
    const to = SIGN.exec(s)?.index ?? s.length
    if (to > i) { text(s.slice(i, to)); i = to; continue }
    if (c === '\\') { const its = /[!-/:-@[-`{-~]/.test(s[i + 1] ?? ''); text(its ? s[i + 1] : c); i += its ? 2 : 1; continue }
    const rest = s.slice(i, i + 4000), whole = i > 0 && /\w/.test(s[i - 1]) // a_b_c and xhttp:// are only words
    let hit = null
    for (const [re, make, apart] of MARK) {
      if (whole && (apart || /h/i.test(c)) || inLink && /[[h<!]/i.test(c)) continue
      const m = re.exec(rest), x = m && make(m, depth + 1)
      if (x) { hit = [x, x.size ?? m[0].length]; break }
    }
    if (!hit) { miss(); text(c); i++; continue }
    count()
    const [x, size] = hit
    if (x.k === 'say') for (const y of x.c) y.k ? out.push(y) : text(y.t); else if (!x.k) text(x.t); else { delete x.size; out.push(x) }
    i += size
  }
  return out
}

/* The blocks: { k: 'p' | 'h', c } | { k: 'ul' | 'ol', from, l: [blocks] } | { k: 'pre', t } | { k: 'quote', l: blocks } | { k: 'hr' } | { k: 'table', head, rows, to } */
const BULLET = /^(\s*)([-*+•]|\d{1,9}[.)])(?:\s+([^]*)|$)/, RULE = /^\s{0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/, FENCE = /^\s*(`{3,}|~{3,})([^]*)$/, HEAD = /^\s{0,3}(#{1,6})\s+([^]*)$/, QUOTE = /^\s{0,3}>\s?([^]*)$/
const heading = s => { let to = (s = s.trim()).length; while (s[to - 1] === '#') to--; return s.slice(0, to).trimEnd() }
const cells = line => {
  const l = ['']; let code = false
  for (let i = 0, s = line.trim().replace(/^\|/, ''); i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { l[l.length - 1] += '|'; i++; continue }
    if (s[i] === '`') code = !code && s.indexOf('`', i + 1) > 0
    if (s[i] === '|' && !code) l.push(''); else l[l.length - 1] += s[i]
  }
  if (!last(l).trim() && l.length > 1) l.pop()
  return l.map(x => x.trim())
}
const ruled = s => s !== undefined && /\|/.test(s) && /^[\s|:-]+$/.test(s) && cells(s).every(x => /^:?-+:?$/.test(x))
const table = (l, i) => l[i].includes('|') && ruled(l[i + 1]) && cells(l[i]).length === cells(l[i + 1]).length
const width = s => /^\s*/.exec(s)[0].replace(/\t/g, '    ').length
const starts = (l, i) => FENCE.test(l[i]) || HEAD.test(l[i]) || QUOTE.test(l[i]) || RULE.test(l[i]) || BULLET.test(l[i]) || table(l, i)

export const parse = text => {
  const s = String(text ?? '').replace(/\r\n?/g, '\n')
  made = odd = 0
  if (s.length <= LONG) try { return blocks(s.split('\n'), 0) } catch (e) { if (e !== HEAVY) throw e }
  return [{ k: 'plain', t: s }]
}
const blocks = (l, depth) => {
  const out = []
  if (depth > 6) return [{ k: 'p', c: [{ t: l.join('\n').trim() }] }]
  // For each line the next one that is not empty, itself or further down.
  const next = Array(l.length + 1); for (let i = l.length - 1; i >= 0; i--) next[i] = l[i].trim() ? l[i] : next[i + 1]
  for (let i = 0; i < l.length;) {
    const s = l[i]
    let m
    if (!s.trim()) { i++; continue }
    count()
    if ((m = FENCE.exec(s)) && !(m[1][0] === '`' && m[2].includes('`'))) {
      const body = [], end = new RegExp(`^\\s*${m[1][0]}{${m[1].length},}\\s*$`), in_ = width(s)
      for (i++; i < l.length && !end.test(l[i]); i++) body.push(l[i].slice(Math.min(in_, width(l[i]))))
      i++; out.push({ k: 'pre', t: body.join('\n') }); continue
    }
    if (m = HEAD.exec(s)) { out.push({ k: 'h', small: m[1].length > 2, c: inline(heading(m[2])) }); i++; continue }
    if (RULE.test(s)) { out.push({ k: 'hr' }); i++; continue }
    if (QUOTE.test(s)) { const body = []; for (; i < l.length && (m = QUOTE.exec(l[i])); i++) body.push(m[1]); out.push({ k: 'quote', l: blocks(body, depth + 1) }); continue }
    if (table(l, i)) {
      const head = cells(s), to = cells(l[i + 1]).map(x => /^:.*:$/.test(x) ? 'center' : /:$/.test(x) ? 'right' : ''), rows = []
      for (i += 2; i < l.length && l[i].trim() && l[i].includes('|'); i++) { count(head.length); const r = cells(l[i]); rows.push(head.map((_, k) => inline(k === head.length - 1 && r.length > head.length ? r.slice(k).join(' | ') : r[k] ?? ''))) }
      out.push({ k: 'table', head: head.map(x => inline(x)), rows, to }); continue
    }
    if (m = BULLET.exec(s)) {
      const own = width(s), num = /\d/.test(m[2]), list = { k: num ? 'ol' : 'ul', ...num && { from: parseInt(m[2]) }, l: [] }
      for (let b; i < l.length && (b = BULLET.exec(l[i])) && !RULE.test(l[i]) && width(l[i]) <= own + 1 && /\d/.test(b[2]) === num;) {
        const body = [b[3] ?? '']
        // Its own are the lines further in, and those that simply go on.
        for (i++; i < l.length; i++) {
          if (!l[i].trim()) { const n = next[i]; if (n === undefined || width(n) <= own) break; body.push(''); continue }
          if (width(l[i]) <= own && (starts(l, i) || !last(body).trim())) break
          if (width(l[i]) <= own + 1 && BULLET.test(l[i])) break
          body.push(width(l[i]) > own ? l[i].slice(Math.min(width(l[i]), own + 2)) : l[i])
        }
        count(); list.l.push(blocks(body, depth + 1))
        while (i < l.length && !l[i].trim() && next[i] && BULLET.test(next[i])) i++
      }
      out.push(list); continue
    }
    const body = [s.trim()]
    for (i++; i < l.length && l[i].trim() && !starts(l, i); i++) body.push(l[i].trim())
    out.push({ k: 'p', c: inline(body.join('\n')) })
  }
  return out
}

const svg = (doc, d, size, says) => {
  const x = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = doc.createElementNS('http://www.w3.org/2000/svg', 'path')
  x.setAttribute('viewBox', `0 0 ${size} ${size}`); says ? (x.setAttribute('role', 'img'), x.setAttribute('aria-label', says)) : x.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); x.append(p); return x
}
/** Elements for `text`. `title(n)` is what task n is called, { name, needs }, or null when it is not on the board. `own`: a link to a task keeps the bot's words. `line`: a sentence, so only what can stand in one. */
export const build = (text, { title = () => null, doc = document, own = false, line = false } = {}) => {
  const el = (tag, kids = [], cls) => { const x = doc.createElement(tag); if (cls) x.className = cls; x.append(...kids); return x }
  // Not a button: Chrome keeps one in a box of its own, and a long name must go on in the line.
  const go = kids => { const a = el('span', kids, 'link'); a.setAttribute('role', 'link'); a.tabIndex = 0; return a }
  const words = l => l.flatMap(x => {
    if (!x.k) return x.t.split('\n').flatMap((t, i) => i ? [el('br'), t] : [t])
    if (x.k === 'code') return [el('code', [x.t])]
    if (x.k === 'a') { const a = go(words(x.c)); a.dataset.web = x.url; a.title = x.url; a.append(svg(doc, 'M3 2h5v5M8 2L2 8', 10)); return [a] }
    if (x.k === 'item') {
      const { name, needs } = title(x.n) ?? {}
      if (!name) return words(x.c)
      const a = go(own ? words(x.c) : [name]); a.dataset.card = x.n; a.title = `#${x.n} ${name}`; return needs && !own ? [a, ' ', el('span', ['Needs you'], 'need')] : [a]
    }
    return [el({ b: 'b', i: 'em', s: 's' }[x.k], words(x.c))]
  })
  const said = l => l.map(x => x.t ?? said(x.c)).join('')
  // In a narrow place each row stands as a block, and then a cell says itself what it is.
  const cell = (tag, c, to, head) => { const x = el(tag, [el('span', words(c))]); if (to) x.classList.add(to); if (head) x.dataset.h = said(head); return x }
  // A list line that is one paragraph stands without it.
  const inner = l => l.length && l[0].k === 'p' ? [...words(l[0].c), ...l.slice(1).map(one)] : l.map(one)
  const one = b => {
    if (b.k === 'plain') return el('p', [b.t], 'plain')
    if (b.k === 'p') return el('p', words(b.c))
    if (b.k === 'h') return el(b.small ? 'h4' : 'h3', words(b.c))
    if (b.k === 'hr') return el('hr')
    if (b.k === 'pre') return el('pre', [el('code', [b.t])])
    if (b.k === 'quote') return el('blockquote', b.l.map(one))
    if (b.k === 'table') return el('div', [el('table', [el('thead', [el('tr', b.head.map((c, i) => cell('th', c, b.to[i])))]), el('tbody', b.rows.map(r => el('tr', r.map((c, i) => cell('td', c, b.to[i], b.head[i])))))])], `sheet t${Math.min(b.head.length, 6)}`)
    const x = el(b.k, b.l.map(l => { const c = l[0]?.k === 'p' && l[0].c[0]?.t?.match(/^\[([ xX])\]\s+/); if (!c) return el('li', inner(l)); const x = el('li', [svg(doc, c[1] === ' ' ? 'M8 3.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9' : 'M3.5 8.5l3 3 6-7', 16, c[1] === ' ' ? 'Open' : 'Done'), ...inner([{ k: 'p', c: [{ t: l[0].c[0].t.slice(c[0].length) }, ...l[0].c.slice(1)] }, ...l.slice(1)])], 'box'); return x })); if (b.from > 1) x.start = b.from; return x
  }
  return line ? words(inlined(text)) : parse(text).map(one)
}
const inlined = text => { made = odd = 0; try { return inline(text) } catch (e) { if (e !== HEAVY) throw e; return [{ t: text }] } }

/* The same as HTML, for a card, which is drawn as text: `build` writes on this paper in place of a page. Every word and every value goes through `esc`. */
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), VOID = ['br', 'hr']
const paper = say => {
  const createElement = tag => {
    const kids = [], at = {}, dataset = {}, cls = []
    return {
      dataset, append: (...l) => { kids.push(...l) }, setAttribute: (k, v) => { at[k] = v }, classList: { add: c => cls.push(c) },
      set className(c) { cls.push(c) }, set title(v) { at.title = v }, set tabIndex(v) { at.tabindex = v }, set start(v) { at.start = v },
      toString: () => `<${tag}${Object.entries({ ...cls.length && { class: cls.join(' ') }, ...at, ...Object.fromEntries(Object.entries(dataset).map(([k, v]) => [`data-${k}`, v])) }).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}>${VOID.includes(tag) ? '' : `${kids.map(x => typeof x === 'string' ? say(x) : x).join('')}</${tag}>`}`
    }
  }
  return { createElement, createElementNS: (_, tag) => createElement(tag) }
}
/** `say` writes the words themselves, for the marks of a search; it must escape them. `title` as above. */
export const html = (text, { title, say = esc, line } = {}) => build(text, { title, doc: paper(say), own: true, line }).map(x => typeof x === 'string' ? say(x) : x).join('')

/** The same without any signs, in one line: for where there is room for a few words only. */
export const flat = (text, title = () => null) => {
  const line = l => l.map(x => x.k === 'item' ? title(x.n)?.name ?? line(x.c) : x.t ?? line(x.c)).join('').replace(/\s+/g, ' ')
  const one = b => b.c ? line(b.c) : b.l ? b.l.map(x => (Array.isArray(x) ? x : [x]).map(one).join(' ')).join(b.k === 'quote' ? ' ' : '; ') : b.k === 'table' ? b.rows.map(r => r.map(line).filter(Boolean).join(': ')).join('; ') : b.t ?? ''
  return parse(text).map(one).filter(Boolean).join(' ')
}
