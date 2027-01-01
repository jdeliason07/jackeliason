// Pure rules for weekly planning: which week, what to look back on, how a plan changes the store,
// and what the briefing says. No I/O. Also served to the browser as /week.js.
import {addDays, formatShort, isoDay, parseDay, sameText, uniqueSlug, weekKey, weekStart} from './basics.js'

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

// The last week that is over.
export const lastFullWeek = today => shiftWeek(weekKey(today), -1)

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

const emptyRow = role => ({role, action: '', day: '', time: '', ambition: '', horizon: 'month'})

// Rows in the chosen order, keeping what was already entered for a role.
export const rowsFor = (roles, rows = []) => roles.map(role => ({
  ...(rows.find(row => (role.id && row.role.id === role.id) || sameText(row.role.name, role.name)) ?? emptyRow(role)), role,
}))

// A saved week, opened again for editing.
export const rowsFromRecord = record => record.items.map(item => ({
  ...emptyRow({id: item.roleId, name: item.role}),
  action: item.action, day: item.day ?? '', time: item.time ?? '', ambition: item.ambition ?? '', horizon: item.horizon ?? 'month',
}))

/* ---------- saving ---------- */

// The first thing wrong with the plan, as {row, text}, or null when it can be saved.
export function checkWeek({rows}) {
  const roles = checkRoles(rows.map(row => row.role))
  if (roles) return {row: 0, text: roles}
  for (const [i, row] of rows.entries()) {
    if (!clean(row.action)) return {row: i, text: `Write one action for ${row.role.name}.`}
    if (rows.some((other, j) => j < i && sameText(clean(other.action), clean(row.action)))) {
      return {row: i, text: 'Two roles have the same action. Give each role its own.'}
    }
  }
  return null
}

// Puts the week, and any new roles, into the store. Saving the same draft twice changes nothing more.
export function applyWeek(store, {week, rows, stamp}) {
  const wrong = checkWeek({rows})
  if (wrong) throw Object.assign(new RangeError(wrong.text), wrong)
  const items = rows.map(row => {
    const name = clean(row.role.name)
    let role = store.roles.find(r => r.id === row.role.id) ?? store.roles.find(r => sameText(r.name, name))
    if (!role) {
      role = {id: uniqueSlug(name, store.roles), name}
      store.roles.push(role)
    }
    const ambition = clean(row.ambition)
    return {
      roleId: role.id, role: name, action: clean(row.action), ...(row.day && {day: row.day}), ...(row.day && row.time && {time: row.time}),
      ...(ambition && {ambition, horizon: row.horizon}),
    }
  })
  store.weeklyPlans[week] = {savedAt: stamp, items}
}

// What the closing reads back.
export const briefing = (store, week) => ({
  commitments: weekRecord(store, week).items.map(item => ({role: item.role, action: item.action, when: whenSpoken(item)})),
})
