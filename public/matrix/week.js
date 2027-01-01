// Pure rules for weekly planning: which week, what to look back on, how a plan changes the store,
// and what the briefing says. No I/O. Also served to the browser as /week.js.
import {
  addDays, allGoals, daysUntil, formatShort, habitWeek, isoDay, parseDay, sameText, uniqueSlug, weekKey, weekStart,
} from './logic.js'
import {averageHours, bedtimeHabit, secondMisses} from './sleep.js'

export const MIN_ROLES = 3
export const MAX_ROLES = 5
export const HORIZONS = ['week', 'month', 'quarter', 'year']

const PARTS = {morning: 'morning', afternoon: 'afternoon', evening: 'evening'}
const clean = v => (typeof v === 'string' ? v.trim().replace(/\s+/gu, ' ') : '')
const dayName = (iso, weekday = 'long') => parseDay(iso).toLocaleDateString('en-US', {weekday})
const clockTime = (time, exact) => {
  const [hour, minute] = time.split(':').map(Number)
  const suffix = hour < 12 ? 'AM' : 'PM'
  return `${hour % 12 || 12}${minute || exact ? `:${String(minute).padStart(2, '0')}` : ''} ${suffix}`
}

/* ---------- which week ---------- */

export const weekLabel = week => `${formatShort(parseDay(week))} – ${formatShort(addDays(parseDay(week), 6))}`
export const weekEnd = week => isoDay(addDays(parseDay(week), 6))
export const shiftWeek = (week, n) => isoDay(addDays(parseDay(week), 7 * n))
export const weekDates = week => Array.from({length: 7}, (_, i) => isoDay(addDays(parseDay(week), i)))

// The planned week and the one before it. `open` means the reviewed week has not finished yet.
export function planningWeek(today, ahead = 0) {
  const week = isoDay(addDays(weekStart(today), 7 * ahead))
  const review = shiftWeek(week, -1)
  return {week, review, reviewOpen: weekEnd(review) >= isoDay(today)}
}

export const weekRecord = (store, week) => store.weeklyPlans?.[week] ?? null
export const savedActions = (store, week) => (weekRecord(store, week)?.items ?? []).map(item => clean(item.action)).filter(Boolean)

/* ---------- how last week went ---------- */

// Both session lengths and the Habits room show this same count.
export const lastFullWeek = today => shiftWeek(weekKey(today), -1)

export function weekRecap(store, week, clock) {
  const bed = bedtimeHabit(store)
  return {
    week, rows: (store.habits ?? []).map(habit => ({habit, ...habitWeek(store, habit, week, clock)})),
    sleep: bed && {habit: bed, ...averageHours(store, week, weekEnd(week)), twice: secondMisses(store, bed, week, weekEnd(week))},
  }
}

// The line to copy, such as "Nights 6/7. Runs 2. Win ___. Fixing ___." Bedtime goes first. Once any habit has its
// own word for counting, only the ones that do are listed.
export function recapText({rows}, {win = '', fix = ''} = {}) {
  const worded = rows.filter(row => clean(row.habit.noun))
  const counts = [...(worded.length ? worded : rows)].filter(row => row.target).sort((a, b) => !!b.habit.sleep - !!a.habit.sleep)
    .map(({habit, weekly, kept, target}) => `${clean(habit.noun) || clean(habit.name)} ${kept}${weekly ? '' : `/${target}`}`)
  return [...counts, `Win ${clean(win) || '___'}`, `Fixing ${clean(fix) || '___'}`].map(ended).join(' ')
}

/* ---------- planned start ---------- */

export function whenLabel({day, time}) {
  if (!day) return ''
  return `${dayName(day, 'short')}${time ? ` ${PARTS[time] ?? clockTime(time, true)}` : ''}`
}

export function whenSpoken({day, time}) {
  if (!day) return ''
  return `${dayName(day)}${!time ? '' : PARTS[time] ? ` ${PARTS[time]}` : ` at ${clockTime(time)}`}`
}

/* ---------- roles and rows ---------- */

