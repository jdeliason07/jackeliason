// The planning page: what this browser has saved, and the way into a session.
// Plans live in this browser's storage and nowhere else. Nothing here sends anything.
import {createPlanner} from './plan.js'
import {isoDay, jsonEq, today} from './basics.js'
import {applyWeek, weekEnd, weekLabel, weekRecord, whenLabel} from './week.js'

const KEY = 'plan:saved'
const EARLIER_KEY = 'daily-matrix-board' // this page's first version, which had a board around it
const ABOUT = 'Plans from jackeliason.com'
const AREAS = ['Physical', 'Spiritual', 'Financial', 'Relational', 'Individual'].map(name => ({key: name.toLowerCase(), name}))
const $ = id => document.getElementById(id)

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value)
    else if (key === 'class') el.className = value
    else if (key in el && typeof value !== 'string') el[key] = value
    else el.setAttribute(key, value === true ? '' : value)
  }
  el.append(...children.flat(Infinity).filter(child => child != null && child !== false))
  return el
}

/* ---------- what is saved ---------- */

const text = v => (typeof v === 'string' ? v : '')
const list = v => (Array.isArray(v) ? v : [])
const texts = v => list(v).filter(item => typeof item === 'string' && item)
const isDay = v => /^\d{4}-\d\d-\d\d$/.test(v)
const entries = v => Object.entries(v && typeof v === 'object' ? v : {}).filter(([day, value]) => isDay(day) && value)

// Only the parts this page knows, in the shapes it expects, whatever the file or the storage held.
function tidy(raw) {
  const roles = list(raw?.roles).filter(r => text(r?.id) && text(r?.name)).map(({id, name}) => ({id, name}))
  const weeks = entries(raw?.weeklyPlans).map(([week, {savedAt, items}]) => [week, {
    savedAt: text(savedAt),
    items: list(items).filter(item => text(item?.role) && text(item?.action)).map(({roleId, role, action, day, time, ambition, horizon}) => ({
      roleId: text(roleId), role, action, ...(isDay(day) && {day}), ...(isDay(day) && /^(morning|afternoon|evening|\d\d:\d\d)$/.test(time) && {time}),
      ...(text(ambition) && {ambition, horizon: text(horizon) || 'month'}),
    })),
  }]).filter(([, {items}]) => items.length)
  const plans = list(raw?.plans).filter(p => text(p?.id) && ['month', 'quarter', 'year'].includes(p.horizon) && isDay(p.start) && isDay(p.end)).map(p => ({
    id: p.id, horizon: p.horizon, start: p.start, end: p.end, label: text(p.label), wins: texts(p.wins), identity: texts(p.identity), lights: texts(p.lights),
    grateful: texts(p.grateful), people: texts(p.people), opportunities: texts(p.opportunities), review: text(p.review), createdAt: text(p.createdAt),
    actions: list(p.actions).filter(a => text(a?.name) && text(a?.text)).map(a => ({kind: text(a.kind), id: text(a.id), name: a.name, text: a.text})),
  }))
  return {
    roles, plans, weeklyPlans: Object.fromEntries(weeks),
    weeklyReviews: Object.fromEntries(entries(raw?.weeklyReviews).map(([week, {win, fix}]) => [week, {win: text(win), fix: text(fix)}])),
  }
}

function load() {
  try {
    const saved = localStorage.getItem(KEY)
    return tidy(saved ? JSON.parse(saved) : JSON.parse(localStorage.getItem(EARLIER_KEY))?.store)
  } catch {
    return tidy(null)
  }
}

/** Reads, changes, and writes in one go, so two tabs never undo each other. False if the browser refuses. */
function change(edit) {
  const store = load()
  edit(store)
  try {
    localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    return false
  }
  draw()
  return true
}

/* ---------- the planner ---------- */

const planner = createPlanner({
  h, today, areas: AREAS, getStore: load,
  savePlan: plan => change(store => store.plans.push(plan)),
  saveReview: (week, words) => change(store => { store.weeklyReviews[week] = words }),
  saveWeek(draft) {
    const now = weekRecord(load(), draft.week)
    if (now && !jsonEq(now, draft.base) && now.savedAt !== draft.stamp) return 'conflict'
    return change(store => applyWeek(store, draft)) ? 'saved' : 'failed'
  },
  showWeek: week => show(`week-${week}`),
  showPlan: show,
})

function show(id) {
  const card = $(id)
  if (!card) return
  card.closest('details')?.setAttribute('open', '')
  card.scrollIntoView({block: 'center'})
  card.querySelector('h3').focus({preventScroll: true})
}

/* ---------- the list ---------- */

const button = (label, onclick, props = {}) => h('button', {type: 'button', class: 'p-small', onclick, ...props}, label)

function copier(label, words) {
  return button('Copy', async event => {
    const el = event.currentTarget
    try {
      await navigator.clipboard.writeText(words)
      el.textContent = 'Copied'
    } catch {
      el.textContent = 'Couldn’t copy'
    }
    setTimeout(() => { el.textContent = 'Copy' }, 2000)
  }, {'aria-label': `Copy ${label}`})
}

