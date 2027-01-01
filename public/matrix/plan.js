// Planning: the opening words, then a choice of span. A week goes to weekly.js. A month, quarter or
// year is primed and planned here. Nothing is saved until the last screen; answers wait in this tab.
import {HORIZONS, LENGTHS, WORDS, planPeriod, primingLines, primingScript, scriptMinutes} from './plan-logic.js'
import {sentences} from './session.js'
import {createScene} from './scene.js'
import {createSound} from './sound.js'
import {planningWeek, weekLabel} from './week.js'
import {createWeekly} from './weekly.js'

const DRAFT = 'daily-matrix-plan-draft'
const MUSIC = 0.8
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const clean = list => (list ?? []).map(s => s.trim()).filter(Boolean)
const day = iso => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const longDay = iso => day(iso).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'})

/* ---------- the session ---------- */

export function createPlanner({h, today, dayClock, getStore, areas, goalsOf, reviewFacts, savePlan, saveWeek, showWeek, drawRecap, saveReview, cover = () => {}}) {
  const app = document.getElementById('app')
  let root = null
  let scene
  let music
  let player = null
  let draft
  let step = 0
  let opener
  let wake

  const button = (cls, text, onclick, props = {}) => h('button', {type: 'button', class: cls, onclick, ...props}, text)
  const period = () => draft.period
  const span = () => period().horizon
  const when = () => `${period().next ? 'next' : 'this'} ${span()}`

  function load() {
    try { return JSON.parse(sessionStorage.getItem(DRAFT)) } catch { return null }
  }
  function keep() {
    try { sessionStorage.setItem(DRAFT, JSON.stringify(draft)) } catch {}
  }
  function forget() {
    try { sessionStorage.removeItem(DRAFT) } catch {}
  }

  function fresh() {
    const previous = [...getStore().plans].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]
    return {
      period: null, length: 'full', voice: true, music: true, identity: previous?.identity ?? [], people: previous?.people ?? [],
      grateful: [], wins: [], lights: [], opportunities: [], actions: {}, skip: [], review: '',
    }
  }

  const weekly = createWeekly({h, button, today, dayClock, getStore, saveWeek, drawRecap, saveReview, host: {
    root: () => root, stage: (...args) => stage(...args), scene: values => scene.set(values), close: () => close(), showWeek,
  }})
  // The meditation music chosen under Sound in weekly planning.
  const bed = () => { try { return JSON.parse(localStorage.getItem('daily-matrix-sound'))?.bed } catch {} }
  function startMusic() {
    music.unlock()
    music.bed('focus')
  }

  function week(view) {
    music.close()
    weekly.setUp()
    view()
  }

  function open(from = null, view = null) {
    if (root) return
    opener = from
    draft = load() ?? fresh()
    root = h('div', {class: 'planner', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Planning session'},
      h('canvas', {class: 'scene', 'aria-hidden': 'true'}),
      h('div', {class: 'stage'}),
      button('round leave', '✕', leave, {'aria-label': 'Leave planning'}))
    document.body.append(root)
    app.inert = true
    cover(true)
    scene = createScene(root.querySelector('.scene'))
    music = createSound({meditation: bed()})
    music.volume(MUSIC)
    document.addEventListener('keydown', onKey)
    if (view) week(view)
    else if (weekly.unfinished()) week(weekly.launch)
    else welcome()
  }

  function close() {
    if (!root) return
    stopPlayer()
    weekly.tearDown()
    music.close()
    scene.stop()
    document.removeEventListener('keydown', onKey)
    root.remove()
    root = null
    app.inert = false
    cover(false)
    opener?.focus({preventScroll: true})
  }

  function leave() {
    if (root.querySelector('.ask')) return
    player?.pause(true)
    const {title, text, leave: go, stay, back, onLeave} = weekly.active() ? weekly.question() ?? {} : draft.period ? {
      title: 'Leave for now?', text: 'What you wrote stays in this tab, so you can pick it back up.', leave: 'Leave', stay: 'Keep going', back: () => player?.pause(false),
    } : {}
    if (!title) return close()
    const ask = h('div', {class: 'ask', role: 'alertdialog', 'aria-label': title}, h('div', {class: 'panel'},
      h('h2', {}, title), h('p', {}, text),
      h('div', {class: 'row'}, button('pill', go, () => {
        onLeave?.()
        close()
      }), button('btn', stay, () => {
        ask.remove()
        back()
      }))))
    root.append(ask)
    ask.querySelector('.btn').focus()
  }

  function onKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      return root.querySelector('.ask') ? [...root.querySelectorAll('.ask .btn')].at(-1).click() : leave()
    }
    if (event.key === 'Tab') {
      const box = root.querySelector('.ask') ?? root
      const stops = [...box.querySelectorAll('button:not(:disabled), input, textarea, select')].filter(el => el.checkVisibility())
      const edge = event.shiftKey ? stops[0] : stops.at(-1)
      if (document.activeElement === edge || !box.contains(document.activeElement)) {
        event.preventDefault()
        ;(event.shiftKey ? stops.at(-1) : stops[0])?.focus()
      }
    }
    if (root.querySelector('.ask')) return
    if (weekly.active()) weekly.key(event)
    else player?.key(event)
  }

  // Swap what is on the stage. Each screen breathes in; the sun moves with it.
  function stage(light, ...nodes) {
    if (light !== null) scene.set({light, breath: 0, glow: 0})
    root.classList.toggle('writing', light === null || light > 0.5) // shade the sunrise behind words you need to read
    const box = root.querySelector('.stage')
    box.className = 'stage'
    box.replaceChildren(...nodes.flat(Infinity).filter(Boolean))
    box.scrollTop = 0
    return box
  }

  /* ---- opening words ---- */
  function welcome() {
    const back = !!draft.period
    stage(0,
      h('div', {class: 'opening'},
        h('p', {class: 'vast l1'}, 'Everything is created twice.'),
        h('p', {class: 'vast l2'}, 'This is the first time.'),
        h('div', {class: 'row l3'},
          back && button('pill', 'Start over', () => {
            forget()
            draft = fresh()
            choose()
          }),
          button('btn white', back ? 'Pick up where I left off' : 'Begin', () => {
            if (draft.music) startMusic()
            if (back) go(draft.step ?? 0)
            else choose()
          }))))
    root.querySelector('.btn').focus({preventScroll: true})
  }

  function choose() {
    const plans = getStore().plans
    const last = [...plans].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]
    stage(0.06, h('div', {class: 'sheet wide'},
      h('h1', {}, 'What are you creating?'),
      h('div', {class: 'spans'}, button('span', [h('b', {}, 'This week'), h('span', {}, weekLabel(planningWeek(today()).week))], () => week(weekly.launch)), HORIZONS.map(key => {
        const p = planPeriod(key, today())
        return button('span', [h('b', {}, p.name), h('span', {}, p.label)], () => {
          draft.period = p
          keep()
          words()
        })
      })),
      last && button('btn-link', `Read my last plan (${last.label})`, () => read(last, choose))))
    root.querySelector('.span').focus({preventScroll: true})
  }

  function words() {
    const {text, from} = WORDS[span()]
    stage(0.1, h('div', {class: 'opening'},
      h('p', {class: 'vast l1'}, text), h('p', {class: 'from l2'}, from),
      h('div', {class: 'row l3'}, button('btn white', 'Continue', () => go(0)))))
    root.querySelector('.btn').focus({preventScroll: true})
  }

  /* ---- writing screens ---- */
  // A list where Enter opens the next line. `values` is edited in place.
  function lines(values, {max = 6, min = 3, placeholder = '', label, lead = ''}) {
    const box = h('div', {class: 'lines'})
    const add = (value = '', focus = false) => {
      const input = h('input', {type: 'text', placeholder: box.children.length ? '' : placeholder, 'aria-label': `${label} ${box.children.length + 1}`, autocomplete: 'off'})
      input.value = value
      input.addEventListener('input', store)
      input.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return
        event.preventDefault()
        const next = input.parentElement.nextElementSibling?.querySelector('input')
        if (next) next.focus()
        else if (box.children.length < max && input.value.trim()) add('', true)
      })
      box.append(h('label', {class: 'line'}, lead && h('span', {}, lead), input))
      if (focus) input.focus()
    }
    const store = () => {
      values.splice(0, values.length, ...[...box.querySelectorAll('input')].map(i => i.value))
      keep()
    }
    for (let i = 0; i < Math.max(min, Math.min(max, clean(values).length)); i++) add(clean(values)[i])
    box.offer = text => {
      const free = [...box.querySelectorAll('input')].find(i => !i.value.trim())
      if (free) free.value = text
      else if (box.children.length < max) add(text)
      store()
    }
    return box
  }

  function offers(list, target, values) {
    const left = list.filter(text => !clean(values).includes(text)).slice(0, 6)
    if (!left.length) return null
    return h('div', {class: 'offers'}, h('p', {class: 'hint'}, 'From your board'),
      h('div', {class: 'tags'}, left.map(text => button('chip', text, event => {
        target.offer(text)
        event.currentTarget.remove()
      }))))
  }

  function ownGoals() {
    const store = getStore()
    if (span() === 'year') return areas.flatMap(a => goalsOf(store, a.key).y1.map(g => g.text))
    const quarter = store.quarterlyGoals.flatMap(s => s.goals.map(g => g.text))
    if (span() === 'quarter') return quarter
    return [...quarter, ...store.tasks.filter(t => !t.done && t.important !== false).map(t => t.title)] // a month
  }

  // A year is planned by life area; shorter spans by role, or by area until there are roles.
  function lenses() {
    const {roles} = getStore()
    return span() === 'year' || !roles.length
      ? areas.map(a => ({kind: 'area', id: a.key, name: a.name}))
      : roles.map(r => ({kind: 'role', id: r.id, name: r.name}))
  }

  const STEPS = [
    () => {
      const list = lines(draft.identity, {max: 8, min: 4, label: 'I am', lead: 'I am', placeholder: 'someone who shows up'})
      return {light: 0.12, title: 'Who am I?', body: 'Choose the words carefully. You are reminding yourself who you really are.', nodes: [list]}
    },
    () => ({
      light: 0.14, title: 'Moments you are grateful for', body: 'Three moments you would live again. You will go back to them in a minute.',
      nodes: [lines(draft.grateful, {max: 3, label: 'Moment', placeholder: 'The morning at the lake'})],
    }),
    () => ({
      light: 0.15, title: 'Who will you pray for?', body: 'The people and things you care about most.',
      nodes: [lines(draft.people, {max: 6, label: 'Person'})],
    }),
    () => {
      const list = lines(draft.wins, {max: 3, label: 'Win', placeholder: 'I crossed the finish line'})
      return {
        light: 0.16, title: `Three wins by ${day(period().end).toLocaleDateString('en-US', {month: 'long', day: 'numeric', ...(span() === 'year' && {year: 'numeric'})})}`,
        body: 'Write each one as if it already happened.', nodes: [list, offers(ownGoals(), list, draft.wins)],
      }
    },
    ready,
    () => ({
      light: 0.9, title: 'What lights me up?', body: 'What are you excited about? Give yourself something to look forward to, big or small.',
      nodes: [lines(draft.lights, {max: 8, label: 'Something exciting', placeholder: 'A trip, a game, a person, a project'})],
    }),
    () => {
      const list = lines(draft.opportunities, {max: 5, label: 'Opportunity'})
      return {
        light: 0.92, title: 'Biggest opportunities', body: `What are the most impactful things you can do ${when()} to reach your goals? They tell you what to say yes to, and what to say no to.`,
        nodes: [list],
      }
    },
    () => ({
      light: 0.94, wide: true, title: span() === 'year' ? 'Every part of your life' : 'Every role you carry',
      body: `What are the most important things you can do ${when()} in each one? Two or three is plenty.`,
      nodes: [h('div', {class: 'lenses'}, lenses().map(({kind, id, name}) => {
        const values = draft.actions[`${kind}:${id}`] ??= []
        return h('section', {}, h('h3', {}, name), lines(values, {max: 3, min: 2, label: name}))
      }))],
    }),
    () => {
      const box = h('textarea', {rows: '6', 'aria-label': 'What did you actually do?', placeholder: 'Be honest and be kind.'})
      box.value = draft.review
      box.addEventListener('input', () => {
        draft.review = box.value
        keep()
      })
      const facts = reviewFacts(span())
      return {
        light: 0.95, title: 'Look back', body: `What did you actually do this past ${span()}?`,
        nodes: [facts.length > 0 && h('ul', {class: 'facts'}, facts.map(f => h('li', {}, f))), box],
      }
    },
    review,
  ]

  function go(i) {
    stopPlayer()
    step = Math.max(0, Math.min(STEPS.length - 1, i))
    draft.step = step
    keep()
    const made = STEPS[step]()
    if (!made) return
    const {light, title, body, nodes, wide} = made
    stage(light, h('form', {class: `sheet${wide ? ' wide' : ''}`, onsubmit: event => {
      event.preventDefault()
      go(step + 1)
    }},
      h('p', {class: 'eyebrow'}, period().label), h('h1', {}, title), h('p', {class: 'ask-text'}, body), nodes,
      h('div', {class: 'row end'}, button('pill', 'Back', () => (step ? go(step - 1) : choose())), h('button', {type: 'submit', class: 'btn white'}, 'Continue'))))
    root.querySelector('.sheet input, .sheet textarea')?.focus({preventScroll: true})
  }

  /* ---- priming ---- */
  function script() {
    return primingScript({
      identity: clean(draft.identity), grateful: clean(draft.grateful), people: clean(draft.people), wins: clean(draft.wins),
      end: longDay(period().end), length: draft.length,
    })
  }

  function ready() {
    const time = h('span')
    const show = () => {
      time.textContent = `About ${scriptMinutes(script())} minutes`
      keep()
    }
    const pick = (name, options, get, set) => h('div', {class: 'pick', role: 'group', 'aria-label': name}, options.map(([value, text]) => {
      const el = button('vision-kind', text, () => {
        set(value)
        for (const other of el.parentElement.children) other.setAttribute('aria-pressed', String(other === el))
        show()
      }, {'aria-pressed': String(get() === value)})
      return el
    }))
    const toggle = (name, key) => {
      const el = button('vision-kind', name, () => {
        draft[key] = !draft[key]
        el.setAttribute('aria-pressed', String(draft[key]))
        if (key === 'music') {
          if (draft.music) startMusic()
          music.volume(draft.music ? MUSIC : 0)
        }
        keep()
      }, {'aria-pressed': String(draft[key])})
      return el
    }
    show()
    stage(0.03, h('div', {class: 'sheet center'},
      h('h1', {}, 'Find a quiet place.'),
      h('p', {class: 'ask-text'}, 'You will remember who you are, go back to what you are grateful for, pray for your people, and see your three wins already done.'),
      pick('Length', Object.entries(LENGTHS).map(([k, v]) => [k, v.name]), () => draft.length, value => { draft.length = value }),
      h('div', {class: 'pick'}, toggle('Voice', 'voice'), toggle('Music', 'music')),
      h('p', {class: 'hint'}, time),
      h('div', {class: 'row mid'}, button('pill', 'Back', () => go(step - 1)), button('btn white', 'Start', play))))
    root.querySelector('.btn').focus({preventScroll: true})
    return null
  }

  function stopPlayer() {
    player?.stop()
    player = null
  }

  function play() {
    stopPlayer()
    music.unlock()
    if (draft.music) startMusic()
    if (draft.voice) music.narrator.load(primingLines().slice(0, 8))
    navigator.wakeLock?.request('screen').then(lock => { wake = lock }, () => {})
    const all = script()
    const total = all.reduce((sum, line) => sum + line.hold, 0)
    const wordsBox = h('div', {class: 'words', 'aria-live': 'polite'})
    const orb = h('div', {class: 'orb', 'aria-hidden': 'true', hidden: true})
    const bar = h('i')
    const pauseBtn = button('round', '❚❚', () => pause(!paused), {'aria-label': 'Pause'})
    const controls = h('div', {class: 'player'},
      button('round', '‹', () => show(at - 1), {'aria-label': 'Previous line'}), pauseBtn,
      button('round', '›', () => show(at + 1), {'aria-label': 'Next line'}),
      button('pill', 'Skip to planning', () => go(step + 1)))
    const box = stage(0.03, orb, wordsBox, controls, h('div', {class: 'journey', 'aria-hidden': 'true'}, bar))
    box.classList.add('playing')

    let at = -1
    let spent = 0
    let speaking = false
    let paused = false
    let held = false
    let raf = 0
    let last = 0
    let idle
    let beat = ''

    function show(i) {
      if (i >= all.length) return go(step + 1)
      at = Math.max(0, i)
      spent = 0
      beat = ''
      held = false
      const line = all[at]
      if (line.phase !== all[at - 1]?.phase) music.bell()
      scene.set({light: line.light, breath: 0, glow: 0})
      orb.hidden = line.kind !== 'breath'
      write(line.kind === 'breath' ? 'Breathe in' : line.text, line)
      voice(line.kind === 'breath' ? '' : line.text, line.sub)
      for (const next of all.slice(at + 1, at + 4)) music.narrator.ready(next.text)
      box.classList.toggle('celebrating', line.kind === 'celebrate')
    }
    function write(text, line = {}) {
      for (const old of wordsBox.children) {
        old.classList.add('gone')
        setTimeout(() => old.remove(), 1300)
      }
      wordsBox.append(h('div', {class: line.mine ? 'mine' : ''}, h('p', {}, text), line.sub && h('small', {}, line.sub),
        line.kind === 'celebrate' && h('small', {class: 'hold'}, 'Press and hold')))
    }
    // The narrator reads the script. Your own words stay on screen, in silence, for you.
    let breath = 0
    async function voice(...texts) {
      music.narrator.cancel()
      const mine = ++breath
      speaking = false
      if (!draft.voice) return
      music.duck(true)
      for (const text of texts.filter(t => music.narrator.has(t))) {
        speaking = true
        for (let i = 0; i < sentences(text).length; i++) {
          await music.narrator.speak(text, i)
          await new Promise(resolve => setTimeout(resolve, 500))
          if (mine !== breath) return
        }
      }
      speaking = false
      music.duck(false)
    }
    function breathe() {
      const t = spent % 12
      const [name, scale] = t < 4 ? ['Breathe in', 0.5 + t / 8] : t < 6 ? ['Hold', 1] : ['Let it go', 1 - (t - 6) / 12]
      orb.style.transform = `scale(${scale.toFixed(3)})`
      scene.set({breath: (scale - 0.5) * 2})
      if (beat && beat !== name) write(name)
      if (beat !== name) voice(name)
      beat = name
    }
    function tick(now) {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.5, (now - last) / 1000 || 0) // real time, even where frames are slow
      last = now
      if (paused) return
      const line = all[at]
      spent += dt
      if (line.kind === 'breath') breathe()
      if (line.kind === 'celebrate') scene.set({glow: held ? 1 : spent > line.hold - 3 ? 0.55 : 0.12})
      const before = all.slice(0, at).reduce((sum, l) => sum + l.hold, 0)
      bar.style.width = `${Math.min(100, (before + Math.min(spent, line.hold)) / total * 100)}%`
      if (spent >= line.hold && (!speaking || line.kind === 'breath') && !held) show(at + 1)
    }
    function pause(value) {
      paused = value
      pauseBtn.textContent = paused ? '▶' : '❚❚'
      pauseBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause')
      if (paused) music.pause() // holds the narrator mid-word too
      else music.resume()
    }
    function awake() {
      box.classList.remove('idle')
      clearTimeout(idle)
      idle = setTimeout(() => { if (!paused) box.classList.add('idle') }, 3200)
    }
    const press = event => {
      awake()
      if (all[at].kind !== 'celebrate' || event.target.closest('button')) return
      held = true
      music.swell()
      navigator.vibrate?.([20, 60, 30, 60, 50])
    }
    const release = () => {
      if (!held) return
      held = false
      spent = Math.max(spent, all[at].hold - 2.5) // let the light settle, then move on
    }
    const hide = () => { if (document.hidden) pause(true) }
    box.addEventListener('pointerdown', press)
    box.addEventListener('pointermove', awake)
    addEventListener('pointerup', release)
    addEventListener('pointercancel', release)
    document.addEventListener('visibilitychange', hide)
    player = {
      pause,
      key(event) {
        awake()
        if (event.key === 'ArrowRight') show(at + 1)
        else if (event.key === 'ArrowLeft') show(at - 1)
        else if (event.key === ' ' && event.target.tagName !== 'BUTTON') pause(!paused)
        else return
        event.preventDefault()
      },
      stop() {
        cancelAnimationFrame(raf)
        clearTimeout(idle)
        breath++
        music.narrator.cancel()
        music.duck(false)
        wake?.release?.()
        wake = null
        box.className = 'stage'
        box.removeEventListener('pointerdown', press)
        box.removeEventListener('pointermove', awake)
        removeEventListener('pointerup', release)
        removeEventListener('pointercancel', release)
        document.removeEventListener('visibilitychange', hide)
      },
    }
    show(0)
    awake()
    raf = requestAnimationFrame(tick)
    pauseBtn.focus({preventScroll: true})
  }

  /* ---- the plan ---- */
  function items() {
    const list = clean(draft.opportunities).map(text => ({key: `top:${text}`, text, kind: '', id: '', name: 'Biggest opportunities'}))
    for (const {kind, id, name} of lenses()) {
      for (const text of clean(draft.actions[`${kind}:${id}`])) list.push({key: `${kind}:${id}:${text}`, text, kind, id, name})
    }
    return list
  }

  function body(plan) {
    const group = (title, list) => list.length > 0 && h('section', {}, h('h3', {}, title), h('ul', {}, list.map(text => h('li', {}, text))))
    return [
      plan.wins.length > 0 && h('div', {class: 'paper stacked won'}, h('p', {class: 'eyebrow'}, 'It is done'), plan.wins.map(win => h('p', {class: 'win-line'}, win))),
      h('div', {class: 'pairs'}, group('I am', plan.identity), group('What lights me up', plan.lights)),
    ]
  }

  function review() {
    const list = items()
    const plan = {wins: clean(draft.wins), identity: clean(draft.identity), lights: clean(draft.lights)}
    const where = {year: `your ${period().label} goals`, quarter: 'your quarterly goals', month: 'your matrix'}[span()]
    draft.due ??= {}
    const error = h('p', {class: 'err', role: 'alert'})
    const save = button('btn white', 'Make it real', async () => {
      save.disabled = true
      error.textContent = ''
      const now = new Date()
      const chosen = list.filter(item => !draft.skip.includes(item.key)).map(item => ({...item, due: draft.due[item.key] ?? ''}))
      const {horizon, start, end, label} = period()
      const ok = await savePlan({
        id: `plan-${now.getTime().toString(36)}`, horizon, start, end, label, ...plan,
        grateful: clean(draft.grateful), people: clean(draft.people), opportunities: clean(draft.opportunities),
        actions: list.filter(i => i.kind).map(({kind, id, name, text}) => ({kind, id, name, text})), review: draft.review.trim(), createdAt: now.toISOString(),
      }, chosen)
      if (ok) return finished(chosen.length, where)
      save.disabled = false
      error.textContent = 'Could not save. Your plan is still here. Save a copy in Settings, then try again.'
    })
    stage(1, h('div', {class: 'sheet wide'},
      h('p', {class: 'eyebrow'}, period().label), h('h1', {}, 'Here is your plan.'), body(plan),
      list.length > 0 && h('section', {class: 'going'}, h('h3', {}, `Going on ${where}`), h('ul', {}, list.map(item => {
        const check = h('input', {type: 'checkbox', checked: !draft.skip.includes(item.key), 'aria-label': `Add ${item.text}`, onchange: () => {
          draft.skip = check.checked ? draft.skip.filter(k => k !== item.key) : [...draft.skip, item.key]
          keep()
        }})
        const date = span() === 'month' && h('input', {type: 'date', min: period().start, max: period().end, 'aria-label': `Date for ${item.text}`, onchange: () => {
          draft.due[item.key] = date.value
          keep()
        }})
        if (date) date.value = draft.due[item.key] ?? ''
        return h('li', {}, check, h('span', {}, item.text, h('small', {}, item.name)), date)
      }))),
      error, h('div', {class: 'row end'}, button('pill', 'Back', () => go(step - 1)), save)))
    save.focus({preventScroll: true})
    return null
  }

  function finished(count, where) {
    forget()
    draft = {...draft, period: null}
    music.swell()
    stage(1, h('div', {class: 'opening high'},
      h('p', {class: 'vast l1'}, 'Now create it.'),
      h('p', {class: 'from l2'}, count ? `${count} ${count === 1 ? 'thing is' : 'things are'} on ${where}.` : 'Your plan is saved.'),
      h('div', {class: 'row l3'}, button('btn white', 'Go to my board', close))))
    root.classList.remove('writing') // full sun for this one
    root.querySelector('.btn').focus({preventScroll: true})
  }

  function read(plan, back) {
    const actions = Object.entries(Object.groupBy?.(plan.actions ?? [], a => a.name) ?? {'What I will do': plan.actions ?? []})
    const part = (title, list) => list?.length > 0 && h('section', {}, h('h3', {}, title), h('ul', {}, list.map(text => h('li', {}, text))))
    stage(0.8, h('div', {class: 'sheet wide'},
      h('p', {class: 'eyebrow'}, plan.label), h('h1', {}, 'Your plan'), body({wins: plan.wins ?? [], identity: plan.identity ?? [], lights: plan.lights ?? []}),
      h('div', {class: 'pairs'}, part('Biggest opportunities', plan.opportunities), actions.map(([name, list]) => part(name, list.map(a => a.text)))),
      plan.review && h('section', {}, h('h3', {}, 'Looking back'), h('p', {class: 'long-text'}, plan.review)),
      h('div', {class: 'row end'}, button('btn white', back === close ? 'Close' : 'Back', back))))
    root.querySelector('.btn').focus({preventScroll: true})
  }

  return {
    open: from => open(from),
    active: () => !!root,
    forget() {
      forget()
      weekly.forget()
    },
    editWeek: (key, from) => open(from, () => weekly.edit(key)),
    // Last week's count on its own, to correct it or copy its line again.
    lastWeek: from => open(from, () => weekly.lookBack()),
    refresh: () => weekly.refresh(),
    // The sign-in ran out. Step aside; the draft stays in this tab.
    suspend: () => close(),
    // After a refresh or a new sign-in, offer to carry on.
    restore() {
      const waiting = weekly.waiting()
      if (waiting) open(null, waiting.edit ? () => weekly.edit(waiting.edit) : weekly.launch)
    },
    openPlan(plan, from) {
      open(from)
      read(plan, close)
    },
  }
}
