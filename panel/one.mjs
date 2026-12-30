// One task, opened: what it is, how it stands, what he has to answer, one picture of the work, and the rest under Details.
// The look and the words are the approved design. No DOM; every text from outside goes through e(), hl(), said() or note().
import { answered, answerOf, closed, columnOf, explained, LEVELS, onIt, PRIORITIES, publicOf, returned, STAGES, STEPS, works } from './adapt.mjs'
import { top } from './away.mjs'
import { line, turn } from './chat.mjs'
import { drafts } from './drafts.mjs'
import { files, olderFiles } from './files.mjs'
import { back, bar, beside, missing, under, windowed } from './frames.mjs'
import { hands } from './handed.mjs'
import { links, older } from './links.mjs'
import { trail } from './trail.mjs'
import { began, brief, came, CROSS, cut, e, exact, goes, goesOut, halted, hl, isPublic, lacking, lastWords, lacks, long, many, nameOf, note, plain, POSES, RISK, said, span, state, stamp, stepNow, there, thereSays, TICK, tile, time, toward, verdict, wants, fold } from './view.mjs'

/* Each bot's picture: its mark and the ground behind the window, by its place among the bots. Five tones, light to deep. */
const BOTS = [
  ['#6fa8f5', '#1f2d45', '<path d="M6.5 7.5L10 11l-3.5 3.5M12 14.5h4"/>', ['#8795a8', '#566a86', '#3d4e68', '#283447', '#18202c']],
  ['#ef7fb2', '#42212f', '<path d="M11 6l5 9.3H6z"/>', ['#b08d9c', '#87606f', '#5f4150', '#3d2a34', '#22181d']],
  ['#a99cf5', '#2e2a45', '<circle cx="8.4" cy="11" r="2.9"/><circle cx="13.6" cy="11" r="2.9"/>', ['#8d88a8', '#625c82', '#484363', '#302c44', '#1d1b2a']],
  ['#5cc4bb', '#1c3837', '<rect x="6" y="6" width="6.5" height="6.5" rx="1.4"/><rect x="9.8" y="9.8" width="6.5" height="6.5" rx="1.4"/>', ['#85a09c', '#527370', '#3a5653', '#263b39', '#172423']],
  ['#aeb8c8', '#2c3038', '<path d="M11 5.8L16.2 11 11 16.2 5.8 11z"/>', ['#9b9fa8', '#6e737e', '#4c515b', '#30343b', '#1c1e22']],
  ['#d59bd8', '#3b2a3e', '<path d="M6.2 16v-4.8a4.8 4.8 0 0 1 9.6 0V16z"/>', ['#a48ba8', '#79607e', '#544159', '#362a39', '#1f1821']]
]
const NOBODY = ['#aeb8c8', '#2c3038', '<circle cx="11" cy="11" r="4.5"/>', BOTS[4][3]]
const mark = ([c, b, d]) => `<svg class="o-mark" viewBox="0 0 22 22" aria-hidden="true"><rect width="22" height="22" rx="6" fill="${b}" stroke="none"/><g stroke="${c}" stroke-width="1.7">${d}</g></svg>`
/** A bot's own mark, as it stands beside its name. */
export const face = (board, id) => mark(BOTS[tile(board, id)] ?? NOBODY)
// Light haze above, three blurred ridges, deep at the foot, and a fine grain against bands.
const ground = ([a, b, c, d, f]) => `<svg class="o-sky" viewBox="0 0 652 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g-sky" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${d}"/></linearGradient><radialGradient id="g-haze" cx=".74" cy="0" r=".62"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><filter id="g-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  .09 0 0 0 -.03"/></filter><filter id="g-1" filterUnits="userSpaceOnUse" x="-200" y="-200" width="1052" height="880"><feGaussianBlur stdDeviation="26"/></filter><filter id="g-2" filterUnits="userSpaceOnUse" x="-200" y="-200" width="1052" height="880"><feGaussianBlur stdDeviation="16"/></filter></defs><g stroke="none"><rect width="652" height="480" fill="url(#g-sky)"/><rect width="652" height="480" fill="url(#g-haze)"/><path d="M-60 190C60 110 150 130 250 190S470 250 720 130V540H-60Z" fill="${c}" filter="url(#g-1)"/><path d="M-60 300C90 230 190 330 330 320S560 220 720 270V540H-60Z" fill="${d}" filter="url(#g-2)"/><path d="M-60 420C120 350 260 440 400 420S600 370 720 390V560H-60Z" fill="${f}" filter="url(#g-2)"/><rect width="652" height="480" filter="url(#g-grain)"/></g></svg>`
// view.mjs and this file use each other, so nothing of it may be used before both are read.
const sign = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`, CHEV = sign('M6 3.5L10.5 8 6 12.5'), BACK = sign('M10 3.5L5.5 8l4.5 4.5'), vh = s => `<span class="vh">${s}</span>`

/* How it stands. Whether he has something to do is the first thing it says. */
const STANDS = { planned: ['off', 'Not started'], in_progress: ['', 'In progress'], waiting: ['off', 'Waiting'], needs_you: ['', 'In progress'], done: ['done', 'Done'], canceled: ['off', 'Dropped'] }
const stands = (t, m, s) => {
  const says = (k, text) => `<p class="o-state ${k}">${k === 'done' ? TICK : '<i></i>'}${text}</p>`, halt = t.agents.find(a => a.stuck), quiet = t.agents.find(a => a.quiet)
  if (columnOf(t) === 'you' && !answered(t, m, s)) return says('you', 'Needs you')
  if (halt) return says('bad', halted(halt))
  if (t.handed === 'sending') return says('', 'Sending to the bot…')
  if (t.handed === 'busy') return says('', `In progress. ${t.unheard} You can still answer.`)
  if (t.handed && !answered(t, m, s) && t.question?.decisions.some((_, i) => !answerOf(m, s, t.question.key, i))) return says('', 'Waiting for the bot. You can still answer.')
  if (t.question || t.handed) return says('', `${t.question?.decisions.every((_, i) => answerOf(m, s, t.question.key, i)?.stage === 'approved') ? 'Approved' : 'Sent to bot'}. Nothing for you to do.`)
  const [k, name] = STANDS[t.status] ?? ['', 'In progress']
  return says(k, `${name}. ${quiet ? `No activity for ${span(quiet.idle)}.` : 'Nothing for you to do.'}`)
}

/* What waits for him: the question, why, and the answers. Pressing one sends it at once only when the bot wrote that there is no risk. */
const MEANS = { Public: 'This will be posted publicly.', 'Spends money': 'This spends money.', Deletes: 'This deletes something.' }
const sure = (t, d, i, picks, shown) => `<div class="sure" role="group" aria-label="Send this answer?">${!shown && isPublic(t) && t.question.text?.trim() ? `<div class="draft">${goesOut(t.question.text.trim())}</div>` : ''}<p class="o-say">Send this answer?</p><p>${picks.map(k => goes(d.options[k])).join('<br>')}</p>${t.risk?.length ? `<p class="s">${t.risk.map(r => MEANS[r] ?? `${e(r)}.`).join(' ')}</p>` : t.risk ? '' : '<p class="s">The bot did not write whether this is public, spends money or deletes anything.</p>'}<div class="o-acts"><button class="go1" data-yes="${i}">Send</button><button data-no="${i}">Cancel</button></div></div>`
const inOrca = (t, m) => m.can.has('item.open') ? `<div class="o-acts"><button data-item="${t.n}">Open in Orca</button></div>` : `<p class="o-why">Answer in ${e(cut(t.bot, 40))}'s chat</p>`
// A narrow panel draws no break, so a space stands before each.
const lines = (v, m) => said(v, m).replace(/<br>/g, ' <br class="wide">')
/** What he is asked: a sentence stands as the heading it is; one with lines of its own is a text. */
const ask = (v, m, s) => /\n/.test(v.trim()) ? `<div class="o-text">${note(v, m, s.q)}</div>` : `<p class="o-say">${said(v, m, s.q)}</p>`
const answers = (t, m, s, d, i) => {
  const picks = s.conf?.[`${t.question.key}:${i}`]
  return `<div class="o-acts">${d.options.map((o, k) => `<button class="${o.suggested ? 'go1' : ''}${picks?.includes(k) ? ' on' : ''}"${d.multi ? ` aria-pressed="${!!picks?.includes(k)}"` : ''} data-ans="${i}" data-k="${k}"${o.detail ? ` title="${e(cut(o.detail, 300))}"` : ''}${m.can.has('approve') ? '' : ' disabled'}>${e(o.label)}${o.suggested ? '<small>Suggested</small>' : ''}</button>`).join('')}</div>`
}
/** The question for the line under Back: only while it has buttons he can press, and with these only when one press is all there is to it. */
const again = (t, m, s) => {
  const q = t.question
  if (!q || closed(t) || t.publicCut || t.publicBroken || !m.can.has('approve')) return ''
  const open = q.decisions.map((d, i) => ({ d, i })).filter(({ d, i }) => !d.poses && !answerOf(m, s, q.key, i)), x = open[0]
  return !x ? '' : bar(brief(x.d.question), q.decisions.length > 1 || x.d.multi || lacks(t) || s.conf?.[`${q.key}:${x.i}`]?.length ? null : answers(t, m, s, x.d, x.i))
}
const asked = (t, m, s, shown, v, win) => {
  const q = t.question, whole = !!s.folds?.[`q-${q?.key}`]
  // Nothing here to answer while he cannot see what would go out: the card is not written well, or the board had no room for the text and his details have not brought it yet.
  const gone = !!t.publicCut || !!t.publicBroken, coming = !!t.publicCut && (!s.past || s.past.ok && s.past.card?.question?.key !== q?.key)
  // Where no buttons are shown, the options stand only in the text.
  const text = gone ? q?.text?.trim() : explained(q)
  // Without a reason of its own the bot's explanation stands there, unless it is already in the window.
  const why = t.reason ? `<p class="o-why">${lines(t.reason, m)}</p>` : text && win && !t.publicCut ? `<div class="o-why brief">${note(text, m, s.q)}</div>` : text && !shown && !t.publicCut ? `<div class="o-why brief${whole ? '' : ' cut'}">${note(text, m, s.q)}</div><button class="o-all" data-fold="q-${e(q.key)}" data-on="${whole ? '' : 1}" aria-expanded="${whole}">${whole ? 'Show less' : 'Show more'}</button>` : ''
  const unseen = missing(t, m, v)
  const one = (d, i) => {
    const was = answerOf(m, s, q.key, i), picks = s.conf?.[`${q.key}:${i}`]
    const opts = answers(t, m, s, d, i)
    return `<div class="qq">${ask(d.question, m, s)}${i ? '' : why + unseen}${was ? `${was.labels.length ? `<p class="o-why">${e(was.labels.join(', '))}</p>` : ''}<div class="o-acts">${state(was, t, i)}</div>` : d.poses ? `<p class="o-why">${d.options.map(goes).join('<br>')}</p><p class="lacks">${POSES}</p>` : gone ? '' : picks?.length ? (d.multi ? opts : '') + sure(t, d, i, picks, shown) : opts}</div>`
  }
  const allow = t.agents.filter(a => a.allow).map(a => `<div class="qq"><p class="o-say">${wants(a)}</p><div class="o-acts"><button data-open="${e(a.id)}">Open the agent</button></div></div>`).join('')
  if (closed(t)) return allow
  const wrote = returned(t, m), mine = wrote ? `<div class="qq"><p class="o-why">You wrote: ${e(cut(wrote.text, 300))}</p><div class="o-acts"><span class="state ${wrote.state === 'answered' ? 'amber' : 'red'}"><span>${e(cut(wrote.back, 200))}.</span><button class="link" data-chat="${t.n}">Check chat</button></span></div></div>` : ''
  if (q && coming) return `${q.decisions.map(one).join('')}<p class="o-why">Loading the full text…</p>${allow}`
  if (q) return q.decisions.map(one).join('') + mine + (lacks(t) ? `<p class="lacks">${lacking(t)}</p>` : '') + (lacks(t) || !m.can.has('approve') || q.decisions.some(d => d.poses) ? inOrca(t, m) : '') + allow
  return t.asks.map((x, i) => `<div class="qq">${ask(x, m, s)}${!i && t.reason ? `<p class="o-why">${lines(t.reason, m)}</p>` : ''}</div>`).join('') + mine + (t.asks.length ? inOrca(t, m) : '') + allow
}
const halts = t => { const a = columnOf(t) !== 'you' && t.agents.find(a => a.stuck); return a ? `<p class="o-why">${e(cut(plain(a.says?.trim() || a.title), 300))}</p><div class="o-acts"><button data-open="${e(a.id)}">Open the agent</button></div>` : '' }

