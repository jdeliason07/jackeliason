// The public Daily Matrix has no server. This stands in for one: every /api request the board makes
// is answered here, from this browser's own storage, and never reaches the network.
import {assertStore, assertWeeklyPlans, fillStore, prepareStore, STORE_JSON_MAX} from './logic.js'

const KEY = 'daily-matrix-board'
const COPIED = 'daily-matrix-copied'
const TOUR_SEEN = 'daily-matrix-demo-seen-2' // tour.js
const ABOUT = 'Daily Matrix board'
const NO_ROOM = 'This browser has no room left. Save a copy in Settings, then remove some photos.'

const EMPTY = {
  schema: 'goals-daily-matrix/1', source: ABOUT, context: '', mission: '', priorities: [], roles: [], habits: [], habitlog: {},
  rules: {urgentDays: 2, weekStartsOn: 'Sunday', q2Target: 0.65}, tasks: [], completedTasks: [], q2History: [],
  achieved: [], ideas: [], bucketList: [], quarterlyGoals: [], updatedAt: '',
}

function read() {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY))
    return kept?.store && typeof kept.sha === 'string' ? kept : null
  } catch {
    return null
  }
}

/** Throws if the browser refuses; the board then says so and keeps the edit on screen. */
function write(store) {
  const kept = {store, sha: crypto.randomUUID()}
  localStorage.setItem(KEY, JSON.stringify(kept))
  return kept
}

const answer = (status, body) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}})

function save({store, baseSha}) {
  const now = read()
  if (!now) return answer(401, {error: 'There is no board in this browser.'})
  // Another tab saved first. The board merges the two, as it does between devices.
  if (now.sha !== baseSha) return answer(409, {store: fillStore(now.store), sha: now.sha, error: 'This changed in another tab.'})
  let next
  try {
    assertStore(store)
    assertWeeklyPlans(store)
    next = prepareStore(fillStore(store, now.store), new Date())
    assertStore(next)
  } catch {
    return answer(400, {error: 'That could not be saved.'})
  }
  if (JSON.stringify(next).length > STORE_JSON_MAX) return answer(413, {error: NO_ROOM})
  try {
    return answer(200, write(next))
  } catch {
    return answer(413, {error: NO_ROOM})
  }
}

const network = window.fetch.bind(window)
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href)
  if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return network(input, init)
  const at = `${init.method ?? 'GET'} ${url.pathname}`
  if (at === 'GET /api/config') return answer(200, {ready: true, password: false, github: false, pollMs: 15_000, needs: []})
  if (at === 'GET /api/store') {
    const now = read()
    return now ? answer(200, {store: fillStore(now.store), sha: now.sha}) : answer(401, {})
  }
  if (at === 'PUT /api/store') return save(JSON.parse(init.body))
  return answer(200, {ok: true})
}

/* ---------- copies ---------- */

export function saveCopy() {
  const now = read()
  if (!now) return
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify({about: ABOUT, version: 1, store: now.store}, null, 2)], {type: 'application/json'}))
  const day = new Date()
  link.download = `daily-matrix-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  try { localStorage.setItem(COPIED, String(Date.now())) } catch {}
}

/** When a copy was last saved, in words. */
export function lastCopy() {
  let at = 0
  try { at = Number(localStorage.getItem(COPIED)) } catch {}
  return at ? `Last copy: ${new Date(at).toLocaleDateString('en-US', {month: 'long', day: 'numeric'})}.` : 'You haven’t saved a copy yet.'
}

/** Puts a saved copy in place of this browser's board. Returns what went wrong, or ''. */
export async function openCopy(file) {
  let store
  try {
    const copy = JSON.parse(await file.text())
    if (copy.about !== ABOUT) throw new Error()
    store = prepareStore(fillStore(copy.store), new Date())
    assertStore(store)
    assertWeeklyPlans(store)
  } catch {
    return 'That isn’t a copy saved from Daily Matrix, so nothing was changed.'
  }
  if (read() && !confirm('Replace the board in this browser with the copy? What’s here now is erased.')) return ''
  try {
    write(store)
  } catch {
    return NO_ROOM
  }
  location.reload()
  return ''
}

export function erase() {
  if (!confirm('Erase this board from this browser? Without a saved copy, it can’t be brought back.')) return
  for (const key of [KEY, COPIED]) localStorage.removeItem(key)
  sessionStorage.clear()
  location.href = '/matrix'
}

/* ---------- the way in ---------- */

const $ = id => document.getElementById(id)
const planning = location.hash === '#plan'
// Someone who came to plan goes straight to it. The tour stays in Settings.
if (planning) try { localStorage.setItem(TOUR_SEEN, '1') } catch {}

$('start-board').addEventListener('click', () => {
  try {
    write(structuredClone(EMPTY))
  } catch {
    $('gate-err').textContent = 'This browser isn’t keeping anything, perhaps because it’s a private window. Open this page in an ordinary one.'
    return
  }
  navigator.storage?.persist?.().catch(() => {}) // ask the browser not to tidy it away
  location.reload()
})
$('open-board').addEventListener('change', async event => {
  const [file] = event.target.files
  event.target.value = ''
  if (file) $('gate-err').textContent = await openCopy(file)
})
if (planning) $('start-board').textContent = 'Start planning'

// Open the planner once the board is up, and only the first time.
if (planning && read()) {
  const app = $('app')
  const begin = () => {
    if (app.hidden) return false
    history.replaceState(null, '', '/matrix')
    setTimeout(() => $('plan-btn').click(), 500)
    return true
  }
  const seen = new MutationObserver(() => begin() && seen.disconnect())
  seen.observe(app, {attributes: true, attributeFilter: ['hidden']})
}