function remover(label, edit) {
  return button('Delete', () => {
    if (!confirm(`Delete your plan for ${label}?`)) return
    change(edit)
    $('start').focus()
  }, {'aria-label': `Delete ${label}`})
}

function weekCard([week, {items}]) {
  const label = weekLabel(week)
  const words = [`Week of ${label}`, ...items.map(item => `${item.role}: ${item.action}${whenLabel(item) ? ` (${whenLabel(item)})` : ''}`)].join('\n')
  return h('article', {class: 'p-card', id: `week-${week}`},
    h('h3', {tabindex: '-1'}, `Week of ${label}`),
    h('ol', {class: 'p-actions'}, items.map(item => h('li', {}, h('b', {}, item.action), h('span', {}, [item.role, whenLabel(item)].filter(Boolean).join(', '))))),
    h('div', {class: 'p-row'},
      button('Edit', event => planner.editWeek(week, event.currentTarget), {'aria-label': `Edit the week of ${label}`}),
      copier(`the week of ${label}`, words),
      remover(`the week of ${label}`, store => { delete store.weeklyPlans[week] })))
}

function planCard(plan) {
  const group = (title, lines) => (lines.length ? ['', title, ...lines.map(line => `- ${line}`)] : [])
  const words = [plan.label, ...group('Wins', plan.wins), ...group('Biggest opportunities', plan.opportunities), ...group('What I will do', plan.actions.map(a => `${a.name}: ${a.text}`))].join('\n')
  const first = [plan.wins, plan.opportunities, plan.actions.map(a => a.text)].find(lines => lines.length) ?? []
  return h('article', {class: 'p-card', id: plan.id},
    h('h3', {tabindex: '-1'}, plan.label),
    first.length > 0 && h('ul', {class: 'p-actions'}, first.slice(0, 3).map(line => h('li', {}, h('b', {}, line)))),
    h('div', {class: 'p-row'},
      button('Read it', event => planner.readPlan(plan, event.currentTarget), {'aria-label': `Read the plan for ${plan.label}`}),
      copier(`the plan for ${plan.label}`, words),
      remover(plan.label, store => { store.plans = store.plans.filter(p => p.id !== plan.id) })))
}

function draw() {
  const {weeklyPlans, plans} = load()
  const now = isoDay(today())
  // Soonest to end comes first, so this week leads and the year closes the list.
  const all = [
    ...Object.entries(weeklyPlans).map(entry => ({end: weekEnd(entry[0]), card: () => weekCard(entry)})),
    ...plans.map(plan => ({end: plan.end, card: () => planCard(plan)})),
  ].sort((a, b) => a.end.localeCompare(b.end))
  const live = all.filter(({end}) => end >= now)
  const past = all.filter(({end}) => end < now).reverse()
  const open = $('plans').querySelector('details')?.open
  $('plans').replaceChildren(...[
    live.length > 0 && h('div', {class: 'p-cards'}, live.map(({card}) => card())),
    past.length > 0 && h('details', {open}, h('summary', {}, `Earlier plans (${past.length})`), h('div', {class: 'p-cards'}, past.map(({card}) => card()))),
  ].filter(Boolean))
  $('saved').hidden = !all.length
  $('copy-save').hidden = $('erase').hidden = !all.length
}

/* ---------- copies ---------- */

$('copy-save').addEventListener('click', () => {
  const link = h('a', {
    href: URL.createObjectURL(new Blob([JSON.stringify({about: ABOUT, version: 1, store: load()}, null, 2)], {type: 'application/json'})),
    download: `plans-${isoDay(today())}.json`,
  })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
})

$('copy-open').addEventListener('change', async event => {
  const [file] = event.target.files
  event.target.value = ''
  if (!file) return
  const say = words => { $('note').textContent = words }
  let store
  try {
    const copy = JSON.parse(await file.text())
    if (copy.about !== ABOUT) throw new Error()
    store = tidy(copy.store)
  } catch {
    return say('That isn’t a copy saved from this page, so nothing was changed.')
  }
  if (!$('saved').hidden && !confirm('Replace the plans in this browser with the copy? What’s here now is erased.')) return
  say(change(now => Object.assign(now, store)) ? 'Your plans are back.' : 'This browser wouldn’t save them. Make some room or leave private browsing, then try again.')
})

$('erase').addEventListener('click', () => {
  if (!confirm('Erase every plan from this browser? Without a saved copy, they can’t be brought back.')) return
  for (const key of [KEY, EARLIER_KEY]) localStorage.removeItem(key)
  for (const key of Object.keys(sessionStorage)) if (key.startsWith('plan:')) sessionStorage.removeItem(key)
  draw()
  $('note').textContent = 'Everything is erased.'
  $('start').focus()
})

addEventListener('storage', event => { if (event.key === KEY) draw() })
$('start').addEventListener('click', event => planner.open(event.currentTarget))
draw()
planner.restore()