/* The window: the text for the public first, then before and after, then the steps. What is not written is not there. */
/** The text character for character; what stands in backticks has a ground of its own and keeps them. */
const words = text => exact(text).replace(/`[^`\n]+`/g, '<code>$&</code>')
const publicText = (t, m) => {
  const own = publicOf(t), l = own.length ? own.map((text, i) => ({ label: `Text ${i + 1} of ${own.length}`, text })) : !t.question || t.publicBroken || t.publicCut || !isPublic(t) ? null : drafts(t.question.text)
  const body = l?.map(d => `<div>${l.length > 1 ? `<span class="s">${e(d.label)}</span>` : ''}${words(d.text)}</div>`).join('')
  return body ? ['public', e(t.where ?? 'Public'), `${t.meaning ? `<p class="o-mean">${lines(t.meaning, m)}</p>` : ''}<div class="o-word${t.meaning ? '' : ' alone'}"><p class="s">${closed(t) ? 'Word for word' : 'Will be posted, word for word'}</p><div class="o-post">${body}</div></div>`] : null
}
const half = (x, after) => `<div${after ? ' class="aft"' : ''}><span class="k">${e(x.text)}</span>${x.number ? `<b>${after ? TICK : ''}${e(x.number)}</b>` : ''}</div>`
const SAID = { done: 'Done', now: 'Now', later: 'Later' }
const step = (state, says, html) => `<li class="${state}"><span class="m">${state === 'done' ? TICK : '<i></i>'}</span><span>${vh(`${says}: `)}${html}</span></li>`
const both = t => t.before && t.after ? ['ba', 'Before and after', `<div class="o-ba">${half(t.before)}${half(t.after, true)}</div>`] : t.before || t.after ? ['ba', t.after ? 'After' : 'Before', `<div class="o-ba">${half(t.after ?? t.before, !!t.after)}</div>`] : null
const stepsOf = t => t.steps?.length ? ['steps', 'Steps', `<ul class="o-steps">${t.steps.map(x => step(x.state, SAID[x.state], e(x.text))).join('')}</ul>`] : null
/** How far it is, under its state: a bar, how many steps are done and the one it is at; else its stage. A press unfolds the steps there.
 *  Nothing when the window has the steps itself, unless they stand there in place of pictures. Nobody's steps or stage are guessed. */
const PARTS = STAGES.slice(0, 4)
const meter = l => `<span class="o-far" aria-hidden="true">${l.map(k => `<u class="${k}"></u>`).join('')}</span>`
const progress = (t, m, s, inWindow, pictured) => {
  const l = t.steps ?? [], plan = stepsOf(t)
  if (!plan) {
    const k = PARTS.indexOf(t.stage)
    return closed(t) || !t.stage ? '' : `<p class="o-prog">${k < 0 ? '' : meter(PARTS.map((_, i) => i < k ? 'on' : i === k && t.status !== 'planned' ? 'at' : ''))}<span class="w">${k < 0 ? `Stage: ${e(STEPS[t.stage] ?? t.stage)}` : `Stage ${k + 1} of 4: ${e(STEPS[t.stage])}`}</span></p>`
  }
  if (inWindow && !pictured) return ''
  const now = closed(t) ? '' : stepNow(t, m, s), next = closed(t) || l.some(x => x.state === 'now') ? '' : plain(l.find(x => x.state === 'later')?.text), on = !inWindow && !!s.folds?.steps
  const body = `${meter(l.map(x => ({ done: 'on', now: closed(t) ? '' : 'at' })[x.state] ?? ''))}<span class="w"><b>${l.filter(x => x.state === 'done').length} of ${l.length} done</b>${now || next ? ` · ${now ? 'Now' : 'Next'}: ${hl(now || next, s.q)}` : ''}</span>`
  return inWindow ? `<p class="o-prog">${body}</p>` : `<button class="o-prog" data-fold="steps" data-on="${on ? '' : 1}" aria-expanded="${on}" title="${on ? 'Hide the steps' : 'Show all steps'}">${body}${CHEV}</button>${on ? plan[2] : ''}`
}
/** What stands in the window when there is no text for the public and no picture. */
const work = t => t.before && t.after ? both(t) : stepsOf(t) ?? both(t)
/** One sentence where there is no window: the bot's own Now, else what Orca knows. */
const sentence = (t, m) => {
  const a = t.agents.find(onIt)
  return t.now ? plain(t.now) : t.unheard ? t.unheard : closed(t) && t.closeNote ? cut(plain(t.closeNote).split('\n')[0], 200) : closed(t) ? '' : t.waitingFor ? `Waiting for ${plain(t.waitingFor)}` : a ? a.title : t.botWorking ? `${t.bot} is working on it` : t.elsewhere.length ? thereSays(t) : t.status === 'planned' ? 'Not started yet' : ''
}
/* Details */
const CHECK = { 過: ['p', 'Passed'], 沒過: ['f', 'Failed'], 沒驗: ['n', 'Not checked yet'], 等你看: ['n', 'For you to check'] }
const STEP = { new: 'Card made', planned: 'Not started', in_progress: 'In progress', waiting: 'Waiting', needs_you: 'Needs you', done: 'Done', canceled: 'Dropped' }
const part = (label, body) => body ? `<section><h3>${label}</h3>${body}</section>` : ''
const some = (l, n, key, s, draw, cls = '') => { const to = s.more?.[key] ?? n; return l.length ? `<ul class="${cls}">${l.slice(0, to).map(draw).join('')}</ul>${l.length > to ? `<button class="o-all" data-more="${key}" data-to="${l.length}">Show all ${l.length}</button>` : ''}` : '' }
/** His own words, the newest day first where each line has one. */
const hisWords = t => { const l = (t.said ?? '').split('\n').filter(x => x.trim()), at = x => { const d = /^(\d{1,2})-(\d{1,2})(?!\d)/.exec(x); return d ? d[1] * 100 + +d[2] : null }; return l.every(x => at(x) !== null) ? l.reverse().sort((a, b) => at(b) - at(a)) : l }
const past = (t, m, s) => {
  if (!t.past) return ''
  if (!s.past) return '<p class="s">Loading…</p>'
  if (!s.past.ok) return `<p class="red">Couldn't load: ${e(s.past.error)}</p>`
  const l = s.past.past, to = s.more?.past ?? 3, all = l.length + (s.past.left ?? 0)
  return `<div class="o-rows">${l.slice(0, to).map(r => { const on = r.id === s.result, [says, color] = verdict(r); return `<button class="o-row" data-result="${e(r.id)}" aria-expanded="${on}"><span class="d">${stamp(r.at)}</span><span>${hl(cut(plain(r.subject || r.title), 300), s.q)}</span>${color === 'red' || says === 'Stopped' || r.told && !r.verdict || r.state === 'failed' && !r.verdict ? `<em class="${color}">${e(cut(says, 40))}</em>` : ''}</button>${on ? `<div class="body"><p class="s">${e(cut(r.title, 300))} · <span class="${color}">${e(cut(says, 40))}</span>${r.verdict?.why ? `: ${e(cut(plain(r.verdict.why), 500))}` : ''}</p>${note((s.bodies?.[r.id] ?? r.body) || r.subject, m, s.q)}</div>` : ''}` }).join('')}</div>${all > Math.min(to, l.length) ? `<button class="o-all" data-more="past" data-to="${all}">Show all ${all}</button>` : ''}`
}
const check = s => (g, i) => {
  const [k, says] = CHECK[g.state] ?? CHECK.沒驗, on = !!s.folds?.[`chk-${i}`], body = `<span class="m">${{ p: TICK, f: CROSS }[k] ?? '<i></i>'}</span><span class="t">${hl(plain(g.text), s.q)}</span><span class="r">${says}</span>`
  return `<li class="o-chk ${k}">${g.proof ? `<button data-fold="chk-${i}" data-on="${on ? '' : 1}" aria-expanded="${on}">${body}</button>${on ? `<p class="proof">${hl(plain(g.proof), s.q)}</p>` : ''}` : `<div>${body}</div>`}</li>`
}
const post = (p, s) => !p ? '' : part(`Post${p.state ? `: ${e(p.state)}` : ''}`, (p.ok ? p.posts.map(x => fold(`post-${e(x.id)}`, e(x.label), '', () => `<div class="body">${e(x.text)}</div><button class="btn" data-copy="${e(x.id)}">Copy</button>`, s)).join('') : '') + (p.error ? `<p class="s" title="${e(p.error)}">${e(p.error.replace(/\/\S*\//g, ''))}${p.file ? `: ${e(p.file)}` : ''}</p>` : ''))
/** Beside a question stands only what the question's key covers, and a bot may rewrite this line at any time: then it is here. */
const aside = (t, m) => t.question ? hands(t, m) : ''
const agents = (t, m, s) => t.agents.length ? `<div class="o-rows">${t.agents.map(a => `<button class="o-run" data-open="${e(a.id)}" title="Open this agent in Orca"><span>${hl(cut(a.title), s.q)}</span><em class="${a.stuck ? 'red' : a.allow || a.quiet ? 'amber' : ''}">${time(a, m)}</em>${a.says?.trim() ? `<p>${hl(cut(plain(a.says), 300), s.q)}</p>` : ''}</button>`).join('')}</div>${there(t)}${aside(t, m)}` : there(t) + aside(t, m)
const BY = { owner: 'You set it', guess: 'A guess by the bot', bot: 'Set by the bot' }
const about = (t, m, s, shown) => {
  const level = t.priorityBy === 'none' ? '' : t.priority, goal = toward(t, m)
  const rows = [['Risk', t.risk ? t.risk.map(r => RISK[r] ?? e(r)).join(', ') || 'None' : t.question ? 'Not stated' : ''],
    ['Priority', closed(t) ? '' : `<select data-level="${t.n}" data-is="${level}" aria-label="Priority" title="${BY[t.byOwner ? 'owner' : t.priorityBy] ?? 'Priority'}">${level ? '' : '<option value="" disabled selected>Choose</option>'}${PRIORITIES.map(p => `<option value="${p}">${LEVELS[p]}</option>`).join('')}${t.priorityBy === 'owner' ? '<option value="bot">Let the bot decide</option>' : ''}</select>`],
    ['Stage', closed(t) ? '' : t.stage ? e(STEPS[t.stage] ?? t.stage) : ''],
    ['Now', t.now && shown ? `${hl(plain(t.now), s.q)}${t.nowAt ? ` <span class="s">${stamp(t.nowAt)}</span>` : ''}` : ''],
    ['Waiting for', hl(plain(t.waitingFor), s.q)], ['Next', hl(plain(t.next), s.q)], ['Biggest gap', hl(plain(t.worst), s.q)], ['How it ended', note(t.closeNote, m, s.q)], ['Came out', e(m.goals?.tasks[t.n]?.outcome)],
    ['Task', nameOf(t) === t.title ? '' : hl(t.title, s.q)], ['In Orca', nameOf(t) === t.name || t.name === t.title ? '' : hl(t.name, s.q)], ['Done when', note(t.doneMeans, m, s.q)],
    ['Goal', e(goal)], ['Bot’s guess', hl(plain(t.guesses), s.q)], ['Changed', hl(plain(t.overturned?.replace(/^\d+（(.*)）$/, '$1')), s.q)]]
  return `<ul class="o-about">${rows.filter(r => r[1]).map(([k, v]) => `<li class="o-row"><span class="d">${k}</span><span>${v}</span></li>`).join('')}</ul>${m.can.has('item.open') ? `<button class="o-all" data-item="${t.n}">Open in Orca</button>` : ''}`
}
/** Everything he and the bot said about this task, the newest last. */
const talk = (t, m, s) => {
  if (!t.talk.length) return ''
  return `<div class="msgs" role="log" aria-live="polite">${[...t.talk].reverse().map(x => turn(x, m)).join('')}</div>${m.kept ? `<button class="o-all" data-fold="kept" data-on="${s.folds?.kept ? '' : 1}" aria-expanded="${!!s.folds?.kept}">Where is this kept?</button>${s.folds?.kept ? `<p class="s kept">${e(m.kept)}</p>` : ''}` : ''}`
}

