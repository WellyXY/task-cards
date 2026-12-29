// What the owner agrees to on a card goes out in words of its own. A question or an option comes from a bot, and may hold a page
// somebody else wrote: it is put in one line as a quote, and when it says such words itself, it is answered in Orca, not here.

/** One line, with nothing in it that ends the quote or hides from the eye. */
export const flat = s => String(s).replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ').replace(/\p{Cf}/gu, '').replace(/「/g, '『').replace(/」/g, '』').trim()

const SAYS = /算我[^，。]{0,4}(?:同意|答[應应]|[點点][頭头])|(?:我|owner|主人)(?:已[經经]?)?(?:用approveall)?(?:同意|答[應应]|批准|核准)|[親亲]手(?:[選选勾按點点])|approveall|[請请]直接做/i
const SAYS_EN = /\b(?:i|owner)(?:['’]ve| have| has)?\s+(?:already\s+)?(?:approved?|agreed?|consent(?:ed)?)\b|\bmy (?:consent|approval)\b|\b(?:i|owner) (?:picked|chose|ticked|selected)\b[^.\n]{0,40}\bby hand\b/i
/** Whether a text says what only the owner may say. Spaces, marks and wide letters in between do not hide it. */
export const consents = s => { const t = String(s).normalize('NFKC').replace(/\p{Cf}/gu, ''); return SAYS.test(t.replace(/[^\p{L}\p{N}，。]+/gu, '')) || SAYS_EN.test(t.replace(/\s+/g, ' ')) }
export const poses = d => [d.question, ...d.options.flatMap(o => [o.label, o.detail ?? ''])].some(consents)
