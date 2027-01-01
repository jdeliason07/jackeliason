import {jsonEq, mergeStores} from './merge.js'
import {arrive, buzz, calm, createLight, keepPlaces, middle, move, pressable, roll, stretchy, SOFT} from './alive.js'
import {glyph} from './glyphs.js'
import {createHabits} from './habits.js'
import {createPile} from './pile.js'
import {createSky} from './scene.js'
import {createSettings} from './settings.js'
import {createDemo} from './tour.js'
import {createPlanner} from './plan.js'
import {currentPlan} from './plan-logic.js'
import {applyWeek, plannedWeeks, weekRecord, whenLabel} from './week.js'
import {
  AREAS, AREA_CYCLE, HZ, Q2_TARGET, addDays, allGoals, areaName, clockOf, denverISODate, denverParts, dueLabel, fillStore, formatShort,
  goalsOf, habitWeek, habitsToday, isVisionImageUrl, isoDay, linkCounts, linkText, morningCheck, msUntilNextDenverDay, openCounts, parseDay, q2Label,
  quadrant, quarterlyGoalCount, quarterlyHeading, sameText, setMark, streak, todayDenver, trendWeeks, uniqueSlug, urgent, visible, weekDays, weekShare, weekStart,
} from './logic.js'

const $ = id => document.getElementById(id)
const clone = v => structuredClone(v)

let config = {pollMs: 15_000}
let store = null // what is on screen
let ancestor = null // the saved version `store` was based on
let sha = ''

/* ---------- DOM helpers ---------- */

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value)
    else if (key === 'class') el.className = value
    else if (key in el && typeof value !== 'string') el[key] = value
    else el.setAttribute(key, value === true ? '' : value)
  }
  el.append(...children.flat(Infinity).filter(c => c != null && c !== false))
  return el
}

function drawing(name, box, inside) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', box)
  svg.setAttribute('class', name)
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = inside
  return svg
}
const button = (cls, label, onclick, props = {}) => h('button', {type: 'button', class: cls, onclick, ...props}, label)
const iconButton = (glyph, label, onclick, props = {}) =>
  button('icon', glyph, onclick, {title: label, 'aria-label': label, ...props})

function icon(path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `<path d="${path}"/>` // constants below, never user text
  return svg
}
const CHECK = 'M5 12.8 10 17.500 19.500 7'

// The circle someone just checked, so its redraw can animate the fill once.
let justChecked = ''

// Replace a section's contents, keeping half-typed text and keyboard focus (matched by data-k).
function paint(root, ...nodes) {
  const typed = new Map()
  for (const el of root.querySelectorAll('input[type=text][data-k]')) if (el.value) typed.set(el.dataset.k, el.value)
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset.k : null
  root.replaceChildren(...nodes.flat(Infinity).filter(Boolean))
  for (const el of root.querySelectorAll('input[type=text][data-k]')) if (typed.has(el.dataset.k)) el.value = typed.get(el.dataset.k)
  if (focused) [...root.querySelectorAll('[data-k]')].find(el => el.dataset.k === focused)?.focus({preventScroll: true})
  if (justChecked) [...root.querySelectorAll('[data-k]')].find(el => el.dataset.k === justChecked)?.classList.add('pop')
}

// Cmd/Ctrl+Enter submits and Escape cancels, in every multi-line editor.
function editorKeys(el, save, cancel) {
  el.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      save()
    } else if (event.key === 'Escape' && cancel) {
      event.preventDefault()
      event.stopPropagation()
      cancel()
    }
  })
}

const now = () => new Date()
const today = () => todayDenver()
const todayISO = () => denverISODate()
const clock = () => clockOf(now())
const longDate = iso => (iso ? parseDay(iso).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}) : '')
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