/** { html, ask, row }: the card, the line with its question and answers, and whether its pictures stand in a row under the text for the public. */
export const one = (t, m, s, v = null) => {
  const bot = BOTS[tile(m.board, t.botId)] ?? NOBODY, pub = publicText(t, m), shown = !!pub, plan = work(t), told = t.steps?.length ? null : trail(t, m, s, sentence(t, m), lastWords(t, m, s)), rest = plan ?? (pub ? null : told)
  const inWin = !!v && !shown && !(s.swapped && rest), win = pub ?? (inWin || plan), ask = v ? again(t, m, s) : ''
  const box = pub ? [pub[0], pub[1], v ? beside(v, v.films, pub[2]) + under(t, m, v) : pub[2]] : inWin ? windowed(t, m, v, rest?.[1]) : v ? [rest[0], `<span>${rest[1]}</span>${back(v)}`, rest[2]] : rest
  const left = [stepsOf(t) ?? told, both(t)].filter(x => x && (pub || x[0] !== rest?.[0])), text = t.question?.text?.trim(), open = s.folds?.det ?? !!s.q?.trim()
  const more = () => `${part('Older links', older(t, s))}${part('Older files', olderFiles(t, m, s))}${left.map(x => part(x[1], x[2])).join('')}${part(t.agents.some(works) ? `${many(t.agents.filter(works).length, 'agent')} working` : 'Agents', agents(t, m, s))}${part('You said', some(hisWords(t), 2, 'd-said', s, x => `<li>${hl(x, s.q)}</li>`, 'o-said'))}${part('Checks', some(t.goals, 5, 'd-checks', s, check(s)))}${part('Past results', past(t, m, s))}${part('History', some(told && s.past?.trail ? [] : s.past?.history ?? [], 3, 'd-history', s, x => `<li class="o-row"><span class="d">${stamp(x.at)}</span><span>${STEP[x.to] ?? e(x.to)}</span></li>`))}
${text && (t.reason || shown || explained(t.question) !== text) ? part('What the bot wrote', `<div class="long">${note(text, m, s.q)}</div>`) : ''}${s.past?.ok ? post(s.past.post, s) : ''}${part('About', about(t, m, s, !!win))}${t.talk.length ? `<div id="talk">${part(`Chat with ${e(cut(t.bot, 40))}`, talk(t, m, s))}</div>` : ''}`
  return { ask, row: !!v && shown, html: `<div${v ? ' id="pictured"' : ''} class="one scroll ${box?.[0] ?? 'none'}${v ? ' has' : ''}" data-tile="${tile(m.board, t.botId)}"><div class="o-top"><button class="o-back" data-back>${BACK}Back</button>${top(t)}<span>${began(t, m.now, true)}#${t.n}</span>${ask.replace('>', ' hidden>')}</div>
${m.told ? line(m.told, m) : ''}<div class="o-lead"><h2 id="t1">${hl(nameOf(t), s.q)}</h2>${t.what ? `<p class="o-what">${said(t.what, m, s.q)}</p>` : ''}${links(t, s)}${stands(t, m, s)}${progress(t, m, s, box?.[0] === 'steps', !!v)}${files(t, m, s)}${t.question ? '' : hands(t, m)}<div class="ask">${asked(t, m, s, shown, v, inWin)}</div>${halts(t)}</div>
<div class="o-ground">${ground(bot[3])}${box ? `<div class="o-win"><div class="o-bar">${box[1]}</div>${inWin ? box[2] : `<div class="o-in">${box[2]}</div>`}</div>` : ''}</div>
<p class="o-by">${mark(bot)}<b>${e(cut(t.bot, 40))}</b>${t.doing ? `<span>${hl(plain(t.doing), s.q)}</span>` : ''}</p>${came(t, m)}
<div class="o-det"><button class="o-more" data-fold="det" data-on="${open ? '' : 1}" aria-expanded="${open}">Details${CHEV}</button>${open ? `<div class="o-in2">${more()}</div>` : ''}</div></div>` }
}
