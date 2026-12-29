// The card a bot writes at the bottom of an item's description: after `<!-- card -->`, one
// "欄名：值" per line. What is above the mark is the owner's own text and is left alone.
// 公開文字 is the one that has to come back character for character: its lines stand under it, each after "> ".
import { made } from './links.mjs'

export const STAGES = ['想法', '設計', '製作', '檢查', '完成']
export const PRIORITIES = ['高', '中', '低']
export const MET = ['過', '沒過', '沒驗', '等你看']
const NONE = /^(沒有|無|還沒有|-|—)?$/
// Bots also write "等你：不用；發不發你決定" when nothing waits for him.
const NOTHING = /^(目前|現在|暫時|先|還)?(不用|不需要|無需|不必|沒有|沒事|無|none|no)(等?[你他])?\s*([；;，,。.、（(]|$)/i
const KNOWN = /^(短名|說明|步驟|改前|改後|問題|理由|意思|公開文字|去處|在做|現在|風險|任務|原話|優先級|階段|條件\d+|原話對照|差距|最大差距|下一步|我猜的|等你|翻案|貼文|在等|還要做|結論|外面|交給|成品)$/
// Only for the rows of Waiting and Done, whom the work was given to, and the links to what was made. They say nothing about a question, so they stand outside `raw`: writing one asks him nothing again.
const ROW = /^(在等|還要做|結論|外面|交給|成品)$/

/** The names in English. They count on a card whose first line with a known name is in English; a card that begins in Chinese is read as it always was. */
const ENGLISH = { 'short name': '短名', about: '說明', step: '步驟', before: '改前', after: '改後', why: '理由', priority: '優先級', risk: '風險', 'still to do': '還要做', 'waiting for': '在等', result: '結論', 'open elsewhere': '外面', output: '成品', 'handed to': '交給', where: '去處', 'public text': '公開文字', meaning: '意思' }
const LEVEL = { high: '高', medium: '中', low: '低' }
const nameOf = line => { const cut = line.search(/[：:]/); return cut < 1 ? null : line.slice(0, cut).trim() }
const inEnglish = name => name && Object.hasOwn(ENGLISH, name.toLowerCase()) ? ENGLISH[name.toLowerCase()] : null
/** A value in English as the Chinese one it stands for. */
const said = (name, value) => name === '優先級' ? value.replace(/^(high|medium|low)\b/i, l => LEVEL[l.toLowerCase()]).replace(/\bguess(?:ed)?\b/i, '猜') : name !== '風險' && /^none$/i.test(value) ? '沒有' : value
export const PUBLIC = /^[ \t]*(?:公開文字|public text)[ \t]*[：:]/im

const DOING = { 做完: 'done', 現在: 'now', 之後: 'later', done: 'done', now: 'now', later: 'later' }
/** "狀態｜一句話". A state nobody knows leaves the step out: a guess would tell him that something is done when it is not. */
const steps = lines => lines.flatMap(l => { const [, state, text] = /^([^｜|]*)[｜|](.*)$/.exec(l) ?? [], is = DOING[state?.trim().toLowerCase()]; return is && text.trim() ? [{ state: is, text: text.trim() }] : [] })
/** "一句話｜數字"; the number may be missing. */
const half = l => { const [text, number] = (l ?? '').split(/[｜|]/).map(s => s.trim()); return text ? { text, number: number || null } : null }

/** "誰或什麼｜什麼時候"; either may be missing. */
const waits = l => { const [who, ...rest] = (l ?? '').split(/[｜|]/).map(s => NONE.test(s.trim()) ? '' : s.trim()), when = rest.filter(Boolean).join(' '); return who || when ? { who: who || null, when: when || null } : null }

/** "哪個 bot｜#它的卡片"; the number may be missing. */
const given = l => { const [, bot, n] = /^(.*?)[\s｜|]*(?:#(\d+))?$/.exec(l.trim()) ?? []; return bot ? [{ bot: bot.split(/[｜|]/)[0].trim(), n: n ? Number(n) : null }] : [] }

/** What stands after the last mark, and `early`: from the first one up to there, as it is written. A mark in a text that is quoted is a part of that text. */
const below = about => {
  const marks = [...String(about ?? '').matchAll(/^(?![ \t]*>).*?<!-- card -->/gm)].map(m => m.index + m[0].length)
  return marks.length ? { card: about.slice(marks.at(-1)), early: about.slice(marks[0], marks.at(-1)) } : null
}

/* A card is read only when it is written as the guide says: in doubt about one line, he would be shown a part as if it were all. */
const QUOTE = /^[ \t]*> ?([^]*)$/
const ONCE = ['短名', '說明', '改前', '改後', '問題', '風險', '在做', '現在']
/** Whether one that may stand once stands twice, or the places to go do not fit the texts: one before each, or none at all.
 *  `to`: the 去處 lines before each text, and last those after them all. */
const wrong = (f, to) => {
  const count = name => f[name]?.length ?? 0, texts = to.slice(0, -1), written = texts.flat().filter(v => !NONE.test(v)).length
  return ONCE.some(name => count(name) > 1) || count('意思') > Math.max(1, texts.length) || to.at(-1).length > (texts.length ? 0 : 1)
    || texts.some(l => l.length > 1 || l.length !== texts[0].length) || ![0, texts.length].includes(written)
}

export const RISKS = ['Public', 'Spends money', 'Deletes']
/** What may need his own yes: null when the bot wrote nothing or a word nobody knows, [] when it wrote None. In doubt it is null. */
const risks = lines => {
  const said = lines.flatMap(l => l.split(/[／/、，,]/)).map(s => s.trim().toLowerCase()), out = RISKS.filter(r => said.includes(r.toLowerCase()))
  return said.length && said.every(s => s === 'none' || RISKS.some(r => r.toLowerCase() === s)) ? out : null
}

export const fields = about => {
  const at = below(about)
  if (!at) return null
  const f = Object.create(null), goals = [] // f: every line of a name, in order
  const all = at.card.split('\n'), row = new Set(), texts = [], to = [[]] // for the public, in order, and where each goes
  let last = null, broken = PUBLIC.test(at.early), goesOut = broken // `goesOut`: something in it is, or may be, for the public
  const first = all.filter(l => !QUOTE.test(l)).map(l => nameOf(l.trim())).find(n => KNOWN.test(n) || inEnglish(n)), english = !!inEnglish(first)
  for (let i = 0; i < all.length; i++) {
    const l = all[i], line = l.trim(), cut = line.search(/[：:]/), own = nameOf(line), name = english && inEnglish(own) || own
    // What he said may run over several lines, and hold a colon of its own.
    if (line && last === '原話' && !KNOWN.test(name)) { f.原話.push(line); continue }
    if (QUOTE.test(l)) { broken = goesOut = true; continue }
    const value = english ? said(name, line.slice(cut + 1).trim()) : line.slice(cut + 1).trim()
    // The text for the public is the last thing on a card: what follows, but for the next text and where that goes, may be a line of it that lost its sign.
    if (line && texts.length && name !== '公開文字' && name !== '去處') broken = true
    if (!name) continue
    last = name
    if (ROW.test(name) && !texts.length) row.add(i) // after a text for the public it may be a line of that
    if (name === '公開文字') {
      const text = [], none = value && NONE.test(value)
      for (let q; i + 1 < all.length && (q = QUOTE.exec(all[i + 1])); i++) text.push(q[1])
      if (none && !text.length) { if (texts.length) broken = true; continue }
      goesOut = true
      if (value || !text.some(l => l.trim())) broken = true
      texts.push(text.join('\n')); to.push([]); continue
    }
    if (name === '去處') to.at(-1).push(value)
    if (/^條件\d+$/.test(name)) {
      const [text, state, source, tries, proof] = value.split('｜').map(s => s.trim())
      goals.push({ text, state: MET.includes(state) ? state : '沒驗', source: source ?? '', tries: tries ?? '', proof: proof ?? '' })
    } else (Object.hasOwn(f, name) ? f[name] : f[name] = []).push(value)
  }
  const lines = name => (f[name] ?? []).filter(v => !NONE.test(v)), text = name => lines(name).join('\n') || null
  const one = (name, allowed) => allowed.find(v => lines(name).at(-1)?.startsWith(v)) ?? null
  const posts = lines('貼文').map(v => { const [, file, state] = /^([^｜]*?\.md|[^｜]*(?=｜))\s*(?:[｜，,；;]\s*(.*))?$/.exec(v) ?? []; return file ? { file: file.trim(), state: state || null } : { file: null, state: v } })
  const level = lines('優先級').at(-1) ?? '', guessed = /猜/.test(level)
  const publicBroken = broken || wrong(f, to), out = publicBroken ? [] : texts, risk = risks(f.風險 ?? [])
  return {
    short: lines('短名').at(-1) ?? null, now: lines('現在').at(-1) ?? null, // What goes out in public is public, whatever the line says.
    risk: goesOut ? ['Public', ...(risk ?? []).filter(r => r !== 'Public')] : publicBroken && !risk?.length ? null : risk,
    what: lines('說明').at(-1) ?? null, steps: steps(lines('步驟')), before: half(lines('改前').at(-1)), after: half(lines('改後').at(-1)), reason: text('理由'), meaning: text('意思'),
    public: out[0] ?? null, publicMore: out.slice(1), publicBroken, where: publicBroken ? null : lines('去處').join('; ') || null, // in the order of the texts
    todo: lines('還要做').at(-1) ?? null, waits: waits(lines('在等').at(-1)), result: lines('結論').at(-1) ?? null, outside: lines('外面').at(-1) ?? null, given: lines('交給').flatMap(given), made: lines('成品').flatMap(made),
    raw: at.early + all.filter((_, i) => !row.has(i)).join('\n'), doing: lines('在做').at(-1) ?? null,
    task: text('任務'), said: text('原話'), stage: one('階段', STAGES), priority: one('優先級', PRIORITIES), guessedPriority: guessed, ownPriority: !guessed && /[（(].*?(?:你|他|她|主人|owner).*?(?:說|选|選|定|要|指|said|chose|set)/i.test(level),
    goals, gap: goals.length ? count(goals) : text('差距'), worst: text('最大差距'), next: text('下一步'), guesses: text('我猜的'),
    ask: lines('問題').filter(v => !NOTHING.test(v)).join('\n') || null, you: lines('等你').filter(v => !NOTHING.test(v)).join('\n') || null, overturned: text('翻案'), posts
  }
}
/** Counted here, so it cannot disagree with the conditions listed under it. */
const count = goals => [`${goals.length} 條過 ${goals.filter(g => g.state === '過').length}`, ...MET.slice(1).map(s => [s, goals.filter(g => g.state === s).length]).filter(x => x[1]).map(x => x.join(' '))].join('，')

/** Verdicts in a comment: "判決：過｜一句白話｜ctx_…", any number of lines. */
export const verdicts = text => [...(text ?? '').matchAll(/^[ \t]*判決[：:]([^｜\n]+)｜(.*)｜[ \t]*(ctx_[0-9a-f]+)[ \t\r]*$/gm)]
  .map(m => ({ id: m[3], state: m[1].trim(), why: m[2].trim() }))
