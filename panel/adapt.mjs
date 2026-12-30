// The worker's board in, what the page shows out. The only file that knows the worker's field names.
// board.can says what this Orca can do: 'item.open', 'say', 'approve', 'full.open'. Without one the page has no button for it.
import { boxKey } from './keep.mjs'

export const PRIORITIES = ['高', '中', '低'], STAGES = ['想法', '設計', '製作', '檢查', '完成']
/** The data keeps the bots' words; these are what he reads. */
export const LEVELS = { 高: 'High', 中: 'Medium', 低: 'Low' }, STEPS = { 想法: 'Idea', 設計: 'Design', 製作: 'Build', 檢查: 'Check', 完成: 'Done' }
const STATES = { ask: 'Needs you', stuck: 'Stuck', idle: 'Nobody on it', run: 'In progress', wait: 'Waiting', half: 'Nobody on it', todo: 'Not started', done: 'Done' }

/** What an agent that does not run is said to be, the same words in every place; its mark has the same name. Only `stopped` and `problem` say something went wrong, in red until somebody else takes it over (`taken`). */
export const HOW = { permission: 'Waiting for your permission', stopped: 'Stopped before finishing', problem: 'Reported it couldn’t finish', asked: 'Waiting for an answer', helpers: 'Waiting for agents it sent', paused: 'Paused, not finished', unclear: 'No report yet' }
/** One that waits for him: for his yes, or for an answer he has to give in its chat. */
export const ANSWER = 'Waiting for your answer'
const RESTS = ['asked', 'helpers', 'paused', 'unclear']
// Waiting for his yes is not having stopped, and neither is being silent: a silent one still says it works.
const agent = a => ({ id: a.id, title: a.title, says: a.says, since: a.since, allow: a.asksPermission === true, answer: a.asksAnswer === true, taken: a.taken === true, stuck: a.taken !== true && a.pulse.stuckAt !== null && a.pulse.state !== 'quiet' && a.asksPermission !== true, quiet: a.pulse.state === 'quiet' && a.asksPermission !== true, doing: a.pulse.state === 'stopped' && a.pulse.stuckAt === null && a.run === 'stopped' && !a.taken ? 'Just stopped' : a.asksAnswer ? ANSWER : HOW[a.run ?? a.pulse.state] ?? null, rests: a.taken === true || RESTS.includes(a.run ?? a.pulse.state), idle: a.pulse.for, run: a.run ?? null, by: a.by, from: a.from ?? null, aside: a.aside === true })
/** An agent is on one card only; on another that is linked to it too, only the number of that card is known. */
const away = (a, c) => a.main != null && a.main !== c.n
// Bots also write "等你：不用" when nothing waits for him. Counting that would call him for nothing.
const NOTHING = /^\s*(不用|不需要|不必|沒有|沒事|無)\s*([；;，,。.（(]|$)/
const asksOf = c => { const l = c.asks.filter(q => !NOTHING.test(q)); return l.length || c.status !== 'needs_you' ? l : ['The bot needs you on this'] }
// Only Orca says a task is over. A bot may write "階段：完成" and still ask the owner something.
export const closed = c => c.status === 'done' || c.status === 'canceled'
/** Whether another bot's agents have it: they work, or wait and have not handed in. */
const atHand = t => t.handedTo.some(h => h.on)
/** One whose chat Orca does not show yet has just been started. */
const STARTING = 12e4
const atWork = (a, now) => a.asksPermission !== true && (a.run === 'working' || a.run === null && a.pulse.state === 'working' && !!a.since && now - a.since < STARTING)
const stateOf = (c, agents, elsewhere) => closed(c) ? 'done' : c.asks.length || agents.some(a => a.allow) ? 'ask' : agents.some(a => a.stuck) ? 'stuck' : agents.length || elsewhere.length || atHand(c) || c.botWorking ? 'run'
  : c.waitingFor || c.status === 'waiting' ? 'wait' : c.priority === '高' ? 'idle' : c.past && c.status !== 'planned' ? 'half' : 'todo'

const rank = a => a.allow ? 0 : a.stuck ? 1 : a.taken ? 5 : a.quiet ? 2 : a.rests ? 4 : 3
const pri = t => PRIORITIES.indexOf(t.kept)
const ORDER = Object.keys(STATES)
const order = (a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || pri(a) - pri(b) || b.at - a.at || a.n - b.n

const map = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, list = x => Array.isArray(x) ? x : [], str = x => typeof x === 'string' && x.trim() ? x : null
/** The long-term goals: each with its stages and its tasks, and by task which stage of which goal it moves and whether it came out as foretold.
 *  Null when there is nothing to show. A part that is missing, or a number that is on no task, is left out. `sample`: made up, and the page must say so. */
export const goalsOf = board => {
  const g = map(board.goals), on = new Map(board.cards.map(c => [c.n, c])), tasks = {}, of = n => tasks[n] ??= { goals: [], outcome: null }
  const goals = list(g.list).map(map).filter(x => str(x.text)).map((x, i) => {
    const stages = list(x.stages).filter(str), step = v => Number.isInteger(v) && v >= 0 && v < stages.length ? v : null, id = str(x.id) ?? `goal-${i + 1}`
    const cards = [...new Set(list(x.cards))].filter(n => on.has(n)).map(n => ({ n, stage: step(map(x.cardStage)[n]) }))
    for (const { n, stage } of cards) of(n).goals.push({ id, text: x.text, stage, name: stages[stage] ?? null })
    return { id, bot: str(x.bot), text: x.text, because: str(x.because), stages, at: step(x.at), gap: str(x.gap), bet: str(x.bet), cards,
      changes: list(x.changes).map(map).filter(c => str(c.what)).map(c => ({ what: c.what, why: str(c.why) })), rules: list(x.rules).map(map).filter(r => str(r.text)).map(r => ({ text: r.text, isNew: r.isNew === true })) }
  })
  for (const [n, says] of Object.entries(map(g.outcomes))) { const c = on.get(Number(n)); if (c && closed(c) && str(says)) of(c.n).outcome = says }
  const accuracy = str(g.accuracy)
  return goals.length || accuracy || Object.keys(tasks).length ? { sample: g.sample === true, accuracy, list: goals, tasks } : null
}

/** What a row says beside its title: the card's own lines, else what the item says itself, the first step to come and what Orca has it wait for. */
const rowOf = c => { const who = c.waits?.who ?? c.waitingFor?.replace(/^\s*等\s*(?=.)/, '') ?? null, when = c.waits?.when ?? null; return { todo: c.todo ?? c.steps?.find(x => x.state === 'later')?.text ?? null, waits: who || when ? { who, when } : null } }
/** Which goals a task moves, by their ids; a task can move two. */
const aimsOf = (goals, n) => (goals?.tasks[n]?.goals ?? []).map(g => g.id)
/** `held` keeps a card where it was for a while after the owner changes its priority: { [n]: { was, until } }. */
export const adapt = (board, now, can = [], held = {}) => {
  // Only a real link puts an agent on a card; one whose card is a guess stands under "No card".
  const goals = goalsOf(board), linked = a => a.by !== 'guess', guesses = new Map(board.cards.flatMap(c => c.agents.filter(a => !linked(a)).map(a => [a.id, a])))
  const tasks = board.cards.map(c => {
    const mine = c.agents.filter(linked), handedTo = list(c.handedTo), off = mine.filter(a => away(a, c)), elsewhere = [...new Set(off.map(a => a.main))].filter(n => !handedTo.some(h => h.n === n)), rested = elsewhere.filter(n => !off.some(a => a.main === n && ['working', 'quiet'].includes(a.pulse.state))), agents = mine.filter(a => !away(a, c)).map(agent).sort((a, b) => rank(a) - rank(b)), asks = asksOf(c), kept = held[c.n]?.until > now ? held[c.n].was : c.priority
    return { steps: [], ...c, aims: aimsOf(goals, c.n), waitingFor: c.waitingFor?.replace(/^\s*等\s*(?=.)/, '') ?? null, risk: Array.isArray(c.risk) ? c.risk : null, question: closed(c) ? null : c.question ?? null, asks, agents, elsewhere, rested, handedTo, manned: mine.some(a => atWork(a, now)) || handedTo.some(h => h.working > 0), kept, ...rowOf(c), state: stateOf({ ...c, handedTo, asks, priority: kept }, agents, elsewhere), met: c.goals.filter(g => g.state === '過').length }
  }).sort(order)
  return { at: board.at, now, hidden: board.hidden ?? 0, archivedMore: board.archivedMore ?? 0, tasks, goals, can: new Set(can), working: board.working ?? null, loose: { agents: [...board.loose.agents, ...guesses.values()].map(agent).sort((a, b) => rank(a) - rank(b)), past: board.loose.past } }
}

/** What became of one answer: what the worker says, or what this page just did while the worker has not said it yet. Null: not answered. */
export const answerOf = (m, s, key, i) => {
  const x = m.answers?.find(x => x.key === key && x.answers?.some(a => a.i === i)), y = s.asking?.[`${key}:${i}`], is = y && (!x || x.at < y.since || x.stage === 'sending' && y.stage !== 'sending') ? y : x // what this page heard last may be newer than the board
  return !is || is.stage === 'failed' && s.redo?.has(`${key}:${i}`) ? null : { stage: is.stage, note: is.note ?? null, replied: is.state === 'answered', labels: is.labels ?? is.answers?.find(a => a.i === i)?.labels ?? [], closed: is.closed === true }
}
/** The bot's explanation without the question and the options, which Orca writes once more under it and the card shows as buttons. Only when that end is
 *  there character for character; and a line with a reason behind its option stays, since a button does not show it. */
export const explained = q => {
  const text = q?.text?.trim() ?? '', l = q?.decisions ?? []
  const asks = l.map((d, i) => ({ head: `${l.length > 1 ? `${i + 1}. ` : ''}${d.question}`, rows: d.options.map(o => ({ text: `- ${o.label}${o.suggested ? ' (recommended)' : ''}${o.detail ? `: ${o.detail}` : ''}`, more: !!o.detail })) }))
  const end = asks.map(a => [a.head, ...a.rows.map(r => `   ${r.text}`)].join('\n')).join('\n\n').trim(), rest = text.slice(0, -end.length || undefined)
  if (!end || !text.endsWith(end) || rest && !rest.endsWith('\n\n')) return text
  return [rest.trim(), asks.flatMap(a => a.rows.filter(r => r.more).map(r => r.text)).join('\n')].filter(Boolean).join('\n\n')
}
export const DONE = ['sent', 'approved']
/** The questions of a task he has not answered yet, by their place. */
export const left = (t, m, s) => (t.question?.decisions ?? []).map((_, i) => i).filter(i => !DONE.includes(answerOf(m, s, t.question.key, i)?.stage))
/** Every bit of every question whole answered: nothing here waits for him any more, though the bot has not written it down yet. */
export const answered = (t, m, s) => !!t.question && !left(t, m, s).length && !t.agents.some(a => a.allow)
/** The last thing he wrote about it, when the card is his again although the bot had that: `back` says why. */
export const returned = (t, m) => t.handed ? null : (x => x?.back ? x : null)(m.said.find(x => x.kind !== 'answer' && x.n === t.n))
/** His words for it have left the box and it is not known yet how that went. What he wrote before this question is no reply to it. */
const going = (t, s) => s.drafts?.[boxKey(t.botId, t.n)]?.sending === true || Object.values(s.sent ?? {}).some(x => x.n === t.n && !x.held && !x.before)
/** The parts of its question he has not answered at all, by their place. */
export const unanswered = (t, m, s) => (t.question?.decisions ?? []).map((_, i) => i).filter(i => !answerOf(m, s, t.question.key, i))
/** He answered it, or wrote to its bot, and that is with the bot now: it is no longer his, though Orca still asks until the bot acts. Never consent to anything.
 *  Which of three: 'sending' (from his press on, and over when it fails), 'sent' (with the bot), 'busy' (he replied to this very question, it is still open, and an agent works on the card now).
 *  By the question's own event, not by its key: the bot may rewrite its card first. `mine` was just sent from here and is on no board yet. */
export const handed = (t, m, s) => {
  if (closed(t) || t.state !== 'ask' || t.agents.some(a => a.allow)) return false
  const q = t.question, sent = i => m.answers.some(x => x.n === t.n && x.event === q.event && DONE.includes(x.stage) && x.answers.some(a => a.i === i))
  const said = m.said.filter(x => x.n === t.n), words = said.filter(x => x.kind !== 'answer')
  if (answered(t, m, s) || !!q?.event && q.decisions.every((_, i) => sent(i)) || words.some(x => x.withBot === true || x.mine === true && !x.before && x.at > m.at)) return 'sent'
  if (words.some(x => x.going === true) || going(t, s) || !!q && q.decisions.every((_, i) => [...DONE, 'sending'].includes(answerOf(m, s, q.key, i)?.stage))) return 'sending'
  // An answer is a reply to its own question only: with another one untouched the card is still his.
  const all = !!q && q.decisions.every((_, i) => said.some(x => x.kind === 'answer' && x.replied === true && x.answers.some(a => a.i === i)))
  return t.manned && (t.replied === true || words.some(x => x.replied === true) || all) ? 'busy' : false
}
export const isPublic = t => !!t.risk?.includes('Public')
/** Every text of the card for the public, in order. */
export const publicOf = t => t.public ? [t.public, ...t.publicMore ?? []] : []
/** What goes out in public has to be there word for word before he can say yes. Bots quote it, line by line or as a block; when nothing is quoted, the card says that it is not here. */
export const lacks = t => { const x = t.question?.text ?? ''; return t.publicBroken || t.publicCut ? true : t.public || !t.question ? false : isPublic(t) ? !/^\s*(?:>+\s*[^\s>]|```)/m.test(x) : !t.risk && !x.trim() }
/** Not answered in the list at all: words of consent in the answer, or a text he cannot read here that is, or may be, for the public. */
export const shut = (t, d) => d.poses || lacks(t)
/** How a question stands in the list before he touches it: the suggestion is filled in, and ticked only when the card says there is no risk.
 *  What came, or changed, after he opened the list (`atOpen` is what was there then) is not ticked by itself. One that takes a single
 *  answer has nothing filled in when two are suggested, and neither has one that is not answered here. */
export const tickOf = (t, i, s) => {
  const key = `${t.question.key}:${i}`, d = t.question.decisions[i], all = d.options.flatMap((o, k) => o.suggested ? [k] : []), no = shut(t, d), picks = no || !d.multi && all.length > 1 ? [] : all
  return !no && s.ticks?.get(key) || { picks, on: picks.length > 0 && t.risk?.length === 0 && (!s.atOpen || s.atOpen.has(key)), hand: false }
}
/** Every question on the board now, by the key its row has. */
export const questions = b => new Set((b?.cards ?? []).flatMap(c => (c.question?.decisions ?? []).map((_, i) => `${c.question.key}:${i}`)))

export const isStuck = t => t.agents.some(a => a.stuck)
export const isRunning = t => t.botWorking || t.elsewhere.length > 0 || atHand(t) || t.agents.some(onIt)
/** It has the task and nothing went wrong: one that waits keeps its card where it was, but only one that `works` is counted as working. */
export const onIt = a => !a.stuck && !a.allow
export const works = a => onIt(a) && !a.rests
/** One agent can work for several tasks: it is still one agent. */
const once = l => { const m = new Map(); for (const x of l) if (!m.has(x.a.id)) m.set(x.a.id, x); return [...m.values()] }
/** Every agent once, the stopped ones first, then the longest running; `t` is null when it is on no task. */
export const crewOf = m => once([...m.tasks.flatMap(t => t.agents.map(a => ({ a, t }))), ...m.loose.agents.map(a => ({ a, t: null }))]).sort((x, y) => rank(x.a) - rank(y.a) || (x.a.since ?? m.now) - (y.a.since ?? m.now))
/** `pasts` is every past result read so far, by item. All words must match somewhere on the card. */
export const search = (tasks, q, pasts = {}) => {
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean), out = []
  for (const t of tasks) {
    const at = [['', `${t.short ?? ''}\n${t.title}\n${t.name ?? ''}`], ['', `${t.bot} #${t.n} ${stateName(t)} ${STEPS[t.stage] ?? ''} ${LEVELS[t.priority] ?? ''} ${t.stage ?? ''} ${t.priority}`], ['About', t.what], ['Now', t.now], ...(t.steps ?? []).map(x => ['Step', x.text]), ['Before', t.before?.text], ['After', t.after?.text], ['Public text', publicOf(t).join('\n')], ...t.asks.map(x => ['Needs you', x]), ['Waiting for', [t.waits?.who, t.waits?.when].filter(Boolean).join(' ')], ['Still to do', t.todo], ['Conclusion', t.result], ['Still open outside', t.outside], ['Link', t.links?.map(x => `${x.name ?? ''} ${x.site}`).join('\n')],
      ...t.agents.map(a => ['Agent', `${a.title}: ${a.says ?? ''}`]), ...(pasts[t.n] ?? (t.last ? [t.last] : [])).map(r => ['Past result', `${r.title}: ${r.verdict?.why ?? r.first} ${r.body ?? ''}`]),
      ...t.goals.map(g => ['Done when', `${g.text} ${g.proof}`]), ['Your words', t.said], ['Next', t.next], ['Biggest gap', t.worst], ['Bot’s guess', t.guesses], ['Done when', t.doneMeans]].filter(x => x[1])
    let score = 0, hit = null
    const all = words.every(w => {
      const i = at.findIndex(x => x[1].toLowerCase().includes(w))
      if (i < 0) return false
      if (!i) score += 9; else if (at[i][0]) { score++; if (!hit) { const s = at[i][1], p = s.toLowerCase().indexOf(w); hit = [at[i][0], (p > 20 ? '…' : '') + s.slice(p > 20 ? p - 12 : 0, p + 80)] } } else score += 4
      return true
    })
    if (all) out.push({ t, hit, score })
  }
  return out.sort((a, b) => b.score - a.score || order(a.t, b.t))
}

/** The one column a task is in, the one Orca says, but for what cannot wait: what asks him something is his, and one with an agent
 *  is in progress, also when it is finished or not begun. */
export const COLUMNS = { todo: 'To do', do: 'In progress', wait: 'Waiting', you: 'Needs you', done: 'Done' }
export const columnOf = t => t.state === 'ask' && !t.handed || t.agents.some(a => a.allow) ? 'you' : t.handed ? 'do' : isStuck(t) ? 'do' : closed(t) && !t.agents.some(a => a.run) ? 'done' : isRunning(t) ? 'do' : t.waitingFor || t.status === 'waiting' ? 'wait' : t.status === 'planned' ? 'todo' : 'do'
/** What he may put away: not what needs him, and not what goes on. */
export const mayArchive = t => !t.archived && ['done', 'wait', 'todo'].includes(columnOf(t))
const placeOf = a => a.allow ? 'you' : 'do'
const manned = t => t.agents.some(a => a.run) || atHand(t), weight = t => t.priorityBy === 'none' ? 1.5 : pri(t)
// In Waiting the level stands on the row, so the order is the one he reads there: what nobody set comes last, what he set himself first in its level.
const level = t => t.priorityBy === 'none' ? 3 : PRIORITIES.indexOf(t.priority)
/** Every column with what is in it, in the order it is read: { t } is a task, { a } an agent on no task. Its length is the number on top and at its name.
 *  `moved` are the numbers of cards just given to another bot: they lead, so what he said is seen to have worked. */
export const columns = (tasks, alone = [], moved = () => false) => {
  const cols = Object.fromEntries(Object.keys(COLUMNS).map(k => [k, []]))
  for (const t of tasks) cols[columnOf(t)].push({ t })
  for (const k in cols) cols[k].sort(({ t: a }, { t: b }) => k === 'done' ? !!a.dropped - !!b.dropped || b.at - a.at : k === 'wait' ? level(a) - level(b) || !!b.byOwner - !!a.byOwner || b.moved - a.moved || a.n - b.n : k === 'do' && (moved(b) - moved(a) || manned(b) - manned(a)) || weight(a) - weight(b) || b.moved - a.moved || a.n - b.n)
  for (const a of alone) cols[placeOf(a)].push({ a })
  return cols
}
/** Of the whole board, not of what is filtered: what waits for the owner, every stopped agent, and every one only silent for an hour (`t` is null when it is on no task). */
export const alarm = m => { const l = crewOf(m); return { asks: m.tasks.filter(t => columnOf(t) === 'you'), stuck: l.filter(x => x.a.stuck), quiet: l.filter(x => x.a.quiet) } }
/** A task's state in words. One whose agents are only silent is not called stopped. */
export const stateName = t => t.handed ? COLUMNS.do : t.state === 'run' && t.agents.some(a => a.quiet) ? 'No activity' : closed(t) && columnOf(t) !== 'done' ? isStuck(t) ? STATES.stuck : COLUMNS[columnOf(t)] : STATES[t.state]
const TALKED = 18e5
// "3 小時", "2 件" and "第 3 輪" count something, "Node 18" and "v3" name something else; "12 分給" hands out card 12.
const COUNTED = /^\s*(?:[%:：/.-]\s*\d|[%％A-Za-z]|[個件張條次天秒點月日週周年份位人輪步倍元塊頁行句題版種項字萬千百]|小時|時|分(?![給派配])|鐘|號\s*(?:以前|之前|前|以後|之後|後)|以上|以下|左右)/
/** The open cards a sentence names, as #12 or just 12. */
export const named = (text, cards) => {
  const open = new Set(cards.filter(c => !closed(c)).map(c => c.n)), out = new Set(), s = String(text ?? '')
  for (const x of s.matchAll(/\d+/g)) {
    const before = s.slice(0, x.index), after = s.slice(x.index + x[0].length)
    if (!open.has(Number(x[0])) || !/#$/.test(before) && (/[\d.:：/=-]$|第\s*$|月\s*$/.test(before) || /[A-Za-z]\s*$/.test(before) && !/(?:task|card)\s*$/i.test(before) || COUNTED.test(after))) continue
    out.add(Number(x[0]))
  }
  return [...out]
}
/** Puts what he said to the bots on the board. A sentence belongs to its card, or to the first one it or its outcome names.
 *  `m.told` is the one shown at the box: what he just sent (`latest`), else one that belongs to no card; it is shown nowhere else.
 *  `talk` is the rest of it on a card, `told` the one of those worth showing in the list.
 *  `mine` was just sent and may not be on the board yet; `hushed` he put away. */
export const withTalk = (m, board, { open = null, mine = [], hushed = new Set(), latest = null }) => {
  const all = new Map([...mine, ...board.talk ?? []].map(x => [x.id, x])), on = new Set(m.tasks.map(t => t.n))
  const talk = [...all.values()].sort((a, b) => b.at - a.at).map(x => ({ ...x, home: on.has(x.n) ? x.n : named(x.text, m.tasks)[0] ?? named(x.changed, m.tasks)[0] ?? null }))
  const fresh = talk.filter(x => !hushed.has(x.id) && m.now - x.at < (x.state === 'answered' ? TALKED : 864e5))
  // What he answered on a card is said on that card, never at the box. In the list the newest stands for all; on an open card only what is about it, or what he just said.
  const spoke = fresh.filter(x => x.kind !== 'answer'), now = talk.find(x => x.id === latest), told = now ?? (open === null ? spoke[0] : spoke.find(x => x.home === open)) ?? null
  // A card without steps already has the bot's own comment on it: the same words are not there twice.
  const twice = open !== null && told?.onItem && told.home === open && !!m.tasks.find(t => t.n === open)?.words
  return { ...m, told: twice ? null : told, said: talk, answers: talk.filter(x => x.kind === 'answer'), botName: id => board.bots?.find(b => b.id === id)?.name ?? 'bot',
    tasks: m.tasks.map(t => ({ ...t, talk: talk.filter(x => x.home === t.n) })) }
}
/** Which bot a sentence goes to, and which cards it is about. The bot is the one he picked, else that of the open card,
 *  else the one he spoke to last, else the one with the most open tasks. A card he only names never changes it. `n` goes along only to the card's own bot: another may not touch it. */
export const aim = (board, { open = null, text = '', picked = null, talk = [] }) => {
  const cards = open === null ? named(text, board.cards) : [open], card = board.cards.find(c => c.n === cards[0]), ids = new Set((board.bots ?? []).map(b => b.id)), count = new Map()
  for (const c of board.cards) if (!closed(c)) count.set(c.botId, (count.get(c.botId) ?? 0) + 1)
  const last = [...talk, ...board.talk ?? []].sort((a, b) => b.at - a.at)[0]?.bot
  const bot = [picked, open === null ? null : card?.botId, last, ...[...count].sort((a, b) => b[1] - a[1]).map(x => x[0]), ...ids].find(id => ids.has(id)) ?? null
  return { bot, cards, n: cards.length === 1 && card?.botId === bot ? card.n : null }
}
