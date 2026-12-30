// What stands where nothing is, on both pages: one quiet line in an empty section, and one to someone with no items yet. It asks nothing of him.
const HINTS = { you: 'Nothing needs your answer right now.', do: 'No item is in progress right now.', wait: 'Nothing is waiting on something outside.', todo: 'No item is waiting to be started.', done: 'Finished items will show up here.' }
/** With a filter on, the section may well have cards that it leaves out. */
export const hint = (k, some1) => `<p class="empty">${some1 ? 'No tasks like that.' : HINTS[k]}</p>`

/** No bot has an item, also none that is put away or that the board had no room for. */
export const isNew = m => !m.shown.some1 && !m.tasks.length && !m.hidden && !m.archivedMore

export const first = board => board?.bots?.length ? '<section class="first" aria-label="About this panel"><h2>No tasks yet</h2><p>What your bots work on shows up here.</p></section>'
  : '<section class="first" aria-label="About this panel"><h2>No bots yet</h2><p>Create a bot in Orca and tell it what you want done. Its tasks show up here.</p></section>'