function uniqueListId(prefix, items) {
  const taken = new Set(items.map(i => i.id))
  let id
  do id = `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  while (taken.has(id))
  return id
}

const parseLines = text => text.split('\n').map(l => l.replace(/^\s*(?:[-•*]\s*|\d+[.)]\s+)*/, '').trim()).filter(Boolean)
const uniqueLines = text => {
  const seen = new Set()
  return parseLines(text).filter(l => !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()))
}
const byId = (list, id) => list.find(item => item.id === id)
const removeById = (list, id) => {
  const i = list.findIndex(item => item.id === id)
  if (i >= 0) list.splice(i, 1)
}

/* ---------- screens ---------- */

function show(screen) {
  for (const id of ['boot', 'setup', 'gate', 'app']) $(id).hidden = id !== screen
  if (screen !== 'app') placeSun()
}

function showGate() {
  closeLightbox()
  closeTask()
  habits.closeNight()
  closeRoom(true)
  planner.suspend()
  show('gate')
  $('login').hidden = !config.password
  $('gh-link').hidden = !config.github
}

let statusTimer
function setStatus(text, clearAfter = 0) {
  clearTimeout(statusTimer)
  const el = $('status')
  const was = el.textContent
  el.textContent = text
  el.classList.toggle('loud', text.length > 12) // more than "Saving…" comes to the front, whatever is open
  if (text !== was && el.classList.contains('loud')) move(el, [{translate: '0 -180%', scale: '.7'}, {translate: '0 0', scale: '1'}])
  if (clearAfter) statusTimer = setTimeout(() => setStatus(''), clearAfter)
}

/* ---------- saving ---------- */

const OFFLINE = 'Could not save. Check your connection and try again.'
const HEADERS = {'Content-Type': 'application/json', 'X-Requested-With': 'daily-matrix'}
let dirty = false
let saving = false
let revision = 0
let saveTimer
let waiters = []

function normalize(raw) {
  if (!raw.habitlog || typeof raw.habitlog !== 'object') raw.habitlog = {}
  for (const key of ['tasks', 'completedTasks', 'achieved', 'habits', 'roles', 'priorities']) {
    if (!Array.isArray(raw[key])) raw[key] = []
  }
  return fillStore(raw)
}

function adopt(next, nextSha) {
  store = normalize(next)
  ancestor = clone(store)
  sha = nextSha
}

const withoutStamp = s => ({...s, updatedAt: ''})
const sameStore = (a, b) => jsonEq(withoutStamp(a), withoutStamp(b))

// Resolves true once the edit is saved, false if it could not be.
function queueSave(immediate = false) {
  dirty = true
  revision++
  setStatus('Saving…')
  clearTimeout(saveTimer)
  return new Promise(resolve => {
    waiters.push({revision, resolve})
    if (immediate) runSave()
    else saveTimer = setTimeout(runSave, 350)
  })
}

async function runSave() {
  if (saving) return // the running loop picks up anything still dirty
  saving = true
  clearTimeout(saveTimer)
  let outcome = 'ok'
  let retries = 0
  let latest = revision
  for (let spin = 0; dirty && spin < 6; spin++) {
    if (revision !== latest) { // someone is still editing; the limit is for merges that never settle
      latest = revision
      spin = 0
    }
    outcome = await attemptSave()
    if (outcome === 'stop' || outcome === 'reloaded') break
    if (outcome === 'retry') {
      if (retries++ === 3) break
      await new Promise(resolve => setTimeout(resolve, 800))
    }
  }
  saving = false
  settle(Infinity, outcome === 'ok' && !dirty)
}

// Answer everyone whose edit was part of this revision or an earlier one.
function settle(upTo, saved) {
  const ready = waiters.filter(w => w.revision <= upTo)
  waiters = waiters.filter(w => w.revision > upTo)
  for (const {resolve} of ready) resolve(saved)
}

async function attemptSave() {
  const sent = clone(store)
  const base = ancestor
  const sentRevision = revision
  let res
  let body
  try {
    res = await fetch('/api/store', {method: 'PUT', headers: HEADERS, body: JSON.stringify({store: sent, baseSha: sha})})
    body = await res.json().catch(() => ({}))
  } catch {
    setStatus(OFFLINE)
    return 'retry'
  }

  if (res.status === 401) {
    showGate()
    return 'stop'
  }
  if (res.status === 409 && body.store && body.sha) {
    return combine(base, body, 'Someone else updated this. Reloaded the latest version.')
  }
  if (!res.ok || !body.store) {
    setStatus(body.error || OFFLINE)
    return res.status >= 500 ? 'retry' : 'stop'
  }
  settle(sentRevision, true) // these edits are safe, even if newer ones are still on their way
  if (revision !== sentRevision) {
    return combine(sent, body, 'Could not combine the latest edits. Reloaded the saved version.')
  }
  adopt(body.store, body.sha)
  dirty = false
  setStatus('Saved', 2000)
  if (!sameStore(store, sent)) renderSafe() // the save picked up edits made elsewhere
  return 'ok'
}

// Replay the edits on screen on top of the server's copy, or fall back to that copy.
function combine(base, body, message) {
  const mine = store
  adopt(body.store, body.sha)
  const merged = mergeStores(base, mine, store)
  if (merged.conflicts.length) {
    dirty = false
    setStatus(message)
    renderSafe()
    return 'reloaded'
  }
  store = normalize(merged.store)
  renderSafe()
  return 'again'
}

// Show an addition at once; if it cannot be saved, take it back and return the text to its form.
async function optimistic(add, undo) {
  add()
  renderSafe()
  if (await queueSave(true)) return true
  if (!dirty) return false // a conflict reloaded the saved copy, so there is nothing to take back
  undo()
  if (sameStore(store, ancestor)) dirty = false
  else queueSave()
  renderSafe()
  return false
}

function change(edit) {
  edit()
  renderSafe()
  justChecked = ''
  queueSave()
}

/* ---------- the sky, the sun and everything they answer to ---------- */

const sky = createSky($('sky'))
const light = createLight($('fx'))
const headline = stretchy($('headline'))
const phone = matchMedia('(max-width: 860px)')
const showLook = () => {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--hot')
  sky.set({day: window.look.theme === 'light' ? 1 : 0, color: color.match(/\w\w/g).map(part => parseInt(part, 16) / 255)})
}
document.documentElement.addEventListener('look', () => {
  showLook()
  sky.kick()
})
showLook()

// The rays turn around the sun button, wherever the page has put it.
function placeSun() {
  const sun = $('plan-btn')
  if ($('app').hidden || !sun.offsetWidth) return sky.place(0.5, -0.04, 0.16)
  const r = sun.getBoundingClientRect()
  const ground = $('ground').getBoundingClientRect()
  sky.place((r.left + r.width / 2) / innerWidth, 1 - (r.top + r.height / 2) / innerHeight, Math.max(0.02, Math.min(0.5, 1 - (ground.bottom - ground.height * 0.5) / innerHeight)))
}

// Finishing something sends its light to the sun, and the whole ground feels it land.
function celebrate(from, big = false) {
  const sun = $('plan-btn')
  buzz(big ? [20, 40, 20, 40, 60] : 18)
  light.fly(from, middle(sun), () => {
    sky.kick()
    move(sun, [{scale: '1'}, {scale: '1.04'}, {scale: '1'}], {duration: 500})
    if (!big) return
    pile.cheer(0.4)
    headline.wave()
  })
}

// A goal reached.
function reach(event, edit) {
  celebrate(middle(event.currentTarget), true)
  change(edit)
}

/* ---------- rooms: each stone opens into one ---------- */

const ROOMS = {
  ideas: 'Ideas', habits: 'Habits', priorities: 'Priorities', roles: 'Roles', quarterly: 'Quarter', goals: 'Goals', mission: 'Mission',
  accomplished: 'Wins', vision: 'Vision', bucket: 'Bucket',
}
const roomEl = key => document.querySelector(`.room[data-room="${key}"]`)
const titles = Object.fromEntries(Object.keys(ROOMS).map(key => {
  const h2 = roomEl(key).querySelector('h2')
  const title = stretchy(h2)
  if (h2.textContent) title.write(h2.textContent)
  // The room's symbol lives in it, and likes to be poked.
  roomEl(key).querySelector('.room-head').append(button('mascot', glyph(key), event => {
    const el = event.currentTarget
    buzz(12)
    title.wave()
    move(el, [{rotate: '0deg'}, {rotate: '360deg'}], {duration: 900})
  }, {'aria-label': `${ROOMS[key]}: say hello`}))
  return [key, title]
}))
const stones = Object.fromEntries(Object.entries(ROOMS).map(([key, name]) => [key, button('stone', [glyph(key), h('b', {}, name), h('i', {class: 'badge', hidden: true})], () => openRoom(key), {'data-room': key})]))
const pile = createPile($('stones'), {sunSize: () => $('plan-btn').offsetWidth})
let room = ''

// Whatever fills the screen lets everything under it hold still, so nothing unseen costs battery or frames.
let hiding
function coverHome(value, after = 900) {
  clearTimeout(hiding)
  sky.rest(value)
  pile.rest(value)
  if (value) hiding = setTimeout(() => $('home').classList.add('away'), after)
  else $('home').classList.remove('away')
}

function setCount(key, n, word = '') {
  const badge = stones[key].querySelector('.badge')
  badge.hidden = !n
  roll(badge, n)
  stones[key].setAttribute('aria-label', n ? `${ROOMS[key]}, ${n} ${word}`.trim() : ROOMS[key])
}

const neighbor = (key, by) => {
  const keys = Object.keys(ROOMS)
  return keys[(keys.indexOf(key) + by + keys.length) % keys.length]
}
const roomNav = h('nav', {class: 'room-nav', 'aria-label': 'Rooms', hidden: true})
$('rooms').append(roomNav)

function drawRoomNav() {
  const step = by => button('ball', by < 0 ? '←' : '→', event => openRoom(neighbor(room, by), event.currentTarget), {'aria-label': `${by < 0 ? 'Back to' : 'On to'} ${ROOMS[neighbor(room, by)]}`, 'data-k': `room${by}`})
  paint(roomNav, step(-1), button('btn home-btn', 'Home', () => closeRoom(), {'data-k': 'room-home'}), step(1))
}

// The room grows out of whatever was touched.
function openRoom(key, from = stones[key]) {
  if (room === key) return
  const last = room && roomEl(room)
  const el = roomEl(key)
  room = key
  for (const other of document.querySelectorAll('.room')) other.classList.toggle('under', other !== el)
  el.hidden = false
  el.scrollTop = 0
  roomNav.hidden = false
  drawRoomNav()
  $('home').inert = true
  $('undo').hidden = true
  buzz(10)
  const [x, y] = from?.offsetWidth ? middle(from) : [innerWidth / 2, innerHeight]
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const opening = move(el, [{clipPath: `circle(${(from?.offsetWidth ?? 60) / 2}px at ${x}px ${y}px)`}, {clipPath: `circle(${reach + 40}px at ${x}px ${y}px)`}], {duration: 720, easing: 'cubic-bezier(.62,.02,.12,1)'})
  const covered = () => {
    if (last && last !== roomEl(room)) last.hidden = true
    if (room) coverHome(true, 0)
  }
  if (opening) opening.finished.then(covered, () => {})
  else covered()
  pile.rest(true)
  titles[key].enter(140)
  move(el.querySelector('.mascot'), [{scale: '0', rotate: '-140deg'}, {scale: '1', rotate: '0deg'}], {delay: 320, duration: 1000})
  arrive([...el.querySelectorAll('.room-head > :not(h2, .mascot), .room-head ~ form, .room-head ~ .trend')], {delay: 220})
  arrive(el.querySelectorAll('[data-in]'), {delay: 280})
  if (key === 'accomplished') fillJar()
  el.querySelector('h2').tabIndex = -1
  el.querySelector('h2').focus({preventScroll: true})
}

function closeRoom(now = false) {
  if (!room) return
  const key = room
  const el = roomEl(key)
  room = ''
  coverHome(false)
  $('home').inert = false
  roomNav.hidden = true
  const [x, y] = middle(stones[key])
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const closing = now ? null : move(el, [{clipPath: `circle(${reach}px at ${x}px ${y}px)`}, {clipPath: `circle(0px at ${x}px ${y}px)`}], {duration: 480, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'both'})
  const gone = () => {
    closing?.cancel()
    if (room !== key) el.hidden = true
    move(stones[key].querySelector('.glyph'), [{scale: '.3'}, {scale: '1'}])
  }
  if (closing) closing.finished.then(gone, () => {})
  else gone()
  stones[key].focus({preventScroll: true})
  pile.cheer(0.25)
}

/* ---------- the four groups: one opens, the others fold ---------- */

const GROUPS = {1: 'Do now', 2: 'Schedule', 3: 'Delegate', 4: 'Drop'}
let group = 0 // which one is open; 0 is all four alike
const showsRows = q => group === q || (!group && !phone.matches)

function shapeGroups() {
  const box = $('matrix')
  box.dataset.open = String(group)
  for (const el of box.querySelectorAll('.q')) {
    const q = Number(el.dataset.q)
    const row = Math.ceil(q / 2) === Math.ceil(group / 2)
    const column = q % 2 === group % 2
    const open = showsRows(q)
    el.dataset.shape = open ? 'open' : !group ? 'even' : row ? 'thin' : column ? 'flat' : 'tiny'
    el.querySelector('.qhead').setAttribute('aria-expanded', String(open))
    el.querySelector('.qbody').inert = !open
  }
}

function openGroup(q) {
  group = group === q ? 0 : q
  buzz(8)
  shapeGroups()
  if (group) arrive($(`q${group}`).querySelectorAll('.task'), {from: 'translateX(-30px) scale(.8)', step: 38, delay: 120})
}

/* ---------- shared pieces ---------- */

const OPEN_EDITOR = '.editor, .item-editor'

// `fields` are {label, value, rows, input}; onSave gets their values and returns false to stay open.
function editor({cls = 'editor', fields, hint = '', onSave, onCancel}) {
  const inputs = fields.map(f => {
    const el = f.input ? h('input', {type: 'text'}) : h('textarea', {rows: String(f.rows ?? 5)})
    el.value = f.value ?? ''
    el.setAttribute('aria-label', f.label)
    if (f.placeholder) el.placeholder = f.placeholder
    return el
  })
  const save = () => {
    if (onSave(...inputs.map(i => i.value)) === false) inputs[0].focus()
  }
  const el = h('div', {class: cls},
    inputs.map((input, i) => (fields[i].caption
      ? h('div', {class: 'hz-edit'}, h('label', {}, fields[i].caption), input)
      : input)),
    h('div', {class: 'row'}, h('span', {class: 'hint'}, hint), button('btn ghost', 'Cancel', onCancel), button('btn', 'Save', save)))
  editorKeys(el, save, onCancel)
  for (const input of inputs) {
    if (input.tagName === 'INPUT') {
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
          e.preventDefault()
          save()
        }
      })
    }
  }
  return el
}

// Swap a node for an editor and put the cursor in it.
function openEditor(place, options) {
  const el = editor(options)
  place(el)
  el.querySelector('textarea, input').focus()
}

const cycle = (values, current) => values[(values.indexOf(current) + 1) % values.length]

const TAGS = {
  role: {
    unset: 'No role', values: () => [...store.roles.map(r => r.id), ''],
    name: v => byId(store.roles, v)?.name,
  },
  area: {unset: 'No area', values: () => [...AREAS.map(a => a.key), ''], name: v => AREAS.find(a => a.key === v)?.name},
  priority: {unset: 'No priority', values: () => [...store.priorities, ''], name: v => v},
}

// `find` looks the item up at tap time, because a save can replace the store underneath the page.
function tagChips(kinds, item, key, find) {
  return h('div', {class: 'tags'}, kinds.map(kind => {
    const {unset, values, name} = TAGS[kind]
    const label = name(item[kind] ?? '')
    return button(`tag${label ? '' : ' unset'}`, label || unset, () => {
      if (values().length < 2) return // nothing to link to yet
      change(() => {
        const target = find()
        if (target) target[kind] = cycle(values(), target[kind] ?? '')
      })
    }, {title: `Change ${kind}`, 'data-k': `${key}:${kind}`})
  }))
}

function linksLine(match) {
  const {text, cold} = linkText(linkCounts(store, match, today()))
  return h('div', {class: `links${cold ? ' cold' : ''}`}, text.split(' · ').map(part => h('span', {}, part.split(/(\d+)/).map((s, i) => (i % 2 ? h('b', {}, s) : s)))))
}

/* ---------- the day, in a word and a sentence ---------- */

function greet() {
  const {hour} = denverParts(now())
  const part = hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
  const day = today()
  headline.write(day.toLocaleDateString('en-US', {weekday: 'long'}))
  return phone.matches ? formatShort(day) : `${day.toLocaleDateString('en-US', {month: 'long', day: 'numeric'})}, ${part}`
}

// Every place that says what is left today reads this one count.
const habitsLeft = () => habitsToday(store, clock()).left

function renderHeader() {
  const day = today()
  const {doNow, open} = openCounts(store.tasks, day)
  const {due, left} = habitsToday(store, clock())
  const sentence = $('sentence')
  if (!sentence.children.length) {
    const say = (id, onclick) => h('button', {type: 'button', class: 'tell', id, onclick}, h('b', {}), h('span', {}))
    sentence.append(
      say('s-now', () => { group = 0; openGroup(1) }), say('s-open', () => { group = 1; openGroup(1) }),
      say('s-habits', () => arrive(document.querySelectorAll('#today-habits .seed'), {from: 'translateY(-30px) rotate(-14deg)', step: 60})))
  }
  $('date').textContent = greet()
  const write = (id, n, words) => {
    roll($(id).firstChild, n)
    $(id).lastChild.textContent = words
  }
  write('s-now', doNow, 'to do now')
  write('s-open', open, 'open')
  $('s-habits').hidden = !store.habits.length
  write('s-habits', left, left === 1 ? 'habit left' : 'habits left')

  // The sun rises with what is finished today.
  const finished = store.tasks.filter(t => t.done && t.doneOn === todayISO()).length + due.length - left
  const done = finished / Math.max(1, finished + doNow + left)
  sky.set({done})
  $('plan-btn').style.setProperty('--done', done.toFixed(3))
  renderTrend(day)
}

function renderTrend(day) {
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
    if (text) el.textContent = text
    return el
  }
  const base = 33
  const height = 32
  const weeks = trendWeeks(day)
  const bars = weeks.map((week, i) => {
    const stat = weekShare(store, week)
    const tall = stat.pct == null ? 0 : Math.max(2, stat.pct * height)
    const bar = svg('rect', {x: (i * (132 - 18) / 5).toFixed(1), y: (base - tall).toFixed(1), width: 18, height: tall.toFixed(1), rx: 3.5, class: i === 5 ? 'now' : ''})
    const when = `Week of ${formatShort(parseDay(week))}: `
    bar.append(svg('title', {}, when + (stat.n
      ? `${Math.round(stat.pct * 100)}% of ${stat.n} finished ${stat.n === 1 ? 'task was' : 'tasks were'} Q2`
      : 'no tasks finished')))
    return bar
  })
  const target = base - Q2_TARGET * height
  $('s-trend').replaceChildren(...bars, svg('line', {x1: 0, x2: 132, y1: target, y2: target, 'stroke-dasharray': '2 3'}))
  $('s-q2').textContent = q2Label(weekShare(store, weeks[5]))
}

/* ---------- ideas ---------- */

const denverTime = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
})

function ideaWhen(idea) {
  const at = new Date(idea.createdAt)
  if (idea.createdAt && !Number.isNaN(at.getTime())) return denverTime.format(at)
  return idea.createdOn ? formatShort(parseDay(idea.createdOn)) : ''
}

// The same small tilt every time for the same thing.
const lean = id => (([...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 50) / 10 - 2.5).toFixed(1)

function renderIdeas() {
  const n = store.ideas.length
  $('idea-count').textContent = `${n} saved`
  setCount('ideas', n, 'saved')
  if (!n) return paint($('ideas-body'), h('div', {class: 'blank'}, 'Nothing here yet. Drop a thought as soon as it shows up.'))
  paint($('ideas-body'), h('ul', {class: 'idea-list'}, store.ideas.map(({id, text, ...idea}) => {
    const li = h('li', {class: 'idea', 'data-in': true, 'data-flip': `idea:${id}`, style: `--lean:${lean(id)}deg`},
      h('div', {class: 'idea-text'}, text, h('span', {class: 'idea-when'}, ideaWhen(idea))),
      h('div', {class: 'act'},
        iconButton('✎', 'Edit idea', () => openEditor(el => li.replaceChildren(el), {
          cls: 'item-editor',
          fields: [{label: 'Edit this thought', placeholder: 'Edit this thought', value: byId(store.ideas, id)?.text, rows: 3}],
          onCancel: renderIdeas,
          onSave: value => {
            if (!value.trim()) return false
            const target = byId(store.ideas, id)
            if (target) target.text = value.trim()
            renderIdeas()
            queueSave()
          },
        })),
        iconButton('✕', 'Delete idea', () => change(() => removeById(store.ideas, id)))))
    return li
  })))
}

function keepIdea(text) {
  const idea = {id: uniqueListId('idea', store.ideas), text, createdAt: now().toISOString(), createdOn: todayISO()}
  return optimistic(() => store.ideas.unshift(idea), () => removeById(store.ideas, idea.id))
}

async function addIdea() {
  const input = $('idea-text')
  const text = input.value.trim()
  if (!text) return
  input.value = ''
  input.focus()
  if (!(await keepIdea(text)) && !input.value) input.value = text
}

/* ---------- tasks ---------- */

async function addTask(title, due = '', role = '') {
  const task = {
    id: uniqueSlug(title, store.tasks), title, due, done: false, doneOn: null, doneQuadrant: null,
    important: true, area: 'other', project: '', role,
    reason: "Not auto-sorted. Tap ⇅ if it isn't important", createdAt: now().toISOString(),
  }
  return optimistic(() => store.tasks.push(task), () => removeById(store.tasks, task.id))
}

function dropCompleted(task) {
  const i = store.completedTasks.findIndex(c =>
    c.title === task.title && c.doneOn === task.doneOn && c.doneQuadrant === task.doneQuadrant)
  if (i >= 0) store.completedTasks.splice(i, 1)
}

function setTaskDone(task, done) {
  if (!done) {
    dropCompleted(task)
    Object.assign(task, {done: false, doneOn: null, doneQuadrant: null})
    return
  }
  Object.assign(task, {doneQuadrant: quadrant(task, today()), done: true, doneOn: todayISO()})
  const {title, doneOn, doneQuadrant} = task
  if (!store.completedTasks.some(c => c.title === title && c.doneOn === doneOn && c.doneQuadrant === doneQuadrant)) {
    store.completedTasks.unshift({title, doneOn, doneQuadrant})
  }
}

function taskRow(task, day, i) {
  const {id} = task
  const due = task.done ? '' : dueLabel(task.due, day)
  const row = h('li', {class: `task${task.done ? ' done' : ''}`, 'data-id': id, 'data-flip': `task:${id}`, style: `--i:${Math.min(i, 9)}`},
    h('input', {type: 'checkbox', checked: !!task.done, 'aria-label': `Done: ${task.title}`, 'data-k': `${id}:done`, onchange: event => finish(id, event.target.checked, middle(event.target))}),
    button('tt', [h('span', {}, task.title), due && h('em', {class: `due${urgent(task, day) ? ' hot' : ''}`}, due)], event => openTask(id, event.currentTarget.closest('.task')),
      {'aria-label': `Open ${task.title}${due ? `, ${due}` : ''}`, 'data-k': `${id}:open`}))
  row.addEventListener('pointerdown', event => grab(event, id, row))
  return row
}

// Check a task off, or put it back. Either way there is a way back.
function finish(id, done, from) {
  const task = byId(store.tasks, id)
  if (!task || !!task.done === done) return
  if (done && !justChecked) justChecked = `${id}:done`
  change(() => setTaskDone(byId(store.tasks, id), done))
  if (!done) return
  celebrate(from, dayIsDone())
  offerUndo(`Done: ${task.title}`, () => change(() => {
    const target = byId(store.tasks, id)
    if (target?.done) setTaskDone(target, false)
  }))
}
const dayIsDone = () => openCounts(store.tasks, today()).doNow === 0 && habitsLeft() === 0 && store.habits.length > 0

function removeTask(id) {
  const i = store.tasks.findIndex(t => t.id === id)
  if (i < 0) return
  const kept = clone(store.tasks[i])
  closeTask()
  change(() => {
    if (kept.done) dropCompleted(kept)
    removeById(store.tasks, id)
  })
  offerUndo(`Removed: ${kept.title}`, () => change(() => {
    if (byId(store.tasks, id)) return
    store.tasks.splice(i, 0, kept)
    if (kept.done) store.completedTasks.unshift({title: kept.title, doneOn: kept.doneOn, doneQuadrant: kept.doneQuadrant})
  }))
}

function renderMatrix() {
  const day = today()
  const {buckets} = openCounts(store.tasks, day)
  const shown = store.tasks.filter(t => visible(t, day)).sort((a, b) =>
    !!a.done - !!b.done || (a.due || '9999').localeCompare(b.due || '9999'))
  const focused = document.activeElement?.dataset?.k
  for (const q of [1, 2, 3, 4]) {
    roll(document.querySelector(`[data-count="${q}"]`), buckets[q])
    const rows = shown.filter(t => quadrant(t, day) === q)
    paint($(`q${q}`), rows.length
      ? h('ul', {}, rows.map((t, i) => taskRow(t, day, i)))
      : h('p', {class: 'empty'}, ['Nothing on fire.', 'Nothing here yet. This is the one to fill.', 'Nothing to hand off.', 'Nothing to let go of.'][q - 1]))
  }
  // A task that moved to another group keeps the keyboard on it.
  if (focused && document.activeElement === document.body) {
    [...document.querySelectorAll('.matrix [data-k]')].find(el => el.dataset.k === focused)?.focus({preventScroll: true})
  }
  shapeGroups()
}

/* ---- carrying a task to another group ---- */

let carried = false
function grab(event, id, row) {
  if (event.button || event.target.matches('input') || row.closest('.q').dataset.shape !== 'open') return
  const mouse = event.pointerType === 'mouse'
  const from = [event.clientX, event.clientY]
  const box = row.getBoundingClientRect()
  let ghost = null
  let over = null
  let lean = 0
  const before = group
  const hold = mouse ? 0 : setTimeout(() => lift(), 280)
  const still = e => { if (ghost) e.preventDefault() } // the page must not scroll under a carried task
  function lift() {
    ghost = h('div', {class: 'carried', style: `width:${Math.min(box.width, 300)}px`}, byId(store.tasks, id)?.title ?? '')
    document.body.append(ghost)
    row.classList.add('lifted')
    $('matrix').classList.add('dropping')
    group = 0
    shapeGroups()
    buzz(20)
    carry(from[0], from[1])
    move(ghost, [{scale: '.8'}, {scale: '1'}])
  }
  function carry(x, y) {
    ghost.style.translate = `${x - Math.min(box.width, 300) / 2}px ${y - 30}px`
    ghost.style.rotate = `${lean}deg`
    const next = document.elementsFromPoint(x, y).find(el => el.matches?.('.q'))
    if (next === over) return
    over?.classList.remove('over')
    over = next
    over?.classList.add('over')
    if (over) buzz(6)
  }
  const track = e => {
    const far = Math.hypot(e.clientX - from[0], e.clientY - from[1])
    if (!ghost && mouse && far > 6) lift()
    if (!ghost && !mouse && far > 10) return end()
    if (!ghost) return
    lean = Math.max(-14, Math.min(14, lean * 0.7 + (e.movementX || 0) * 0.9))
    carry(e.clientX, e.clientY)
  }
  const end = e => {
    clearTimeout(hold)
    removeEventListener('pointermove', track)
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
    document.removeEventListener('touchmove', still)
    if (!ghost) return
    ghost.remove()
    row.classList.remove('lifted')
    over?.classList.remove('over')
    $('matrix').classList.remove('dropping')
    const q = e?.type === 'pointerup' && over ? Number(over.dataset.q) : 0
    group = q && before ? q : before
    shapeGroups()
    if (q) dropIn(id, q)
    carried = true // the click that follows letting go is not a tap
    setTimeout(() => { carried = false }, 60)
  }
  addEventListener('pointermove', track)
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
  document.addEventListener('touchmove', still, {passive: false})
}

// Up and down sets importance. Left and right is about the date, so a real deadline is never changed without asking.
function dropIn(id, q) {
  const day = today()
  const task = byId(store.tasks, id)
  if (!task || quadrant(task, day) === q) return
  const {due, important, reason} = task
  const soon = q === 1 || q === 3
  const matters = q <= 2
  const dated = soon && !urgent(task, day) // it had no pressing date, so it gets today's
  change(() => {
    const target = byId(store.tasks, id)
    if ((target.important !== false) !== matters) Object.assign(target, {important: matters, reason: `Marked ${matters ? '' : 'not '}important by you`})
    if (dated) target.due = todayISO()
  })
  if (!soon && urgent(byId(store.tasks, id), day)) return openTask(id, null, `It’s urgent because of its date (${dueLabel(due, day)}). When should it be due?`)
  offerUndo(`Moved to ${GROUPS[q]}${dated ? ', due today' : ''}`, () => change(() => Object.assign(byId(store.tasks, id) ?? {}, {due, important, reason})))
}

/* ---- one task, opened up ---- */

let taskId = ''
let taskNote = ''
let rolled = false // the die chose it
let asking = '' // which of the three folded choices is open

const whens = day => {
  const saturday = addDays(day, (6 - day.getDay() + 7) % 7 || 7)
  return [['Today', isoDay(day)], ['Tomorrow', isoDay(addDays(day, 1))], ['Saturday', isoDay(saturday)], ['Next week', isoDay(addDays(weekStart(day), 8))], ['No date', '']]
    .filter(([, due], i, all) => all.findIndex(([, other]) => other === due) === i)
}

function openTask(id, from, note = '', byDie = false) {
  if (carried || !byId(store.tasks, id)) return
  taskId = id
  taskNote = note
  rolled = byDie
  asking = ''
  const sheet = $('sheet')
  sheet.hidden = false
  $('app').inert = true
  for (const leaving of sheet.firstElementChild?.getAnimations() ?? []) leaving.cancel() // the last card may still be on its way out
  drawTask()
  const card = sheet.firstElementChild
  const box = card.getBoundingClientRect()
  const r = from?.getBoundingClientRect?.() ?? $('pick').getBoundingClientRect()
  move(card, [{transform: `translate(${r.left + r.width / 2 - box.left - box.width / 2}px,${r.top + r.height / 2 - box.top - box.height / 2}px) scale(${Math.max(0.12, r.width / box.width)},${Math.max(0.08, r.height / box.height)})`, borderRadius: '60px'}, {transform: 'none'}], {easing: SOFT, duration: 620})
  arrive(card.children, {from: 'translateY(26px) scale(.94)', step: 38, delay: 90})
  card.focus({preventScroll: true})
}

function closeTask() {
  if (!taskId) return
  const id = taskId
  taskId = ''
  const sheet = $('sheet')
  $('app').inert = false
  const out = move(sheet.firstElementChild, [{transform: 'none', opacity: 1}, {transform: 'translateY(40px) scale(.7)', opacity: 0}], {duration: 200, easing: 'ease-in', fill: 'both'})
  const gone = () => {
    if (taskId) return
    sheet.hidden = true
    sheet.replaceChildren()
  }
  if (out) out.finished.then(gone, gone)
  else gone()
  const row = document.querySelector(`.task[data-id="${CSS.escape(id)}"] .tt`)
  ;(row?.closest('[inert]') ? row.closest('.q').querySelector('.qhead') : row)?.focus({preventScroll: true})
}

function drawTask() {
  const task = byId(store.tasks, taskId)
  if (!task) return closeTask()
  const day = today()
  const q = quadrant(task, day)
  const id = taskId
  const edit = fn => () => change(() => {
    const target = byId(store.tasks, id)
    if (target) fn(target)
  })
  const choices = (label, list, value, set) => h('div', {class: 'choices', role: 'group', 'aria-label': label}, h('span', {class: 'asks'}, label),
    list.map(([text, key]) => button('choice', text, edit(t => set(t, key)), {'aria-pressed': String(value === key), 'data-k': `sheet:${label}:${key}`})))
  const date = h('input', {type: 'date', 'aria-label': 'Pick a date', 'data-k': 'sheet:date', onchange: edit(t => { t.due = date.value })})
  date.value = task.due || ''
  const sheet = $('sheet')
  sheet.dataset.q = String(q)
  let card = sheet.firstElementChild
  if (!card) {
    card = h('div', {class: 'card', role: 'dialog', 'aria-modal': 'true', tabindex: '-1'})
    sheet.append(card)
  }
  card.setAttribute('aria-label', task.title)
  const whenBox = choices('When', whens(day), task.due || '', (t, due) => { t.due = due })
  whenBox.append(date)
  // Role, life area and priority rest as one button each and open into their choices.
  const links = [
    store.roles.length > 0 && ['Role', TAGS.role.name(task.role) || 'No role', [...store.roles.map(r => [r.name, r.id]), ['None', '']], TAGS.role.name(task.role) ? task.role : '', (t, role) => { t.role = role }],
    ['Life area', areaName(task.area), AREA_CYCLE.map(key => [areaName(key), key]), task.area || 'other', (t, area) => { t.area = area }],
    store.priorities.length > 0 && ['Priority', task.project || 'No priority', [...store.priorities.map(p => [p, p]), ['None', '']], task.project ?? '', (t, project) => { t.project = project }],
  ].filter(Boolean)
  const folded = h('div', {class: 'links-box'},
    h('div', {class: 'choices'}, links.map(([label, value]) => button('choice link', [h('small', {}, label), h('span', {}, value)], () => {
      asking = asking === label ? '' : label
      drawTask()
      arrive(card.querySelectorAll('.links-box > .choices:last-child .choice'), {from: 'translateY(-30px) scale(.5)', step: 34})
    }, {'aria-expanded': String(asking === label), 'data-k': `sheet:open:${label}`}))),
    links.filter(([label]) => label === asking).map(([label, , list, value, set]) => choices(label, list, value, set)))
  paint(card,
    h('div', {class: 'card-top'}, h('b', {class: 'where'}, rolled ? 'How about this one?' : GROUPS[q]), button('ball', '✕', closeTask, {'aria-label': 'Close', 'data-k': 'sheet:close'})),
    h('h2', {}, task.title),
    (taskNote || task.reason) && h('p', {class: taskNote ? 'note' : 'why'}, taskNote || task.reason),
    h('div', {class: 'card-main'},
      button('btn big', task.done ? 'Not done after all' : 'Done', event => {
        const from = middle(event.currentTarget)
        const done = !task.done
        if (done) closeTask()
        finish(id, done, from)
      }, {'data-k': 'sheet:done'}),
      rolled && button('btn quiet', 'Pick another', () => {
        closeTask()
        pickOne(id)
      }, {'data-k': 'sheet:again'})),
    whenBox,
    choices('Does it matter?', [['Yes, it matters', true], ['Not really', false]], task.important !== false, (t, important) => {
      Object.assign(t, {important, reason: important ? 'Marked important by you' : 'Marked not important by you'})
    }),
    folded,
    button('btn quiet out', 'Remove this task', () => removeTask(id), {'data-k': 'sheet:remove'}))
}

/* ---- the die: something to start on ---- */

function pickOne(not = '') {
  const day = today()
  const open = store.tasks.filter(t => !t.done && visible(t, day))
  const pool = [1, 2, 3, 4].map(q => open.filter(t => quadrant(t, day) === q && (t.id !== not || open.length === 1))).find(list => list.length)
  if (!pool) {
    move($('pick'), [{rotate: '0deg'}, {rotate: '720deg'}], {duration: 900})
    return setStatus('Nothing to pick. Add something first.', 2600)
  }
  const chosen = pool[Math.floor(Math.random() * pool.length)]
  buzz([10, 60, 10, 60, 10, 60, 20])
  move($('pick'), [{rotate: '0deg', scale: '1'}, {rotate: '540deg', scale: '1.35'}, {rotate: '720deg', scale: '1'}], {duration: 950, easing: 'cubic-bezier(.2,.7,.2,1)'})
  const dots = [...document.querySelectorAll('.task:not(.done)')].filter(el => el.checkVisibility())
  dots.forEach((el, i) => move(el, [{translate: '0 0'}, {translate: '0 -9px'}, {translate: '0 0'}], {delay: i * 45, duration: 320, easing: 'ease-in-out'}))
  setTimeout(() => openTask(chosen.id, $('pick'), '', true), calm.matches ? 0 : 780)
}

/* ---- undo ---- */

let undoTimer
function offerUndo(text, back) {
  const bar = $('undo')
  clearTimeout(undoTimer)
  const close = () => { bar.hidden = true }
  bar.replaceChildren(h('span', {}, text), button('btn', 'Undo', () => {
    close()
    back()
  }))
  bar.hidden = false
  move(bar, [{translate: '0 -180%', scale: '.7'}, {translate: '0 0', scale: '1'}])
  undoTimer = setTimeout(close, 6500)
}

/* ---- adding: a task, an idea or a someday ---- */

const KINDS = [['task', 'Task'], ['idea', 'Idea'], ['someday', 'Someday']]
let kind = 'task'
let when = ''

function drawAdd() {
  const day = today()
  const date = h('input', {type: 'date', id: 't-due', 'aria-label': 'Due date (optional)', onchange: () => {
    when = date.value
    drawAdd()
  }})
  date.value = when
  const pick = (list, value, set, label) => h('div', {class: 'choices', role: 'group', 'aria-label': label}, list.map(([key, text]) =>
    button('choice', text, () => {
      set(key)
      drawAdd()
      $('t-title').focus({preventScroll: true})
    }, {'aria-pressed': String(key === value), 'data-k': `add:${label}:${key}`})))
  const whenBox = pick(whens(day).map(([text, due]) => [due, text]), when, due => { when = due }, 'Due')
  whenBox.append(date)
  paint($('add-more'), h('div', {}, pick(KINDS, kind, next => { kind = next }, 'What is it?'), kind === 'task' && whenBox))
  $('add').dataset.kind = kind
  const q = kind === 'task' ? quadrant({due: when, important: true}, day) : 0
  for (const el of document.querySelectorAll('.q')) el.classList.toggle('aim', Number(el.dataset.q) === q)
}

async function addSomething() {
  const input = $('t-title')
  const text = input.value.trim()
  if (!text) return
  const due = $('t-due')?.value ?? when
  input.value = ''
  when = ''
  drawAdd()
  input.focus()
  const from = middle(input)
  let saving
  if (kind === 'idea') {
    light.fly(from, middle(stones.ideas), () => move(stones.ideas, [{scale: '1'}, {scale: '1.4'}, {scale: '1'}]))
    saving = keepIdea(text)
  } else if (kind === 'someday') {
    light.fly(from, middle(stones.bucket), () => move(stones.bucket, [{scale: '1'}, {scale: '1.4'}, {scale: '1'}]))
    saving = keepSomeday(text, '')
  } else {
    const q = quadrant({due, important: true}, today())
    if (group && group !== q) openGroup(q)
    light.fly(from, middle($(`q${q}`)))
    saving = addTask(text, due)
  }
  if ((await saving) || input.value) return
  input.value = text
  when = due
  drawAdd()
}

/* ---------- habits ---------- */

// A ring in segments: seven for a week of days in a row, or one for each time a weekly goal asks for.
function gauge(lit, on, of = 7) {
  const at = turn => `${(20 + 18 * Math.sin(turn * Math.PI * 2)).toFixed(2)} ${(20 - 18 * Math.cos(turn * Math.PI * 2)).toFixed(2)}`
  const parts = Array.from({length: of}, (_, i) => `<path class="${i < lit ? 'lit' : ''}" d="M${at((i + 0.09) / of)}A18 18 0 ${of === 1 ? 1 : 0} 1 ${at((i + 0.91) / of)}"/>`)
  return drawing(`gauge${on ? ' on' : ''}`, '0 0 40 40', parts.join('')) // numbers only
}

function tapHabit(habit, iso, mark, el) {
  const from = middle(el)
  if (mark && el.dataset.k) justChecked = el.dataset.k
  change(() => setMark(store, habit.id, iso, mark))
  if (mark) celebrate(from, iso === todayISO() && dayIsDone())
}

// One tap each: last night's check, what is due today, then this week's goals with their own count.
function renderTodayHabits() {
  const at = clock()
  const {due, goals} = habitsToday(store, at)
  const asks = morningCheck(store, at.night, at)
  const waiting = asks.filter(ask => ask.mark === null).length
  const owed = asks.some(ask => ask.mark === null && ask.rule.log === 'next') // the rest could be answered yesterday
  const missed = asks.some(ask => ask.mark === false)
  const seeds = due.filter(({iso}) => iso === at.today).map(({habit, iso, mark}) => {
    const n = streak(store, habit, at)
    return button(`seed${mark ? ' on' : ''}`, [h('span', {class: 'pot'}, gauge(n, mark), h('b', {}, String(n))), h('span', {class: 'name'}, habit.name)],
      event => tapHabit(habit, iso, mark ? null : true, event.currentTarget.firstChild), {'aria-pressed': String(!!mark), 'aria-label': `${habit.name}, today`, 'data-k': `seed:${habit.id}`, 'data-flip': `seed:${habit.id}`})
  })
  if (asks.length) {
    seeds.unshift(button(`seed night${owed ? '' : ' on'}`, [h('span', {class: 'pot'}, gauge(asks.length - waiting, !owed, asks.length), h('b', {}, waiting ? '?' : missed ? '✕' : '✓')), h('span', {class: 'name'}, 'Last night')],
      event => habits.openNight(at.night, event.currentTarget), {'aria-label': `Last night: ${waiting ? `${waiting} of ${asks.length} not logged` : 'all logged'}`, 'data-k': 'seed-night', 'data-flip': 'seed-night'}))
  }
  if (!store.habits.length) {
    seeds.push(button('seed new', [h('span', {class: 'pot'}, gauge(0, false)), h('span', {class: 'name'}, 'Add a habit')], event => {
      openRoom('habits', event.currentTarget)
      editSection('habits')
    }))
  }
  paint($('today-habits'), seeds.length ? seeds : h('p', {class: 'hint'}, 'No habits are due today.'))
  paint($('week-goals'), goals.map(({habit, on, kept, target}) => {
    const name = habit.noun ? habit.noun.toLowerCase() : habit.name
    return button(`goal${on ? ' on' : ''}`, [gauge(kept, on, target), h('span', {}, h('b', {}, `${kept} of ${target}`), ` ${name}`)],
      event => tapHabit(habit, at.today, on ? null : true, event.currentTarget.firstChild),
      {'aria-pressed': String(on), 'aria-label': `${habit.name}, ${kept} of ${target} this week, ${on ? 'logged today' : 'log today'}`, 'data-k': `goal:${habit.id}`})
  }))
  $('week-goals').hidden = !goals.length
  const flag = habits.tonightFlag()
  if ($('tonight-flag').textContent !== (flag?.textContent ?? '')) $('tonight-flag').replaceChildren(...[flag].filter(Boolean)) // said once, not on every redraw
}

let weeksBack = 0 // which week the grid shows; 0 is this one

function renderHabits() {
  setCount('habits', store.habits.length)
  if (!store.habits.length) return paint($('habits-body'), h('div', {class: 'blank'}, 'No habits yet. Tap Edit and write one habit per line.'))
  const day = today()
  const at = clock()
  const first = addDays(weekStart(day), -7 * weeksBack)
  const days = Array.from({length: 7}, (_, i) => addDays(first, i))
  const step = by => () => {
    weeksBack += by
    renderHabits()
  }
  paint($('habits-body'),
    h('div', {class: 'week-bar'},
      button('round', '‹', step(1), {'aria-label': 'Earlier week', 'data-k': 'week-back'}),
      h('span', {'aria-live': 'polite'}, weeksBack ? `${formatShort(days[0])} – ${formatShort(days[6])}` : 'This week'),
      button('round', '›', step(-1), {'aria-label': 'Later week', disabled: !weeksBack, 'data-k': 'week-next'})),
    h('div', {},
      h('div', {class: 'habit days'}, h('span'), days.map(d => {
        const now = isoDay(d) === at.today
        return h('span', {class: now ? 'now' : ''}, now ? 'Today' : d.toLocaleDateString('en-US', {weekday: 'short'}).slice(0, 2))
      }), h('span')),
      store.habits.map(habit => {
        const n = streak(store, habit, at)
        const {days: week, weekly, kept, target} = habitWeek(store, habit, isoDay(first), at)
        const row = h('div', {class: 'habit', 'data-in': true},
          h('div', {class: 'hn'}, habit.name,
            h('div', {class: 'tags'}, button('tag schedule', habits.scheduleLabel(habit), () => habits.editSchedule(habit.id, el => row.replaceChildren(el), renderHabits),
              {'aria-label': `Schedule for ${habit.name}: ${habits.scheduleLabel(habit)}`, 'data-k': `${habit.id}:schedule`}),
            ...tagChips(['role', 'area', 'priority'], habit, habit.id, () => byId(store.habits, habit.id)).children)),
          habits.cells(habit, week, tapHabit),
          weekly ? h('div', {class: 'streak'}, gauge(kept, true, target), h('span', {}, h('b', {}, String(kept)), ` of ${target}`))
            : h('div', {class: 'streak'}, gauge(n, true), h('span', {}, h('b', {}, String(n)), n === 1 ? ' day' : ' days')))
        return row
      })),
    habits.sleepPanel(),
    h('div', {class: 'row last-week'}, button('btn quiet', 'How last week went', event => planner.lastWeek(event.currentTarget), {'data-k': 'last-week'})))
}

// Rebuild a named list from textarea lines, keeping whatever already belongs to each name.
function renameList(list, text, fresh) {
  const next = []
  for (const name of uniqueLines(text)) {
    const existing = list.find(item => item.name.trim().toLowerCase() === name.toLowerCase())
    next.push(existing ? {...existing, name} : {id: uniqueSlug(name, [...list, ...next]), name, ...fresh})
  }
  return next
}

/* ---------- priorities and roles ---------- */

function renderPriorities() {
  const {priorities} = store
  setCount('priorities', priorities.length)
  const last = priorities.length - 1
  const shift = (i, by) => change(() => store.priorities.splice(i + by, 0, ...store.priorities.splice(i, 1)))
  paint($('priorities-body'), priorities.length
    // The more it matters, the wider and larger it is set.
    ? h('ol', {class: 'prio'}, priorities.map((name, i) => h('li', {'data-in': true, 'data-flip': `prio:${name}`, style: `--rank:${last ? (i / last).toFixed(2) : 0}`},
      h('span', {class: 'rank'}, String(i + 1)), h('span', {class: 'pname'}, name), linksLine({priority: name}),
      h('div', {class: 'act'},
        iconButton('↑', `Move ${name} up`, () => shift(i, -1), {disabled: !i, 'data-k': `up:${name}`}),
        iconButton('↓', `Move ${name} down`, () => shift(i, 1), {disabled: i === last, 'data-k': `down:${name}`})))))
    : h('div', {class: 'blank'}, 'What matters most right now? Tap Edit and put it on the first line.'))
}

const unfolded = new Set() // which roles are open

function renderRoles() {
  const {roles, tasks} = store
  const week = weekDays(today())
  $('roles-week').textContent = `${formatShort(parseDay(week[0]))} – ${formatShort(parseDay(week[6]))}`
  setCount('roles', roles.length)
  if (!roles.length) return paint($('roles-body'), h('div', {class: 'blank'}, 'Which hats do you wear? Tap Edit and list them, one per line.'))
  paint($('roles-body'), h('ul', {class: 'roles'}, roles.map(role => {
    const items = role.items ?? []
    const open = unfolded.has(role.id)
    const list = h('ul', {class: 'role-items'}, items.length
      ? items.map(item => {
        const on = tasks.some(t => !t.done && t.role === role.id && t.title === item)
        return h('li', {}, h('span', {class: 'it'}, item),
          button('btn send', on ? 'On matrix' : 'Send to matrix', event => {
            light.fly(middle(event.currentTarget), middle(stones.roles))
            addTask(item, '', role.id)
          }, {disabled: on, 'aria-label': on ? `${item} is on the matrix` : `Send ${item} to the matrix`}))
      })
      : h('li', {class: 'blank'}, 'No goals or to-dos yet.'))
    const li = h('li', {class: `role${open ? ' open' : ''}`, 'data-in': true, 'data-flip': `role:${role.id}`},
      h('div', {class: 'role-top'},
        h('button', {type: 'button', class: 'role-name', 'aria-expanded': String(open), 'data-k': `role:${role.id}`, onclick: () => {
          if (!unfolded.delete(role.id)) unfolded.add(role.id)
          const now = unfolded.has(role.id)
          li.classList.toggle('open', now)
          li.querySelector('.role-name').setAttribute('aria-expanded', String(now))
          li.querySelector('.unfold').inert = !now
          if (now) arrive(li.querySelectorAll('.role-items li'), {from: 'translateY(-18px) scale(.9)', step: 40})
        }}, role.name),
        button('btn quiet', 'Edit', () => {
          unfolded.add(role.id)
          li.classList.add('open')
          li.querySelector('.unfold').inert = false
          openEditor(el => list.replaceWith(el), {
            fields: [{label: `Goals and to-dos for ${role.name}`, value: items.join('\n')}],
            hint: 'Goals and to-dos, one per line',
            onCancel: renderRoles,
            onSave: text => {
              const target = byId(store.roles, role.id)
              if (target) target.items = parseLines(text)
              renderRoles()
              queueSave()
            },
          })
        }, {'aria-label': `Edit ${role.name}`})),
      linksLine({role: role.id}), h('div', {class: 'unfold', inert: !open}, list))
    return li
  })))
}

/* ---------- quarterly goals ---------- */

const goalKey = g => g.id || g.text
const findQuarterGoal = (sectionId, key) => byId(store.quarterlyGoals, sectionId)?.goals.find(g => goalKey(g) === key)

function takeQuarterGoal(sectionId, key) {
  const goals = byId(store.quarterlyGoals, sectionId)?.goals ?? []
  const i = goals.findIndex(g => goalKey(g) === key)
  return i < 0 ? null : goals.splice(i, 1)[0]
}

function quarterGoalRow(section, goal) {
  const key = goalKey(goal)
  const find = () => findQuarterGoal(section.id, key)
  const li = h('li', {class: 'qgoal'},
    button('gcheck', '', event => reach(event, () => {
      const hit = takeQuarterGoal(section.id, key)
      if (!hit) return
      store.achieved.unshift({
        text: hit.text, area: 'quarterly', horizon: 'quarterly', sectionId: section.id, sectionName: section.name,
        goalId: hit.id ?? '', role: hit.role ?? '', priority: hit.priority ?? '', doneOn: todayISO(),
      })
    }), {title: 'Hit', 'aria-label': `Hit: ${goal.text}`}),
    h('div', {class: 'gt'}, goal.text, tagChips(['role', 'priority'], goal, `${section.id}:${key}`, find)),
    h('div', {class: 'act'},
      iconButton('✎', 'Edit goal', () => openEditor(el => li.replaceChildren(el), {
        cls: 'item-editor',
        fields: [{label: 'Edit goal', value: find()?.text, input: true}],
        onCancel: renderQuarterly,
        onSave: text => {
          if (!text.trim()) return false
          const target = find()
          if (target) target.text = text.trim()
          renderQuarterly()
          queueSave()
        },
      })),
      iconButton('✕', 'Remove goal', () => change(() => takeQuarterGoal(section.id, key)))))
  return li
}

function quarterCard(section) {
  const {id, name} = section
  const bar = h('div', {class: 'bar'}, h('h3', {}, name), h('div', {class: 'qcard-actions'},
    button('btn quiet', 'Rename', () => openEditor(el => bar.replaceWith(el), {
      fields: [{label: 'Section name', value: name, input: true}],
      onCancel: renderQuarterly,
      onSave: text => {
        if (!text.trim()) return false
        const target = byId(store.quarterlyGoals, id)
        if (target) target.name = text.trim()
        renderQuarterly()
        queueSave()
      },
    }), {'aria-label': `Rename ${name}`}),
    button('btn quiet', 'Delete', () => change(() => removeById(store.quarterlyGoals, id)), {'aria-label': `Delete ${name}`})))
  const input = h('input', {type: 'text', placeholder: 'Add a goal', 'aria-label': `Add a goal to ${name}`, autocomplete: 'off', 'data-k': `${id}:new`})
  const add = async event => {
    event.preventDefault()
    const text = input.value.trim()
    if (!text) return
    const goal = {id: uniqueListId('qgoal', store.quarterlyGoals.flatMap(s => s.goals)), text}
    input.value = ''
    const saved = await optimistic(() => byId(store.quarterlyGoals, id)?.goals.push(goal), () => takeQuarterGoal(id, goal.id))
    if (saved) return
    const again = [...document.querySelectorAll('.qgoal-add input')].find(el => el.dataset.k === `${id}:new`)
    if (again && !again.value) again.value = text
  }
  return h('div', {class: 'qcard', 'data-section': id, 'data-in': true, 'data-flip': `section:${id}`}, bar,
    section.goals.length
      ? h('ul', {class: 'wins'}, section.goals.map(g => quarterGoalRow(section, g)))
      : h('div', {class: 'blank'}, 'None yet.'),
    h('form', {class: 'qgoal-add', onsubmit: add}, input, h('button', {type: 'submit', class: 'btn'}, 'Add')))
}

function renderQuarterly() {
  const sections = store.quarterlyGoals
  const goals = quarterlyGoalCount(store)
  titles.quarterly.write(quarterlyHeading())
  setCount('quarterly', goals)
  paint($('quarterly-body'), sections.length
    ? h('div', {class: 'qgoals', 'data-count': String(sections.length)}, sections.map(quarterCard))
    : h('div', {class: 'quarter-empty blank'}, 'Ninety days is long enough to change something. Add a section, then the goals you want to hit.'))
}

async function addQuarterSection() {
  const input = $('quarter-name')
  const name = input.value.trim()
  if (!name) return
  const section = {id: uniqueListId('quarter', store.quarterlyGoals), name, goals: []}
  input.value = ''
  const saved = await optimistic(() => store.quarterlyGoals.push(section), () => removeById(store.quarterlyGoals, section.id))
  if (!saved && !input.value) input.value = name
}

/* ---------- life-area goals ---------- */

// Edit one area in its current three-horizon shape, upgrading an older flat list on the way.
function editArea(area, fn) {
  const goals = goalsOf(store, area)
  fn(goals)
  store.goals[area] = goals
}

function areaGoalRow(area, hz, goal) {
  const find = () => {
    const goals = goalsOf(store, area)
    store.goals[area] = goals
    return goals[hz].find(g => g.text === goal.text)
  }
  return h('li', {},
    button('gcheck', '', event => reach(event, () => editArea(area, goals => {
      const i = goals[hz].findIndex(g => g.text === goal.text)
      if (i < 0) return
      const [{text, role = '', priority = ''}] = goals[hz].splice(i, 1)
      store.achieved.unshift({text, area, horizon: hz, role, priority, doneOn: todayISO()})
    })), {title: 'Mark accomplished', 'aria-label': `Mark accomplished: ${goal.text}`}),
    h('div', {class: 'gt'}, goal.text, tagChips(['role', 'priority'], goal, `${area}:${hz}:${goal.text}`, find)))
}

function editAreaGoals(area, name, panel) {
  openEditor(el => panel.replaceChildren(el), {
    fields: HZ.map(({k, name: label}) => ({
      label: `${name}: ${label}`, caption: label, rows: 3, value: goalsOf(store, area)[k].map(g => g.text).join('\n'),
    })),
    hint: 'One goal per line',
    onCancel: renderGoals,
    onSave: (...texts) => {
      editArea(area, goals => {
        const old = HZ.flatMap(({k}) => goals[k].map(g => ({...g, hz: k})))
        HZ.forEach(({k}, i) => {
          goals[k] = uniqueLines(texts[i]).map(text => {
            const matches = old.filter(g => sameText(g.text, text))
            const {hz, ...kept} = matches.find(g => g.hz === k) ?? matches[0] ?? {}
            return {...kept, text}
          })
        })
      })
      renderGoals()
      queueSave()
    },
  })
}

let peak = AREAS[0].key // the life area that is open

// The outline of one mountain; its height comes from the page.
function ridge() {
  const svg = drawing('ridge', '0 0 100 100', '<path d="M0 100 17 70 23 74 37 33 42 37 51 1 60 25 65 21 79 64 85 60 100 100"/>')
  svg.setAttribute('preserveAspectRatio', 'none')
  return svg
}

function renderGoals() {
  const total = allGoals(store).length
  setCount('goals', total)
  const count = key => HZ.reduce((sum, {k}) => sum + goalsOf(store, key)[k].length, 0)
  const most = Math.max(1, ...AREAS.map(({key}) => count(key)))
  const goals = goalsOf(store, peak)
  const {name} = AREAS.find(a => a.key === peak)
  const panel = h('div', {class: 'horizons'}, HZ.map(({k, name: label}) => h('div', {class: 'hz', 'data-in': true}, h('h3', {}, label),
    h('ul', {class: 'goal-list'}, goals[k].length ? goals[k].map(g => areaGoalRow(peak, k, g)) : h('li', {class: 'blank'}, 'None yet.')))))
  paint($('areas'),
    // Each area is a mountain, as tall as the goals on it.
    h('div', {class: 'peaks', role: 'tablist', 'aria-label': 'Life areas'}, AREAS.map(({key, name: label}, i) => h('button', {
      type: 'button', class: 'peak', role: 'tab', 'aria-selected': String(key === peak), 'data-k': `peak:${key}`, style: `--tall:${(0.34 + 0.66 * count(key) / most).toFixed(2)};--i:${i}`,
      onclick: () => {
        peak = key
        renderGoals()
        arrive($('areas').querySelectorAll('.hz'), {from: 'translateY(70px) scale(.8)', step: 70})
      },
    }, h('i', {'aria-hidden': 'true'}, ridge()), h('b', {}, label), h('small', {}, String(count(key)))))),
    h('div', {class: 'area', 'data-area': peak}, h('div', {class: 'bar'}, linksLine({area: peak}), button('btn quiet', 'Edit', () => editAreaGoals(peak, name, panel), {'aria-label': `Edit ${name} goals`})), panel))
}

/* ---------- mission ---------- */

function renderMission() {
  setCount('mission', 0)
  paint($('mission-body'), store.mission
    ? h('p', {class: 'mission-text'}, store.mission.split(/(\s+)/).map((word, i) => (/^\s*$/.test(word) ? word : h('span', {class: 'word', 'data-in': i < 60 || null}, word))))
    : h('p', {class: 'mission-text blank'}, 'Why does any of this matter? Write it here, and judge every task against it.'))
}

/* ---------- accomplished ---------- */

function restoreWin(win) {
  const i = store.achieved.findIndex(a => jsonEq(a, win))
  if (i < 0) return
  store.achieved.splice(i, 1)
  const {text, role = '', priority = ''} = win
  if (win.area === 'quarterly') {
    const sections = store.quarterlyGoals
    let section = sections.find(s => s.id === win.sectionId)
      ?? sections.find(s => win.sectionName && sameText(s.name, win.sectionName))
    if (!section) {
      section = {id: win.sectionId || uniqueListId('quarter', sections), name: win.sectionName || 'Restored', goals: []}
      sections.push(section)
    }
    const all = sections.flatMap(s => s.goals)
    const id = win.goalId && !byId(all, win.goalId) ? win.goalId : uniqueListId('qgoal', all)
    section.goals.push({id, text, role, priority})
    return
  }
  const area = AREAS.some(a => a.key === win.area) ? win.area : 'physical'
  const hz = HZ.some(z => z.k === win.horizon) ? win.horizon : 'y1'
  editArea(area, goals => goals[hz].push({text, role, priority}))
}

function renderWins() {
  const {achieved} = store
  $('win-count').textContent = `${achieved.length} done`
  setCount('accomplished', achieved.length)
  if (!achieved.length) {
    return paint($('wins-body'), h('div', {class: 'blank'}, 'Nothing here yet. Check off a goal above and it lands here with the date you finished it.'))
  }
  const newest = [...achieved].sort((a, b) => (b.doneOn || '').localeCompare(a.doneOn || ''))
  paint($('wins-body'), h('div', {class: 'jar', id: 'jar', 'aria-hidden': 'true'}), h('ul', {class: 'wins'}, newest.map((win, i) => {
    const quarterly = win.area === 'quarterly'
    const line = [
      quarterly ? win.sectionName : areaName(win.area),
      quarterly ? 'Quarterly' : HZ.find(z => z.k === win.horizon)?.name,
      longDate(win.doneOn),
    ].filter(Boolean).join(', ')
    return h('li', {class: 'win', 'data-in': true, 'data-n': String(i)}, h('span', {class: 'mark-ok'}, icon(CHECK)),
      h('div', {class: 'wt'}, win.text, h('span', {class: 'wm'}, line)),
      button('btn quiet', 'Reopen', () => change(() => restoreWin(win)), {'aria-label': `Reopen ${win.text}`}))
  })))
  if (room === 'accomplished') fillJar()
}

// Every win is a marble. Shake the jar, or tap one to see which win it was.
function fillJar() {
  const jar = $('jar')
  if (!jar) return
  const rows = [...document.querySelectorAll('.win')].slice(0, 45)
  const marbles = rows.map((row, i) => h('button', {type: 'button', tabindex: '-1', class: 'marble', style: `--c:${i % 5};--s:${44 + ((i * 7) % 5) * 6}px`, onclick: () => {
    row.scrollIntoView({block: 'center', behavior: calm.matches ? 'auto' : 'smooth'})
    move(row, [{scale: '1'}, {scale: '1.06'}, {scale: '1'}], {delay: 200})
  }}))
  jar.replaceChildren(...marbles)
  createPile(jar, {sunSize: () => 0, hops: false}).fill(marbles)
}

/* ---------- bucket list ---------- */

function renderBucket() {
  const items = store.bucketList
  const open = items.filter(i => !i.done).length
  $('bucket-count').textContent = `${open} open, ${items.length} total`
  setCount('bucket', open, 'open')
  if (!items.length) {
    return paint($('bucket-body'), h('div', {class: 'blank'}, 'Nothing on the list yet. Add the things you want to do someday.'))
  }
  paint($('bucket-body'), h('ul', {class: 'bucket-list'}, items.map(({id, text, note, done, doneOn}) => {
    const li = h('li', {class: `bucket-item${done ? ' done' : ''}`, 'data-in': true, 'data-flip': `bucket:${id}`},
      h('input', {type: 'checkbox', checked: !!done, 'aria-label': `Done: ${text}`, 'data-k': `${id}:done`,
        onchange: event => {
          const {checked} = event.target
          if (checked) {
            justChecked = `${id}:done`
            celebrate(middle(event.target), true)
          }
          change(() => Object.assign(byId(store.bucketList, id) ?? {}, {done: checked, doneOn: checked ? todayISO() : null}))
        }}),
      h('div', {class: 'bucket-text'}, h('span', {}, text), note && h('span', {class: 'why'}, note),
        done && doneOn && h('span', {class: 'bucket-meta'}, `Done ${longDate(doneOn)}`)),
      h('div', {class: 'act'},
        iconButton('✎', 'Edit item', () => {
          const item = byId(store.bucketList, id)
          openEditor(el => li.replaceChildren(el), {
            cls: 'item-editor',
            fields: [{label: 'Item', value: item?.text, input: true}, {label: 'Note', placeholder: 'Optional note', value: item?.note, rows: 2}],
            hint: 'Note is optional',
            onCancel: renderBucket,
            onSave: (newText, newNote) => {
              if (!newText.trim()) return false
              Object.assign(byId(store.bucketList, id) ?? {}, {text: newText.trim(), note: newNote.trim()})
              renderBucket()
              queueSave()
            },
          })
        }),
        iconButton('✕', 'Delete item', () => change(() => removeById(store.bucketList, id)))))
    return li
  })))
}

function keepSomeday(text, note) {
  const item = {id: uniqueListId('bucket', store.bucketList), text, note, done: false, doneOn: null, createdAt: now().toISOString()}
  return optimistic(() => store.bucketList.push(item), () => removeById(store.bucketList, item.id))
}

async function addBucketItem() {
  const [textInput, noteInput] = [$('bucket-text'), $('bucket-note')]
  const text = textInput.value.trim()
  const note = noteInput.value.trim()
  if (!text) return
  textInput.value = noteInput.value = ''
  textInput.focus()
  if (!(await keepSomeday(text, note)) && !textInput.value) [textInput.value, noteInput.value] = [text, note]
}

/* ---------- vision board ---------- */

const readAsDataURL = file => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = reject
  reader.readAsDataURL(file)
})

// Shrink a photo on this device so it fits inside store.json as a JPEG data URL.
async function compressVisionFile(file) {
  if (!file.type.startsWith('image/')) throw new Error('Choose a photo file.')
  const image = new Image()
  try {
    image.src = await readAsDataURL(file) // the page's security policy does not allow blob: images
    await image.decode()
  } catch {
    throw new Error('Could not read that photo. Try a JPEG or PNG.')
  }
  const scale = Math.min(1, 900 / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  let quality = 0.78
  let url = canvas.toDataURL('image/jpeg', quality)
  while (url.length > 120_000 && quality > 0.52) {
    quality -= 0.08
    url = canvas.toDataURL('image/jpeg', quality)
  }
  if (!isVisionImageUrl(url)) throw new Error('That photo is still too large after resizing. Try a smaller image.')
  return url
}

// The add form and the lightbox editor. onSubmit gets the finished fields.
function visionForm({cls, tile, submitLabel, hint, onSubmit, onCancel}) {
  const field = (label, value, placeholder = label) => {
    const el = h('input', {type: 'text', placeholder, 'aria-label': label, autocomplete: 'off'})
    el.value = value ?? ''
    return el
  }
  const title = field('Title', tile?.title)
  const caption = field('Short caption', tile?.caption)
  const tag = field('Optional tag', tile?.tag, 'Optional tag, like Fitness')
  const file = h('input', {type: 'file', accept: 'image/*', class: 'vision-file', 'aria-label': 'Photo'})
  const url = h('input', {type: 'url', placeholder: 'https://…', 'aria-label': 'Image URL', autocomplete: 'off'})
  const isLink = /^https:/i.test(tile?.imageUrl ?? '')
  if (isLink) url.value = tile.imageUrl
  const error = h('p', {class: 'vision-error', role: 'alert', style: 'margin:0'})
  const submit = h('button', {type: 'submit', class: 'btn'}, submitLabel)

  let kind = tile?.kind === 'quote' ? 'quote' : isLink ? 'url' : 'upload'
  const kinds = [['upload', tile ? 'Replace photo' : 'Upload photo'], ['url', 'Image URL'], ['quote', 'Quote / principle']]
  const pills = kinds.map(([value, label]) => button('vision-kind', label, () => pick(value)))
  function pick(value) {
    kind = value
    pills.forEach((pill, i) => pill.setAttribute('aria-pressed', String(kinds[i][0] === kind)))
    file.hidden = kind !== 'upload'
    url.hidden = kind !== 'url'
    error.textContent = ''
  }
  pick(kind)

  async function imageUrl() {
    if (kind === 'quote') return ''
    if (kind === 'url') {
      const value = url.value.trim()
      if (!/^https:\/\//i.test(value) || !isVisionImageUrl(value)) throw new Error('Paste an https:// image URL.')
      return value
    }
    if (file.files[0]) return compressVisionFile(file.files[0])
    if (tile?.imageUrl) return tile.imageUrl
    throw new Error('Choose a photo to upload.')
  }

  const form = h('form', {class: cls, novalidate: true, onsubmit: async event => {
    event.preventDefault()
    if (submit.disabled) return
    error.textContent = ''
    if (!title.value.trim()) {
      error.textContent = 'Add a title.'
      return title.focus()
    }
    submit.disabled = true
    try {
      const image = await imageUrl()
      await onSubmit({
        title: title.value.trim(), caption: caption.value.trim(), tag: tag.value.trim(), imageUrl: image, kind: image ? 'image' : 'quote',
      }, message => { error.textContent = message })
    } catch (err) {
      error.textContent = err.message
    }
    submit.disabled = false
  }},
    h('div', {class: 'vision-kinds', role: 'group', 'aria-label': 'Tile type'}, pills),
    title, caption, tag, file, url, error,
    h('div', {class: 'row'}, h('span', {class: 'hint'}, hint), button('btn ghost', 'Cancel', onCancel), submit))
  form.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    onCancel()
  })
  return {form, focus: () => title.focus()}
}

function closeVisionAdd() {
  $('vision-add').replaceChildren()
  $('vision-open').hidden = false
}

function openVisionAdd() {
  $('vision-open').hidden = true
  const {form, focus} = visionForm({
    cls: 'vision-add', submitLabel: 'Add tile', hint: 'Photos are resized on this device before they save.',
    onCancel: closeVisionAdd,
    onSubmit: async (fields, fail) => {
      const tile = {id: uniqueListId('vision', store.visionBoard), ...fields, createdAt: now().toISOString()}
      const saved = await optimistic(() => store.visionBoard.push(tile), () => removeById(store.visionBoard, tile.id))
      if (saved) closeVisionAdd()
      else fail($('status').textContent || OFFLINE)
    },
  })
  $('vision-add').replaceChildren(form)
  focus()
}

// Vision edits save at once and roll back on screen if the save fails.
async function changeVision(edit) {
  const before = clone(store.visionBoard)
  return optimistic(edit, () => { store.visionBoard = before })
}

const moveTile = (id, step) => changeVision(() => {
  const tiles = store.visionBoard
  const from = tiles.findIndex(t => t.id === id)
  const to = from + step
  if (from < 0 || to < 0 || to >= tiles.length) return
  tiles.splice(to, 0, ...tiles.splice(from, 1))
})

const visionMedia = (tile, cls) => (tile.kind === 'image'
  ? h('img', {class: cls, src: tile.imageUrl, alt: tile.title, loading: 'lazy', referrerpolicy: 'no-referrer'})
  : h('div', {class: 'vision-quote'}, h('div', {class: 'mark', 'aria-hidden': 'true'}, '“'), h('div', {class: 'qt'}, tile.caption || tile.title)))

function visionTile(tile, i, count) {
  const {id, title, caption, tag, kind} = tile
  const act = fn => event => {
    event.stopPropagation()
    fn()
  }
  return h('div', {class: 'vision-tile press', role: 'button', 'data-in': true, 'data-flip': `tile:${id}`, style: `--lean:${lean(id)}deg`, tabIndex: 0, 'aria-label': `Open ${title}`, 'data-k': `tile:${id}`, 'data-id': id,
    onclick: () => openLightbox(id),
    onkeydown: event => {
      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return
      event.preventDefault()
      openLightbox(id)
    }},
    visionMedia(tile, 'vision-photo'),
    h('div', {class: 'vision-copy'},
      tag && h('span', {class: 'vision-tag'}, tag),
      h('div', {class: 'vision-title'}, title),
      caption && kind === 'image' && h('div', {class: 'vision-caption'}, caption)),
    h('div', {class: 'vision-tile-actions'},
      iconButton('‹', `Move ${title} left`, act(() => moveTile(id, -1)), {disabled: i === 0, 'data-k': `${id}:left`}),
      iconButton('›', `Move ${title} right`, act(() => moveTile(id, 1)), {disabled: i === count - 1, 'data-k': `${id}:right`})))
}

function renderVision() {
  const tiles = store.visionBoard
  setCount('vision', tiles.length)
  paint($('vision-body'), tiles.length
    ? h('div', {class: 'vision-grid'}, tiles.map((t, i) => visionTile(t, i, tiles.length)))
    : h('div', {class: 'vision-empty blank'}, 'No tiles yet. Add a photo, an image URL, or a quote.'))
}

let lightboxId = null

function openLightbox(id) {
  lightboxId = id
  $('lightbox').hidden = false
  renderLightbox()
  $('lightbox-dialog').focus()
}

function closeLightbox() {
  if (!lightboxId) return
  const id = lightboxId
  lightboxId = null
  $('lightbox').hidden = true
  $('lightbox-dialog').replaceChildren()
  document.querySelector(`.vision-tile[data-id="${CSS.escape(id)}"]`)?.focus({preventScroll: true})
}

function renderLightbox() {
  if (!lightboxId) return
  const id = lightboxId
  const tiles = store.visionBoard
  const i = tiles.findIndex(t => t.id === id)
  if (i < 0) return closeLightbox()
  const tile = tiles[i]
  const dialog = $('lightbox-dialog')
  const edit = () => {
    const {form, focus} = visionForm({
      cls: 'vision-add vision-edit', tile, submitLabel: 'Save', hint: 'Save writes the tile immediately.',
      onCancel: () => {
        form.remove()
        renderLightbox()
      },
      onSubmit: async (fields, fail) => {
        const saved = await changeVision(() => Object.assign(byId(store.visionBoard, id) ?? {}, fields))
        if (!saved) return fail($('status').textContent || OFFLINE)
        form.remove()
        renderLightbox()
      },
    })
    dialog.replaceChildren(form)
    focus()
  }
  paint(dialog,
    visionMedia(tile, ''),
    tile.tag && h('span', {class: 'vision-tag'}, tile.tag),
    h('h3', {}, tile.title),
    tile.caption && tile.kind === 'image' && h('div', {class: 'vision-caption'}, tile.caption),
    h('div', {class: 'vision-dialog-bar'},
      h('span', {class: 'hint sub'}, `${i + 1} of ${tiles.length}`),
      button('btn ghost', 'Move left', () => moveTile(id, -1), {disabled: i === 0, 'data-k': 'lb-left'}),
      button('btn ghost', 'Move right', () => moveTile(id, 1), {disabled: i === tiles.length - 1, 'data-k': 'lb-right'}),
      button('btn ghost', 'Edit', edit),
      button('btn ghost', 'Delete', () => {
        closeLightbox()
        changeVision(() => removeById(store.visionBoard, id))
      }),
      button('btn', 'Close', closeLightbox)))
}

/* ---------- rendering ---------- */

// Each entry: the element that holds any open editor, and the function that redraws it.
const SECTIONS = [
  ['week-card', renderWeek], ['plan-card', renderPlan],
  ['sentence', renderHeader], ['ideas-body', renderIdeas], ['q1', renderMatrix], ['today-habits', renderTodayHabits], ['habits-body', renderHabits],
  ['priorities-body', renderPriorities], ['roles-body', renderRoles], ['quarterly-body', renderQuarterly],
  ['areas', renderGoals], ['mission-body', renderMission], ['wins-body', renderWins], ['vision-body', renderVision],
  ['bucket-body', renderBucket],
]
const editorOpen = () => !!document.querySelector(`#app :is(${OPEN_EDITOR}, .vision-add)`) || !!lightboxId || !!taskId || habits.asking() || demo.active() || planner.active()
let renderedDay = ''
const dayNow = () => Object.values(clock()).join() // the date, and the evening the morning check asks about

// Redraw everything except a section someone is typing in.
function renderSafe() {
  renderedDay = dayNow()
  keepPlaces(document, () => {
    for (const [id, render] of SECTIONS) if (!$(id).querySelector(OPEN_EDITOR)) render()
  })
  if (taskId) drawTask()
  habits.refresh()
  planner.refresh()
  if (lightboxId && !$('lightbox-dialog').querySelector('.vision-edit')) renderLightbox()
  requestAnimationFrame(placeSun)
}

const EDITORS = {
  habits: () => ({
    render: renderHabits, fields: [{label: 'Habits', value: store.habits.map(x => x.name).join('\n')}], hint: 'One habit per line. To rename one and keep its history, tap its schedule instead.',
    save: text => { store.habits = renameList(store.habits, text, {role: '', area: '', priority: ''}) },
  }),
  priorities: () => ({
    render: renderPriorities, fields: [{label: 'Priorities', value: store.priorities.join('\n')}], hint: 'Most important first, one per line',
    save: text => { store.priorities = uniqueLines(text) },
  }),
  roles: () => ({
    render: renderRoles, fields: [{label: 'Roles', value: store.roles.map(r => r.name).join('\n')}],
    hint: 'One role per line. Goals and to-dos are kept by name.',
    save: text => { store.roles = renameList(store.roles, text, {items: []}) },
  }),
  mission: () => ({
    render: renderMission, fields: [{label: 'Mission', value: store.mission, rows: 8}],
    save: text => { store.mission = text.trim() },
  }),
}

function editSection(key) {
  const {render, fields, hint, save} = EDITORS[key]()
  openEditor(el => $(`${key}-body`).replaceChildren(el), {
    fields, hint, onCancel: render,
    onSave: text => {
      save(text)
      $(`${key}-body`).replaceChildren()
      renderSafe()
      queueSave()
    },
  })
}

/* ---------- the demo ---------- */

const demo = createDemo({
  openGroup(q) {
    if (group !== q) openGroup(q)
  },
  closeAll() {
    closeTask()
    habits.closeNight()
    closeRoom(true)
  },
  writeSomething: () => $('t-title').focus(),
  cover: coverHome,
})

/* ---- planning sessions ---- */

// The chosen few. Folded, it says how far along you are and what is next; open, it is the whole list.
// Each row is the same task that sits in the matrix.
const foldedWeeks = new Map() // by week, once someone has opened or closed it

function renderWeek() {
  const weeks = plannedWeeks(store, today())
  $('week-card').hidden = !weeks.length
  paint($('week-card'), weeks.map(({week, current, label, items}) => {
    const open = foldedWeeks.get(week) ?? (current && !phone.matches && innerHeight > 930)
    const next = items.find(item => item.task && !item.task.done)
    const name = current ? 'This week' : `Week of ${label}`
    return h('div', {class: `week-list${open ? ' open' : ''}`, 'data-week': week},
      h('div', {class: 'week-top'},
        h('h2', {tabindex: '-1'}, button('open-week', [h('span', {class: 'week-name'}, name),
          h('span', {class: 'beads', 'aria-hidden': 'true'}, items.map(item => h('i', {class: item.task?.done ? 'on' : ''}))),
          h('span', {class: 'next-up'}, next ? next.action : 'All done')], event => {
          foldedWeeks.set(week, !open)
          renderWeek()
          if (!open) arrive(document.querySelectorAll(`[data-week="${week}"] .commit`), {from: 'translateX(-40px) scale(.9)', step: 60})
        }, {'aria-expanded': String(open), 'aria-label': `${name}, ${label}: ${items.filter(i => i.task?.done).length} of ${items.length} done`, 'data-k': `week:${week}`})),
        button('btn quiet', 'Edit', event => planner.editWeek(week, event.currentTarget), {'aria-label': `Edit the plan for ${label}`, 'data-k': `week:${week}:edit`})),
      h('div', {class: 'unfold', inert: !open}, h('ol', {}, items.map(item => commitRow(item, `week:${week}:${item.taskId}`)))))
  }))
}

function commitRow({task, taskId, action, roleNow, ...item}, key) {
  const about = [roleNow, whenLabel(item), task && !sameText(task.title, action) && `Task: ${task.title}`, !task && 'No longer on your board']
  return h('li', {class: `commit${task?.done ? ' done' : ''}`},
    h('input', {type: 'checkbox', checked: !!task?.done, disabled: !task, 'aria-label': `Done: ${action}`, 'data-k': key,
      onchange: event => {
        if (event.target.checked) justChecked = key
        finish(taskId, event.target.checked, middle(event.target))
      }}),
    h('div', {class: 'tt'}, h('span', {}, action), h('span', {class: 'why'}, about.filter(Boolean).join(', '))))
}

// Everything a weekly plan changes goes in one save. If it fails, all of it comes back off the board.
async function saveWeek(draft) {
  const before = clone(store)
  let after
  let undone = false
  const ok = await optimistic(() => {
    applyWeek(store, draft)
    after = clone(store)
  }, () => {
    undone = true
    store = normalize(mergeStores(after, before, store).store)
  })
  if (ok && weekRecord(store, draft.week)?.savedAt === draft.stamp) return 'saved'
  return undone ? 'failed' : 'conflict' // on a conflict the newer saved copy is already on screen
}

function showWeek(week) {
  foldedWeeks.set(week, true)
  renderWeek()
  const list = document.querySelector(`#week-card [data-week="${week}"]`)
  list?.scrollIntoView({block: 'center'})
  list?.querySelector('h2').focus({preventScroll: true})
  arrive(list?.querySelectorAll('.commit') ?? [], {from: 'translateX(-60px) scale(.8)', step: 90})
  pile.cheer(1)
  sky.kick()
}

function renderPlan() {
  const plan = currentPlan(store.plans, todayISO())
  const wins = plan?.wins ?? []
  $('plan-card').hidden = !wins.length
  if (!wins.length) return
  paint($('plan-card'), h('div', {class: 'long-plan'},
    h('h2', {}, plan.label),
    h('ul', {class: 'plan-wins'}, wins.map(win => h('li', {}, win))),
    button('btn quiet', 'Read the plan', event => planner.openPlan(byId(store.plans, plan.id), event.currentTarget), {'data-k': 'plan:read'})))
}

const SPAN_DAYS = {month: 30, quarter: 91, year: 365}

// What the board already knows about the past span, to jog an honest memory.
function reviewFacts(span) {
  const since = isoDay(addDays(today(), -SPAN_DAYS[span]))
  const finished = [...new Map([...store.tasks.filter(t => t.done), ...store.completedTasks].filter(t => t.doneOn >= since).map(t => [t.title, t])).values()]
  const reached = store.achieved.filter(a => a.doneOn >= since)
  const checks = Object.entries(store.habitlog).filter(([date]) => date >= since)
    .reduce((sum, [, entry]) => sum + store.habits.filter(habit => entry.done?.[habit.id]).length, 0)
  const some = list => list.slice(0, 5).join(', ') + (list.length > 5 ? `, and ${list.length - 5} more` : '')
  return [
    finished.length && `You finished ${plural(finished.length, 'task')}: ${some(finished.map(t => t.title))}.`,
    reached.length && `You reached ${plural(reached.length, 'goal')}: ${some(reached.map(a => a.text))}.`,
    checks && `You kept a habit ${plural(checks, 'time')}.`,
  ].filter(Boolean)
}

// Save the plan and put the chosen items where that span lives: tasks, quarterly goals or yearly goals.
function savePlan(plan, chosen) {
  const undo = [() => removeById(store.plans, plan.id)]
  return optimistic(() => {
    store.plans.push(plan)
    for (const {kind, id, name, text, due} of chosen) {
      if (plan.horizon === 'month') {
        if (store.tasks.some(t => !t.done && sameText(t.title, text))) continue
        const task = {
          id: uniqueSlug(text, store.tasks), title: text, due, done: false, doneOn: null, doneQuadrant: null, important: true,
          area: kind === 'area' ? id : 'other', project: '', role: kind === 'role' ? id : '', reason: `Planned for ${plan.label}`, createdAt: plan.createdAt,
        }
        store.tasks.push(task)
        undo.push(() => removeById(store.tasks, task.id))
      } else if (plan.horizon === 'quarter') {
        let section = store.quarterlyGoals.find(s => sameText(s.name, name))
        if (!section) {
          section = {id: uniqueListId('quarter', store.quarterlyGoals), name, goals: []}
          store.quarterlyGoals.push(section)
          const made = section.id
          undo.push(() => removeById(store.quarterlyGoals, made))
        }
        if (section.goals.some(g => sameText(g.text, text))) continue
        const goal = {id: uniqueListId('qgoal', store.quarterlyGoals.flatMap(s => s.goals)), text, role: kind === 'role' ? id : ''}
        section.goals.push(goal)
        const into = section.id
        undo.push(() => takeQuarterGoal(into, goal.id))
      } else {
        const area = kind === 'area' ? id : 'individual'
        if (goalsOf(store, area).y1.some(g => sameText(g.text, text))) continue
        editArea(area, goals => goals.y1.push({text}))
        undo.push(() => editArea(area, goals => { goals.y1 = goals.y1.filter(g => g.text !== text) }))
      }
    }
  }, () => undo.reverse().forEach(back => back()))
}

const habits = createHabits({h, button, icon, paint, change, move, getStore: () => store, clock})

// A week's own words, kept beside its numbers.
function saveReview(week, words) {
  habits.quietly(() => { store.weeklyReviews = {...store.weeklyReviews, [week]: {...store.weeklyReviews?.[week], ...words}} })
}

const planner = createPlanner({
  h, today, dayClock: clock, getStore: () => store, areas: AREAS, goalsOf, reviewFacts, savePlan, saveWeek, showWeek, cover: coverHome, drawRecap: habits.drawRecap, saveReview,
})

/* ---------- start-up ---------- */

async function poll() {
  if (!store || $('app').hidden || document.hidden) return
  greet()
  if (renderedDay !== dayNow()) renderSafe() // the device slept past midnight, or the evening is over
  if (dirty && !saving) return runSave()
  if (dirty || saving || editorOpen()) return
  const before = revision
  try {
    const res = await fetch('/api/store')
    if (res.status === 401) return showGate()
    if (!res.ok) return
    const body = await res.json()
    if (body.sha === sha || revision !== before || dirty || saving || editorOpen()) return
    adopt(body.store, body.sha)
    renderSafe()
  } catch {
    // offline; the next poll tries again
  }
}

function startMidnightClock() {
  setTimeout(() => {
    renderSafe()
    startMidnightClock()
  }, msUntilNextDenverDay())
}

let started = false
function start() {
  show('app')
  renderSafe()
  if (started) return planner.restore()
  started = true
  startMidnightClock()
  if (phone.matches) openGroup(openCounts(store.tasks, today()).buckets[1] ? 1 : 2)
  $('stones').append(...Object.values(stones))
  pile.fill(Object.values(stones))
  headline.wave()
  arrive(document.querySelectorAll('#home > :not(#ground), .q'), {from: 'translateY(60px) scale(.86)', step: 60})
  move($('plan-btn'), [{translate: '-50% 120%', rotate: '-90deg'}, {translate: '-50% 0', rotate: '0deg'}], {duration: 1100, delay: 200})
  demo.firstRun()
  if (!demo.active()) planner.restore()
  setInterval(poll, config.pollMs)
  document.addEventListener('visibilitychange', poll)
  window.addEventListener('focus', poll)
  window.addEventListener('online', poll)
}

async function load() {
  if (store && dirty) { // the session ended with edits waiting; keep them and finish the save
    start()
    return queueSave(true)
  }
  show('boot')
  $('boot-msg').textContent = 'Loading…'
  let body = {}
  try {
    const res = await fetch('/api/store')
    if (res.status === 401) return showGate()
    body = await res.json()
    if (!res.ok) throw new Error()
    adopt(body.store, body.sha)
  } catch {
    $('boot-msg').textContent = body.error || 'Could not load.'
    return
  }
  start()
}

function onSubmit(id, handler) {
  $(id).addEventListener('submit', event => {
    event.preventDefault()
    handler()
  })
}

function wire() {
  onSubmit('login', async () => {
    $('gate-err').textContent = ''
    try {
      const res = await fetch('/api/login', {method: 'POST', headers: HEADERS, body: JSON.stringify({password: $('pw').value})})
      if (!res.ok) {
        $('gate-err').textContent = (await res.json().catch(() => ({}))).error || 'Could not sign in.'
        return
      }
    } catch {
      $('gate-err').textContent = 'Could not reach the server.'
      return
    }
    $('pw').value = ''
    load()
  })
  onSubmit('add', addSomething)
  onSubmit('idea-add', addIdea)
  editorKeys($('idea-text'), addIdea)
  onSubmit('quarter-add', addQuarterSection)
  onSubmit('bucket-add', addBucketItem)
  $('vision-open').addEventListener('click', openVisionAdd)

  document.addEventListener('click', event => {
    const edit = event.target.closest('[data-edit]')
    if (edit) editSection(edit.dataset.edit)
  })
  pressable()
  drawAdd()
  $('plan-btn').addEventListener('click', event => planner.open(event.currentTarget))
  $('pick').append(glyph('dice'))
  $('pick').addEventListener('click', () => pickOne())
  $('logo').addEventListener('click', event => {
    headline.wave()
    pile.cheer(1)
    sky.kick()
    move(event.currentTarget, [{rotate: '0deg'}, {rotate: '360deg'}], {duration: 900})
  })
  for (const el of document.querySelectorAll('.q')) {
    el.addEventListener('click', event => { // a folded group opens wherever it is touched
      const q = Number(el.dataset.q)
      if (event.target.closest('.qhead') || (!showsRows(q) && !carried)) openGroup(q)
    })
  }
  $('sheet').addEventListener('click', event => {
    if (event.target === $('sheet')) closeTask()
  })
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || lightboxId || planner.active() || demo.active()) return
    if (taskId) closeTask()
    else if (room && !document.querySelector(`#app :is(${OPEN_EDITOR}, .vision-add)`)) closeRoom()
  })
  phone.addEventListener('change', () => {
    group = 0
    shapeGroups()
  })
  addEventListener('resize', placeSun)
  addEventListener('scroll', placeSun, {passive: true})

  $('lightbox').addEventListener('click', event => {
    if (event.target === $('lightbox')) closeLightbox()
  })
  document.addEventListener('keydown', event => {
    if (!lightboxId) return
    if (event.key === 'Escape') return closeLightbox()
    if (event.key !== 'Tab') return
    const stops = [...$('lightbox-dialog').querySelectorAll('button:not(:disabled), input:not([hidden])')]
    const edge = event.shiftKey ? stops[0] : stops.at(-1)
    if (document.activeElement !== edge && $('lightbox-dialog').contains(document.activeElement)) return
    event.preventDefault()
    ;(event.shiftKey ? stops.at(-1) : stops[0])?.focus()
  })

  createSettings({
    openTour: from => demo.open(from),
    async signOut() {
      if (dirty) await queueSave(true)
      await fetch('/api/logout', {method: 'POST', headers: HEADERS}).catch(() => {})
      planner.forget()
      location.href = '/'
    },
  })
  window.addEventListener('beforeunload', event => {
    if (dirty || saving) event.preventDefault()
  })
}

async function boot() {
  wire()
  try {
    config = await (await fetch('/api/config')).json()
  } catch {
    $('boot-msg').textContent = 'Could not reach the server.'
    return
  }
  if (!config.ready) {
    $('setup-needs').replaceChildren(...config.needs.map(need => h('li', {}, need)))
    return show('setup')
  }
  load()
}

boot()