export function checkRoles(roles) {
  const names = roles.map(r => clean(r.name))
  if (names.some(n => !n)) return 'Give every role a name.'
  if (new Set(names.map(n => n.toLowerCase())).size !== names.length) return 'Each role can only be on the list once.'
  if (names.length < MIN_ROLES) return `Choose at least three roles. You have ${names.length}.`
  if (names.length > MAX_ROLES) return 'Choose no more than five roles.'
  return ''
}

const emptyRow = role => ({role, action: '', day: '', time: '', taskId: '', title: 'keep', takeRole: false, takeImportant: false, repeat: false, ambition: '', horizon: 'month'})

// Rows in the chosen order, keeping what was already entered for a role.
export const rowsFor = (roles, rows = []) => roles.map(role => ({
  ...(rows.find(row => (role.id && row.role.id === role.id) || sameText(row.role.name, role.name)) ?? emptyRow(role)), role,
}))

// A saved week, opened again for editing.
export const rowsFromRecord = (store, record) => record.items.map(item => ({
  ...emptyRow({id: item.roleId, name: store.roles.find(r => r.id === item.roleId)?.name ?? item.role}),
  action: item.action, day: item.day ?? '', time: item.time ?? '', ambition: item.ambition ?? '', horizon: item.horizon ?? 'month',
  taskId: store.tasks.some(t => t.id === item.taskId) ? item.taskId : '',
}))

const wordsOf = text => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])

// The open task this action most likely repeats, if any.
export function similarTask(store, action, used = []) {
  const wanted = wordsOf(action)
  if (!wanted.size) return null
  let best = null
  let score = 0.5
  for (const task of store.tasks) {
    if (task.done || used.includes(task.id)) continue
    if (sameText(task.title, action)) return task
    const words = wordsOf(task.title)
    const shared = [...words].filter(w => wanted.has(w)).length
    const now = shared / Math.max(1, Math.min(words.size, wanted.size))
    if (shared > 1 && now > score) [best, score] = [task, now]
  }
  return best
}

/* ---------- saving ---------- */

const taskOf = (store, id) => store.tasks.find(t => t.id === id)
const links = row => row.taskId && row.title !== 'new'
const ownTask = (store, row, stamp) => store.tasks.find(t => t.id === row.made && t.createdAt === stamp)

// The first thing wrong with the plan, as {row, field, text}, or null when it can be saved.
export function checkWeek(store, {rows, base = null, stamp = ''}) {
  const roles = checkRoles(rows.map(row => row.role))
  if (roles) return {row: 0, field: 'action', text: roles}
  const kept = new Set((base?.items ?? []).map(item => item.taskId))
  const used = new Set()
  for (const [i, row] of rows.entries()) {
    const problem = (text, field = 'action') => ({row: i, field, text})
    if (!clean(row.action)) return problem(`Write one action for ${row.role.name}.`)
    if (links(row)) {
      const task = taskOf(store, row.taskId)
      if (!task || (task.done && !kept.has(task.id))) return problem('That task is no longer open. Pick another, or add this as a new one.', 'link')
      if (used.has(task.id)) return problem('That task is already used for another role.', 'link')
      used.add(task.id)
      continue
    }
    const same = store.tasks.find(t => !t.done && sameText(t.title, clean(row.action)) && t !== ownTask(store, row, stamp))
    if (same && !row.repeat) return problem(`“${same.title}” is already on your board. Use that task, or add another.`, 'repeat')
    if (rows.some((other, j) => j < i && !links(other) && sameText(clean(other.action), clean(row.action)))) {
      return problem('Two roles have the same action. Give each role its own.')
    }
  }
  return null
}

// What this save takes off the week's list. The tasks themselves stay on the board.
export function replacedItems(store, {rows, base = null}) {
  const staying = new Set(rows.filter(links).map(row => row.taskId))
  return (base?.items ?? []).filter(item => !staying.has(item.taskId))
}

