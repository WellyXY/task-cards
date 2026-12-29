// Whose hands a task is in, when a bot gave its work to another bot. Orca writes that down nowhere, so only two things say it:
// an agent that is linked to both items, and the line 交給 on the card. Never a title that looks the same.
const CLOSED = ['done', 'canceled']
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * [{ bot, botId, n, status, working, on, paused }], one for each item it went to, or for each bot when no item is known.
 *   n, status: the other item; null when the card names none, or one that is not there or not that bot's.
 *   working: how many agents work there now. Each is counted on the card where it is shown (`main`), and here only told of.
 *   on: one of them has neither handed in nor stopped, so the work is not back, also while nobody works. paused: that one ended its turn well.
 * `running` is every agent with its `main`; `says` is what the card's own lines say: [{ bot, n }].
 */
export const handedOf = (i, says, running, itemOf) => {
  if (CLOSED.includes(i.status)) return []
  const works = l => new Set(l.filter(a => a.run === 'working').map(a => a.session ?? a.id)).size, how = l => ({ working: works(l), on: l.some(a => a.run && a.run !== 'stopped'), paused: l.some(a => a.run === 'paused') }), out = new Map()
  const put = (o, l) => out.set(o.n, { bot: o.bot, botId: o.botId, n: o.n, status: o.status, ...how(l) })
  const linked = Map.groupBy(running.filter(a => a.by === 'link' && a.items.includes(i.n) && a.main !== null && a.main !== i.n), a => a.main)
  for (const [n, l] of linked) { const o = itemOf.get(n); if (o && o.botId !== i.botId) put(o, l) }
  const loose = []
  for (const { bot, n } of says ?? []) {
    if (same(bot, i.bot)) continue
    const o = n === null ? null : itemOf.get(n)
    if (o && same(bot, o.bot)) put(o, CLOSED.includes(o.status) ? [] : running.filter(a => a.main === n))
    else loose.push(bot)
  }
  // One that names no item says nothing new about a bot that is there already.
  for (const bot of loose) if (![...out.values()].some(x => same(x.bot, bot))) out.set(`:${bot.trim().toLowerCase()}`, { bot, botId: null, n: null, status: null, ...how([]) })
  return [...out.values()]
}
