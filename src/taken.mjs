// Whether somebody went on with what an agent did not finish. Orca writes that down nowhere, so it is worked out from times only:
// another agent linked to the same item began after this one did, and is at it now or finished after this one ended.
const began = (i, id) => i.links.find(l => l.kind === 'dispatch' && (l.latest ?? l.ref) === id)?.startedAt ?? null

/** `end`: when agent `id` stopped or reported. `agents` are on the item now, `past` are its results. */
export const takenOver = (i, id, end, agents, past) => {
  const from = began(i, id), later = x => x.id !== id && x.by === 'link' && began(i, x.id) > from
  return from !== null && (agents.some(a => later(a) && !['stopped', 'unclear'].includes(a.run)) || past.some(r => later(r) && r.state === 'done' && r.at >= end))
}
