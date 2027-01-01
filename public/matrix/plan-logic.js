// Pure rules for planning a month, quarter or year: which period, which words, and the priming script.
// Weeks have their own rules in week.js.
// The order follows the Sunday Planning worksheet from Casey Baugh's Case Studies podcast.
// The spoken lines are written for this app. Also served to the browser as /plan-logic.js.
import {addDays, isoDay} from './logic.js'

export const HORIZONS = ['month', 'quarter', 'year']

export const WORDS = {
  month: {text: 'Organize yourselves; prepare every needful thing.', from: 'Doctrine and Covenants 88:119'},
  quarter: {text: 'Write the vision, and make it plain.', from: 'Habakkuk 2:2'},
  year: {text: 'Where there is no vision, the people perish.', from: 'Proverbs 29:18'},
}

const DAY = 86_400_000
const bounds = {
  month: d => [new Date(d.getFullYear(), d.getMonth(), 1), new Date(d.getFullYear(), d.getMonth() + 1, 0)],
  quarter(d) {
    const first = Math.floor(d.getMonth() / 3) * 3
    return [new Date(d.getFullYear(), first, 1), new Date(d.getFullYear(), first + 3, 0)]
  },
  year: d => [new Date(d.getFullYear(), 0, 1), new Date(d.getFullYear(), 11, 31)],
}

const LABEL = {
  month: a => a.toLocaleDateString('en-US', {month: 'long', year: 'numeric'}),
  quarter: a => `Q${a.getMonth() / 3 + 1} ${a.getFullYear()}`,
  year: a => String(a.getFullYear()),
}

// The period worth planning on this day: once a period is 80% gone, that is the next one.
export function planPeriod(horizon, day) {
  let [start, end] = bounds[horizon](day)
  const next = Math.round((day - start) / DAY) / (Math.round((end - start) / DAY) + 1) >= 0.8
  if (next) [start, end] = bounds[horizon](addDays(end, 1))
  return {horizon, next, start: isoDay(start), end: isoDay(end), name: `${next ? 'Next' : 'This'} ${horizon}`, label: LABEL[horizon](start, end)}
}

// The plan to keep in view today: the shortest one that covers it, or the next to begin.
export function currentPlan(plans, today) {
  const live = plans.filter(p => p.end >= today)
  const rank = p => (p.start <= today ? 0 : 10) + HORIZONS.indexOf(p.horizon)
  return [...live].sort((a, b) => rank(a) - rank(b) || String(b.createdAt).localeCompare(String(a.createdAt)))[0] ?? null
}

export const LENGTHS = {
  short: {name: 'Short', pace: 0.7, breaths: 2, moments: 1, quiet: 12},
  full: {name: 'Full', pace: 1, breaths: 4, moments: 3, quiet: 25},
  deep: {name: 'Deep', pace: 1.45, breaths: 6, moments: 3, quiet: 50},
}

const RELIVE = [
  ['Be there again. What do you see?', 'Who is with you? What do you hear?', 'Feel what you felt. Let it fill your chest.'],
  ['Step back into it. Notice the small things.', 'What made it matter?', 'Let yourself smile. Say thank you.'],
  ['Stay with this one. Do not rush.', 'What did it cost? Who gave it to you?', 'Say thank you, and mean it.'],
]
const ARRIVED = [
  'Look around. Where are you? What are you wearing?',
  'Who do you tell first? See their face.',
  'What did you become to get here?',
]

// Lines for the guided part. `light` is how far the sun has risen, `hold` is seconds on screen.
export function primingScript({identity = [], grateful = [], people = [], wins = [], end = '', length = 'full'} = {}) {
  const {pace, breaths, moments, quiet} = LENGTHS[length] ?? LENGTHS.full
  const lines = []
  const add = (phase, light, text, hold, extra = {}) => lines.push({phase, light, text, hold: Math.round(hold * pace * 10) / 10, ...extra})

  add('Arrive', 0.04, 'Sit up tall. Let your shoulders drop.', 6)
  add('Arrive', 0.06, 'Close your eyes when you are ready.', 5)
  for (let i = 0; i < breaths; i++) lines.push({phase: 'Arrive', light: 0.08 + i * 0.02, text: 'Breathe', hold: 12, kind: 'breath'})

  add('Remember', 0.2, 'Remember who you are.', 5)
  for (const line of identity.slice(0, 6)) add('Remember', 0.24, /^i\b/i.test(line) ? line : `I am ${line}`, 5, {mine: true})
  if (!identity.length) add('Remember', 0.24, 'Say it to yourself. I am…', 9)

  add('Gratitude', 0.3, 'Go back to a moment you are grateful for.', 6)
  const recalled = grateful.length ? grateful.slice(0, moments) : Array(Math.min(2, moments)).fill('')
  recalled.forEach((moment, i) => {
    if (moment) add('Gratitude', 0.32 + i * 0.05, moment, 6, {mine: true})
    else if (i) add('Gratitude', 0.32 + i * 0.05, 'Now another one.', 5)
    for (const ask of RELIVE[i]) add('Gratitude', 0.34 + i * 0.05, ask, 9)
  })

  add('Prayer', 0.5, 'Now, the people you love.', 5)
  for (const person of people.slice(0, 6)) add('Prayer', 0.53, person, 5, {mine: true, sub: 'See them well. See it turning out right.'})
  if (!people.length) add('Prayer', 0.53, 'Picture each of them. See it turning out right.', 12)
  lines.push({phase: 'Prayer', light: 0.56, text: 'Pray for them in your own words.', hold: quiet, kind: 'quiet'})

  add('Victory', 0.62, 'Now go forward.', 4)
  if (end) add('Victory', 0.66, `It is ${end}.`, 6)
  const done = wins.length ? wins.slice(0, 3) : ['The thing you want most']
  done.forEach((win, i) => {
    add('Victory', 0.7 + i * 0.08, win, 6, {mine: true, sub: 'It is done.'})
    add('Victory', 0.72 + i * 0.08, ARRIVED[i], 9)
    add('Victory', 0.75 + i * 0.08, 'Celebrate it.', 8, {kind: 'celebrate'})
  })

  add('Return', 0.96, 'You have already been there.', 5)
  add('Return', 0.98, 'Come back, and bring the feeling with you.', 6)
  add('Return', 1, 'Now, plan it.', 4)
  return lines
}

export const scriptMinutes = lines => Math.max(1, Math.round(lines.reduce((sum, line) => sum + line.hold, 0) / 60))

// Every line of the priming the narrator reads. Your own words are left out. A test checks each has a recording.
export function primingLines() {
  const own = ['Own words']
  const scripts = [primingScript({length: 'deep'}), primingScript({identity: own, grateful: Array(3).fill(own[0]), people: own, wins: Array(3).fill(own[0]), length: 'deep'})]
  const lines = scripts.flat().filter(line => !line.mine && line.kind !== 'breath').map(line => line.text)
  const under = scripts.flat().filter(line => line.sub).map(line => line.sub)
  return [...new Set([...lines, ...under, 'Breathe in', 'Hold', 'Let it go'])]
}
