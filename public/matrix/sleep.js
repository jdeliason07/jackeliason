// Bedtime: the deadline each evening, how many nights were on time, and the sleep that was reported.
// One habit carries the settings, by the day each one starts, so changing one leaves earlier nights as they were:
//   habit.sleep = {deadlines: {'2027-05-01': '22:30'}, goals: {'2027-05-01': {to: '2027-06-30', nights: 40, hours: 8}}}
// A deadline is written on the clock of the evening it belongs to, so midnight is 24:00 and half past is 24:30.
// The answers live in habitlog under that evening's date. No I/O. Also served to the browser as /sleep.js.
import {addDays, inEffect, isoDay, markOf, parseDay} from './logic.js'

export const MAX_HOURS = 24
const next = (iso, n = 1) => isoDay(addDays(parseDay(iso), n))
const round = n => Math.round(n * 10) / 10

export const bedtimeHabit = store => (store.habits ?? []).find(habit => habit.sleep) ?? null

/* ---------- deadlines ---------- */

export const deadlineOn = (habit, iso) => inEffect(habit?.sleep?.deadlines, iso) ?? ''

export function deadlineLabel(time) {
  if (!time) return ''
  const [hour, minute] = time.split(':').map(Number)
  if (hour === 24 && !minute) return 'midnight'
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour % 24 < 12 ? 'AM' : 'PM'}`
}

/* ---------- hours slept ---------- */

// "7", "7.5" or "7:30". Anything else is null, and so is an empty box.
export function parseHours(text) {
  const found = /^(\d{1,2})(?::([0-5]\d)|([.,]\d+))?$/.exec(text.trim())
  if (!found) return null
  const hours = Number(found[1]) + (found[2] ? found[2] / 60 : Number((found[3] ?? '0').replace(',', '.')))
  return hours <= MAX_HOURS ? Math.round(hours * 100) / 100 : null
}

export function hoursOn(store, iso) {
  const {hours} = store.habitlog?.[iso] ?? {}
  return typeof hours === 'number' && hours >= 0 && hours <= MAX_HOURS ? hours : null
}

export function setHours(store, iso, hours) {
  const entry = store.habitlog[iso] ??= {date: iso, done: {}}
  if (hours === null) delete entry.hours
  else entry.hours = hours
}

// The average of the nights that have hours, and how many those are. Nights without any are left out, never counted as zero.
export function averageHours(store, from, to) {
  const list = Object.keys(store.habitlog ?? {}).filter(iso => iso >= from && iso <= to).sort().filter(iso => hoursOn(store, iso) !== null)
  return {nights: list.length, first: list[0] ?? '', average: list.length ? round(list.reduce((sum, iso) => sum + hoursOn(store, iso), 0) / list.length) : null}
}

/* ---------- nights on time ---------- */

export const sleepGoals = habit => Object.entries(habit?.sleep?.goals ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([from, goal]) => ({from, ...goal}))

// The goal to show: the last one that has begun, or else the first one coming.
export function goalNow(habit, night) {
  const goals = sleepGoals(habit)
  return goals.findLast(goal => goal.from <= night) ?? goals[0] ?? null
}

// Both ends count. `elapsed` is the nights that are over, whether or not anyone answered for them.
export function goalStats(store, habit, goal, night) {
  const stats = {total: 0, elapsed: 0, kept: 0, missed: 0, blank: 0}
  for (let iso = goal.from; iso <= goal.to; iso = next(iso)) {
    stats.total++
    if (iso > night) continue
    stats.elapsed++
    const mark = markOf(store.habitlog, habit.id, iso)
    stats[mark === null ? 'blank' : mark ? 'kept' : 'missed']++
  }
  const begun = goal.from <= night
  return {
    ...stats, begun, met: stats.kept >= goal.nights, reachable: stats.kept + stats.blank + stats.total - stats.elapsed >= goal.nights,
    sleep: averageHours(store, begun ? goal.from : '', goal.to < night ? goal.to : night),
  }
}

/* ---------- never twice ---------- */

// Confirmed misses in a row, ending with this evening. A night without an answer ends the run.
export function missedInARow(store, habit, iso) {
  let n = 0
  while (n < 400 && markOf(store.habitlog, habit.id, next(iso, -n)) === false) n++
  return n
}
// The nights from one day to another that were a second confirmed miss, or later in the same run.
export function secondMisses(store, habit, from, to) {
  const list = []
  for (let iso = from; iso <= to; iso = next(iso)) if (missedInARow(store, habit, iso) > 1) list.push(iso)
  return list
}

// What to say about tonight. `run` is how many nights in a row were just missed.
export function tonight(store, clock) {
  const habit = bedtimeHabit(store)
  return habit && {habit, run: missedInARow(store, habit, clock.night), deadline: deadlineLabel(deadlineOn(habit, next(clock.night)))}
}