// One change: new roles, new tasks, agreed edits to linked tasks, moved dates, and the week itself.
// Running it again after a failed or half-heard save finds its own work instead of repeating it.
export function applyWeek(store, draft) {
  const {week, rows, stamp, defer = {}} = draft
  const wrong = checkWeek(store, draft)
  if (wrong) throw Object.assign(new RangeError(wrong.text), wrong)
  const items = rows.map(row => {
    const name = clean(row.role.name)
    const action = clean(row.action)
    let role = store.roles.find(r => r.id === row.role.id) ?? store.roles.find(r => sameText(r.name, name))
    if (!role) {
      role = {id: uniqueSlug(name, store.roles), name, items: []}
      store.roles.push(role)
    }
    let task = links(row) ? taskOf(store, row.taskId) : ownTask(store, row, stamp)
    if (links(row)) {
      if (row.title === 'rename') task.title = action
      if (row.takeRole) task.role = role.id
      if (row.takeImportant) Object.assign(task, {important: true, reason: 'Marked important by you'})
    } else if (task) {
      Object.assign(task, {title: action, role: role.id})
    } else {
      // Keep the first id across retries, even if the wording changed, so a save that did land is found again.
      const id = row.made && !taskOf(store, row.made) ? row.made : uniqueSlug(action, store.tasks)
      task = {
        id, title: action, due: '', done: false, doneOn: null, doneQuadrant: null, important: true,
        area: 'other', project: '', role: role.id, reason: `Chosen for ${weekLabel(week)}`, createdAt: stamp,
      }
      store.tasks.push(task)
      row.made = task.id
    }
    const ambition = clean(row.ambition)
    return {
      roleId: role.id, role: name, taskId: task.id, action, ...(row.day && {day: row.day}), ...(row.day && row.time && {time: row.time}),
      ...(ambition && {ambition, horizon: row.horizon}),
    }
  })
  for (const [id, due] of Object.entries(defer)) {
    const task = taskOf(store, id)
    if (task && !task.done) task.due = due
  }
  store.weeklyPlans = {...store.weeklyPlans, [week]: {savedAt: stamp, items}}
  return store.weeklyPlans[week]
}

/* ---------- the briefing ---------- */

// Other open tasks with a real date by the end of that week: what is ahead first, then what has passed.
export function dueThatWeek(store, week, taken, today) {
  const end = weekEnd(week)
  const late = t => daysUntil(t.due, today) < 0
  return store.tasks
    .filter(t => !t.done && t.due && t.due <= end && !taken.includes(t.id))
    .sort((a, b) => late(a) - late(b) || (late(a) ? b.due.localeCompare(a.due) : a.due.localeCompare(b.due)) || (b.important !== false) - (a.important !== false))
}

const ended = text => (/[.!?]$/.test(text) ? text : `${text}.`)

export function briefing(store, week, today) {
  const {items} = weekRecord(store, week)
  const taken = items.map(item => item.taskId)
  const roles = items.map(item => item.roleId)
  const tasks = dueThatWeek(store, week, taken, today).slice(0, 2).map(t => {
    const date = parseDay(t.due).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'})
    return `${ended(clean(t.title))} ${daysUntil(t.due, today) < 0 ? 'It was due' : 'It’s due'} ${date}.`
  })
  const rank = g => (roles.includes(g.role) ? roles.indexOf(g.role) : roles.length)
  const linked = list => list.filter(g => roles.includes(g.role)).sort((a, b) => rank(a) - rank(b))
  const quarter = (store.quarterlyGoals ?? []).flatMap(s => s.goals ?? [])
  const year = allGoals(store).filter(g => g.hz === 'y1')
  const seen = new Set(items.map(item => clean(item.action).toLowerCase()))
  const goals = [...linked(quarter), ...linked(year), ...year]
    .map(g => clean(g.text)).filter(text => text && !seen.has(text.toLowerCase()) && seen.add(text.toLowerCase()))
  return {
    commitments: items.map(item => ({role: item.role, action: item.action, when: whenSpoken(item)})),
    tasks, goals: goals.slice(0, 2).map(ended),
  }
}

/* ---------- the board ---------- */

// This week's list, then any later weeks, each with its live task when there still is one.
export function plannedWeeks(store, today) {
  const now = weekKey(today)
  return Object.keys(store.weeklyPlans ?? {}).filter(week => week >= now).sort().map(week => ({
    week, current: week === now, label: weekLabel(week),
    items: weekRecord(store, week).items.map(item => ({
      ...item, task: taskOf(store, item.taskId) ?? null, roleNow: store.roles.find(r => r.id === item.roleId)?.name ?? item.role,
    })),
  }))
}
