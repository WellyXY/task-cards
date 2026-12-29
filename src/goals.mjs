// The long-term goals, from ~/.orca-task-cards/goals.json. Another program writes that file, so nothing in
// it is taken on trust: a part that is wrong is left out and named in the log, and the rest is shown.
// No file means no goals. Nothing is ever made up here.
import fs from 'node:fs'
import path from 'node:path'
import { size } from './fit.mjs'

const BIGGEST = 1 << 20, ROOM = 1e5 // of the file, and of what the panel gets
const LONGEST = 500, MOST = 30
const isMap = x => !!x && typeof x === 'object' && !Array.isArray(x)

/** `has(n)`: whether there is such an item. `drop(what)` hears of every part that is left out. */
export const checked = (raw, has, drop) => {
  const text = (x, where) => {
    const why = typeof x !== 'string' || !x.trim() ? 'missing' : x.length > LONGEST ? 'too long' : /<\/?[a-z!][^>]*>/i.test(x) ? 'has HTML' : null
    if (why) drop(`${where}（${why}）`)
    return why ? null : x.trim()
  }
  const rows = (x, where, make) => {
    if (!Array.isArray(x)) { drop(`${where} (not a list)`); return [] }
    if (x.length > MOST) drop(`${where} (more than ${MOST})`)
    return x.slice(0, MOST).flatMap((v, i) => { const at = `${where} ${i + 1}`; if (!isMap(v)) { drop(`${at} (not an entry)`); return [] } return make(v, at) ?? [] })
  }
  const card = k => /^[1-9]\d{0,8}$/.test(k) && has(Number(k))
  const ids = new Set()
  const goal = (g, at) => {
    const id = text(g.id, `${at} id`), says = text(g.text, `${at} text`)
    if (!id || !says) return null
    if (ids.has(id)) { drop(`${at} (id used twice)`); return null }
    ids.add(id)
    // Stages are named by their place, so one bad name would move all that point past it.
    const named = Array.isArray(g.stages) && g.stages.length <= MOST ? g.stages.map((s, i) => text(s, `${at} stages ${i + 1}`)) : null
    if (!named) drop(`${at} stages (not a list, or too many)`)
    const stages = named?.every(Boolean) ? named : [], step = (v, where) => { const ok = Number.isInteger(v) && v >= 0 && v < stages.length; if (!ok) drop(`${where} (no such stage)`); return ok }
    const cards = [...new Set(Array.isArray(g.cards) ? g.cards : (drop(`${at} cards (not a list)`), []))].filter(n => { const ok = Number.isInteger(n) && card(String(n)); if (!ok) drop(`${at} cards (no item ${String(n).slice(0, 20)})`); return ok })
    if (!isMap(g.cardStage)) drop(`${at} cardStage (not a map)`)
    const cardStage = Object.fromEntries(Object.entries(isMap(g.cardStage) ? g.cardStage : {}).filter(([n, v]) => {
      if (!cards.includes(Number(n)) || !card(n)) { drop(`${at} cardStage (${n.slice(0, 20)} is not in this goal)`); return false }
      return step(v, `${at} cardStage ${n}`)
    }))
    return {
      id, bot: text(g.bot, `${at} bot`), text: says, because: text(g.because, `${at} because`), stages, at: step(g.at, `${at} at`) ? g.at : null, gap: text(g.gap, `${at} gap`), bet: text(g.bet, `${at} bet`),
      changes: rows(g.changes, `${at} changes`, (c, w) => { const what = text(c.what, `${w} what`), why = text(c.why, `${w} why`); return what && why && { what, why } }),
      rules: rows(g.rules, `${at} rules`, (r, w) => { const says = text(r.text, `${w} text`); return says && { text: says, isNew: r.isNew === true } }),
      cards, cardStage
    }
  }
  let room = ROOM
  const fits = (x, where) => { room -= size(x) + 1; if (room < 0) drop(`${where} (too much in all)`); return room >= 0 }
  const list = rows(raw.list, 'list', goal).filter((g, i) => fits(g, `list ${i + 1}`))
  const accuracy = text(raw.accuracy, 'accuracy')
  if (!isMap(raw.outcomes)) drop('outcomes (not a map)')
  const outcomes = Object.fromEntries(Object.entries(isMap(raw.outcomes) ? raw.outcomes : {}).flatMap(([n, v]) => {
    if (!card(n)) { drop(`outcomes (no item ${n.slice(0, 20)})`); return [] }
    const says = text(v, `outcomes ${n}`)
    return says && fits([n, says], `outcomes ${n}`) ? [[n, says]] : []
  }))
  // Made-up goals must say so on the page; whoever wrote them here may not lose that.
  return { sample: raw.sample === true, list, accuracy, outcomes }
}

/** `get(has)` reads the file again only when it changed. A file that cannot be read leaves the last good one. */
export const goals = ({ dir, log = () => {} }) => {
  const file = path.join(dir, 'goals.json')
  let mark = null, raw = null, told = ''
  const say = s => { if (s && s !== told) log(`goals.json：${s}`); told = s }
  return {
    get: has => {
      let bad = ''
      try {
        const s = fs.statSync(file), is = `${s.ino} ${s.size} ${s.mtimeMs}`
        if (is !== mark) {
          if (s.size > BIGGEST) throw new Error('the file is too big')
          const x = JSON.parse(fs.readFileSync(file, 'utf8'))
          if (!isMap(x)) throw new Error('there are no goals in it')
          raw = x; mark = is
        }
      } catch (e) {
        if (e.code === 'ENOENT') { mark = raw = null; told = ''; return null }
        bad = `cannot be read (${e instanceof SyntaxError ? 'not whole JSON' : e.message})${raw ? ', the last good one is used' : ''}`
      }
      if (!raw) { say(bad); return null }
      const out = [], r = checked(raw, has, x => out.push(x))
      say([bad, out.length && `left out ${out.length}: ${out.slice(0, 8).join(', ')}${out.length > 8 ? '…' : ''}`].filter(Boolean).join('; '))
      return r
    }
  }
}
