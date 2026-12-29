// What a bot quotes in its explanation as the words that go out. No DOM.
// Only a quote (`>` or a fenced block) right under a line that calls it a draft counts. As soon as one part is in doubt the answer
// is null, and he is shown all of the explanation: a draft too many to read is better than one he never saw.
const LABEL = /(?:草稿|擬稿)(?:\s*(?:[（(][^）)]*[）)]|\d+))?\s*[：:]?$|^(?:the\s+)?(?:\S+\s+){0,2}draft(?:\s+(?:of|for|reply|comment|post|message|\d+)\b[^.!?]*)?\s*[：:]?$/i
const LOOSE = /(?:草稿|擬稿|\bdraft\b)[^：:]{0,30}[：:]/i
const bare = l => l.replace(/[*_`]|^\s*#+\s*/g, '').trim()

/** The text in runs of quoted and other lines, without the signs of the quote. Null in `open`: a fence that never ends. */
export const parts = text => {
  const out = [], add = (kind, l, fresh) => { const x = out.at(-1); if (x?.kind === kind && !fresh) x.lines.push(l); else out.push({ kind, lines: [l] }) }
  let fence = null
  for (const l of String(text ?? '').split(/\r?\n/)) {
    const f = /^\s*(`{3,}|~{3,})/.exec(l)?.[1]
    if (fence) { if (f && f[0] === fence[0] && f.length >= fence.length && !l.trim().slice(f.length)) fence = null; else out.at(-1).lines.push(l) }
    else if (f) { fence = f; out.push({ kind: 'fence', lines: [] }) }
    else if (/^\s*>/.test(l)) add('quote', l.replace(/^\s*>[ \t]?/, ''))
    else add('text', l)
  }
  return { list: out, open: !!fence }
}

/** Every draft in it, each with the line that names it: [{ label, text }]. Null: there is none, or it is not certain which part is one. */
export const drafts = text => {
  const { list, open } = parts(text), out = []
  if (open) return null
  for (const [i, x] of list.entries()) {
    const next = list[i + 1]
    if (x.kind === 'text') {
      const said = x.lines.filter(l => l.trim()), last = said.at(-1)
      // A quote that goes on without its sign, and a draft that is named but not quoted, cannot be told from the rest.
      if (i && x.lines[0].trim()) return null
      if (said.some(l => (LABEL.test(bare(l)) || LOOSE.test(bare(l))) && !(l === last && next && LABEL.test(bare(l))))) return null
      continue
    }
    const words = x.lines.join('\n').trim(), before = list[i - 1], above = before?.kind === 'text' ? before.lines.filter(l => l.trim()).at(-1) : null
    if (!words) return null
    if (above && LABEL.test(bare(above))) out.push({ label: bare(above).replace(/\s*[：:]$/, ''), text: words })
    else if (!above && before && out.length && before.kind === 'text') out.at(-1).text += `\n\n${words}` // only an empty line between: it goes on
    else return null
  }
  return out.length ? out : null
}
