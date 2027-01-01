// Weekly planning: the launch view, the guided session, choosing roles, and the plan itself.
// The words and timings come from planning-cues.mjs, the player from session.js, the rules from week.js.
// The plan reaches the board with Save week. Until then the draft lives in this tab. Last week's count comes before
// the guided part of both lengths, and corrections there are saved as you make them.
import {isoDay, parseDay, sameText} from './logic.js'
import {jsonEq} from './merge.js'
import {closing, opening, rolePractice} from './planning-cues.mjs'
import {createSession} from './session.js'
import {shortClosing, shortOpening, shortRoles} from './short-plan.js'
import {SAMPLE, narrated} from './narration.js'
import {BEDS, createSound} from './sound.js'
import {
  HORIZONS, MAX_ROLES, briefing, checkRoles, checkWeek, dueThatWeek, lastFullWeek, planningWeek, recapText, replacedItems, rowsFor, rowsFromRecord,
  savedActions, similarTask, weekDates, weekEnd, weekLabel, weekRecap, weekRecord,
} from './week.js'

const KEYS = {session: 'daily-matrix-week-draft', edit: 'daily-matrix-week-edit'}
const PREFS = 'daily-matrix-sound'
const PAUSED = {
  away: 'You stepped away, so it paused right here.',
  voice: 'The narrator could not load the next line. Try again, or read the words on screen instead.',
  sound: 'The music stopped working. Try it again, or go on without it.',
}
const TIMES = [['', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'],
  ...Array.from({length: 35}, (_, i) => {
    const [hour, minute] = [5 + (i >> 1), i % 2 ? '30' : '00']
    return [`${String(hour).padStart(2, '0')}:${minute}`, `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`]
  })]
const clock = ms => {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function createWeekly({h, button, today, dayClock, getStore, saveWeek, drawRecap, saveReview, host}) {
  const {stage, scene} = host
  let prefs = {speak: true, voice: 1, music: 0.8, bed: 'pads', timer: true, length: 'short'}
  let draft = null
  let mode = 'session'
  let session = null
  let sound = null
  let shown = '' // the cue whose screen is up
  let paint = () => {}
  let wake = null
  let keptAt = 0
  let saving = false
  let alive = false
  let begun = false // the player holds this draft's place
  let checkSound = () => {}
  let off = {} // what the person chose to go without, for this sitting only
  let recount = () => {} // redraws last week's count while it is up
  let leaveRecap = () => {} // saves its words

  /* ---- this device ---- */
  try { prefs = {...prefs, ...JSON.parse(localStorage.getItem(PREFS))} } catch {}
  const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)) } catch {} }
  const read = key => { try { return JSON.parse(sessionStorage.getItem(key)) } catch { return null } }
  const speaks = () => prefs.speak && !off.voice
  const plays = () => prefs.music > 0 && !off.music
  function keep() {
    if (!draft) return
    if (begun) draft.place = session.place()
    keptAt = Date.now()
    try { sessionStorage.setItem(KEYS[mode], JSON.stringify(draft)) } catch {}
  }
  function drop(which = mode) {
    if (which === mode) draft = null
    try { sessionStorage.removeItem(KEYS[which]) } catch {}
  }

  async function stayAwake(on) {
    if (!on) {
      wake?.release().catch(() => {})
      wake = null
    } else if (!wake || wake.released) wake = await navigator.wakeLock?.request('screen').catch(() => null) ?? null
  }

  const short = () => mode === 'session' && draft?.length === 'short'

  /* ---- the player ---- */
  const SCRIPTS = {
    full: {opening, roles: rolePractice, closing},
    short: {opening: shortOpening, roles: shortRoles, closing: shortClosing},
  }
  function partCues() {
    const script = SCRIPTS[draft.length ?? 'full'] // a draft from before there was a choice is a full one
    return narrated(draft.part === 'opening' ? script.opening(draft.previous, {reviewOpen: draft.reviewOpen})
      : draft.part === 'roles' ? script.roles(draft.roles.map(r => r.name)) : script.closing(draft.brief), {previous: draft.previous})
  }

  // How far through all three parts, for the light and the line at the bottom.
  function progress(view) {
    const [from, to] = {opening: [0, 0.5], roles: [0.5, 0.82], closing: [0.86, 1]}[draft.part]
    const inside = view.cue.seconds ? 1 - view.remaining / (view.cue.seconds * 1000) : 0
    return from + (to - from) * Math.min(1, (view.index + inside) / view.count)
  }

  function onChange(view) {
    if (!alive || !draft) return
    if (view.cue.id !== shown) {
      shown = view.cue.id
      if (speaks()) fetchAhead(view)
      if (view.cue.waitFor === 'roles') chooseRoles()
      else if (view.cue.waitFor === 'saved') review()
      else guide(view)
      keep()
    } else if (Date.now() - keptAt > 900 || view.phase !== draft.place?.phase || !view.playing) keep()
    // A bright burst to move to, then night, then a slow dawn that breaks on the last line.
    scene(view.cue.id === 'energy' ? {light: 0.62, glow: 1} : view.cue.id === 'end' ? {light: 1, glow: 0.2} : {light: 0.03 + progress(view) * 0.42, glow: 0})
    paint(view)
  }

  // The rest of this step and all of the next, so the narrator never has to wait for the network.
  function fetchAhead(view) {
    const spoken = cue => [...cue?.before ?? [], ...(cue?.during ?? []).map(d => d.text)].map(line => cue.says?.[line] ?? line)
    for (const line of [...spoken(view.cue), ...spoken(view.next)]) sound.narrator.ready(line)
  }

  function begin(place = null) {
    hushSample() // it may still be talking
    sound.unlock()
    draft.open = true
    shown = ''
    begun = true
    session.load(partCues(), place)
    session.play()
    stayAwake(true)
  }

  function nextPart(part) {
    draft.part = part
    shown = ''
    session.load(partCues())
    keep()
    session.play()
  }

  function setUp() {
    alive = true
    sound = createSound({onLost: () => session?.pause('away'), meditation: prefs.bed})
    sound.volume(prefs.music)
    sound.narrator.volume(prefs.voice)
    session = createSession({
      voice: () => (speaks() ? sound.narrator : null),
      sound: {
        ...sound,
        bed: (name, options) => sound.bed(name, {...options, music: plays()}),
        bell() {
          if (plays() || speaks()) sound.bell()
          navigator.vibrate?.(180)
        },
      },
      onChange,
    })
    document.addEventListener('visibilitychange', onVisible)
    addEventListener('pagehide', onHide)
  }

  const onHide = () => { if (begun) keep() }
  function onVisible() {
    if (!begun) return
    const form = ['roles', 'saved'].includes(session.view().cue?.waitFor)
    if (document.hidden) session.pause('away')
    else if (form && session.view().reason === 'away') session.play() // no clock to miss while filling in a form
    if (!document.hidden) stayAwake(session.view().playing)
  }

  /* ---- launch ---- */
  function launch(ahead = 0) {
    draft = read(KEYS.session)
    mode = 'session'
    shown = ''
    const chosen = draft ?? {...planningWeek(today(), ahead)}
    const existing = weekRecord(getStore(), chosen.week)
    const message = h('div', {class: 'launch-note', role: 'status'})
    const start = button('btn white', draft ? 'Resume' : 'Start', () => {
      if (!draft) {
        const {week, review, reviewOpen} = chosen
        draft = {
          week, review, reviewOpen, recap: lastFullWeek(today()), length: prefs.length, previous: savedActions(getStore(), review), base: structuredClone(existing),
          part: 'opening', roles: [], rows: [], defer: {}, stamp: '', saved: false,
        }
      }
      if (draft.looked || draft.place) return begin(draft.place)
      draft.open = true
      keep()
      lookBack(() => {
        draft.looked = true
        begin()
      })
    }, {disabled: true})

    const weeks = [0, 1].map(n => {
      const {week} = planningWeek(today(), n)
      return button('week-pick', [h('b', {}, n ? 'Next week' : 'This week'), h('span', {}, weekLabel(week))], () => {
        launch(n)
        root().querySelector(`[data-k="week-${n}"]`).focus({preventScroll: true})
      }, {'aria-pressed': String(week === chosen.week), 'aria-label': `${n ? 'Next' : 'This'} week, ${weekLabel(week)}`, 'data-k': `week-${n}`})
    })
    const lengths = [['short', '10 minutes', 'Three roles, one action each'], ['full', 'Full session', '41–49 minutes, with a journal and pen']].map(([key, name, what]) =>
      button('week-pick', [h('b', {}, name), h('span', {}, what)], event => {
        prefs.length = key
        savePrefs()
        for (const el of lengths) el.setAttribute('aria-pressed', String(el === event.currentTarget))
      }, {'aria-pressed': String(key === prefs.length), 'aria-label': `${name}: ${what}`, 'data-k': `length-${key}`}))
    const hear = button('pill', 'Hear the voice', sample)
    const where = draft && (draft.saved ? 'Your week is saved. You were resting.' : draft.looked || draft.place ? `You were at ${titleAt(draft)}.` : 'You were looking back at last week.')
    stage(0.05, h('div', {class: 'sheet center launch'},
      h('h1', {}, 'Weekly planning'),
      draft ? h('p', {class: 'ask-text'}, h('b', {}, weekLabel(draft.week)), h('br'), where)
        : h('div', {class: 'week-picks', role: 'group', 'aria-label': 'Week to plan'}, weeks),
      draft ? h('p', {class: 'ask-text'}, 'Nothing was lost. It picks up right where you stopped.')
        : h('div', {class: 'week-picks lengths', role: 'group', 'aria-label': 'How long'}, lengths),
      !draft && existing && h('p', {class: 'hint'}, 'This week already has a plan. You can ', button('btn-link inline', 'edit it', () => edit(chosen.week)), ' or start again and replace it.'),
      message,
      h('div', {class: 'row mid'}, hear, button('pill', 'Sound', settings)),
      h('div', {class: 'row mid'},
        draft && button('pill', draft.saved ? 'Skip the rest' : 'Discard', event => {
          const again = event.currentTarget
          if (draft.saved || again.dataset.sure) {
            drop()
            return launch()
          }
          again.dataset.sure = 'yes'
          again.textContent = 'Yes, discard it'
        }),
        start)))

    // Say what is ready and what is not. Going without something is always the person's choice.
    async function check() {
      start.disabled = hear.disabled = true
      message.replaceChildren('Getting the sound ready…')
      const [music, voice] = await Promise.all([plays() ? sound.load() : true, speaks() ? sound.narrator.load([SAMPLE]) : true])
      if (!message.isConnected) return
      const problems = []
      if (!music) {
        problems.push(h('div', {class: 'problem'}, h('p', {}, 'The music did not load.'), h('div', {class: 'row mid'},
          button('pill', 'Try again', check), button('pill', 'Go without music', () => {
            off.music = true
            check()
          }))))
      }
      if (!voice) {
        problems.push(h('div', {class: 'problem'}, h('p', {}, 'The narrator did not load.'), h('div', {class: 'row mid'},
          button('pill', 'Try again', check), button('pill', 'Read it on screen', () => {
            off.voice = true
            check()
          }))))
      }
      const quiet = [!speaks() && 'The voice is off, so the words wait on screen for you to read.', !plays() && 'The music is off.'].filter(Boolean).join(' ')
      message.replaceChildren(...(problems.length ? problems : [quiet]))
      start.disabled = problems.length > 0
      hear.hidden = !speaks() || !voice
      hear.disabled = false
      if (!start.disabled && !root().querySelector('.ask') && !root().contains(document.activeElement)) start.focus({preventScroll: true})
    }
    checkSound = check
    check()
  }

  /* ---- how last week went ---- */
  // The last week that is over, whichever length follows. `next` starts the guided part; without it this stands alone.
  function lookBack(next = null) {
    hushSample()
    const week = draft?.recap ?? lastFullWeek(today())
    const saved = getStore().weeklyReviews?.[week]
    const words = {win: draft?.win ?? saved?.win ?? '', fix: draft?.fix ?? saved?.fix ?? ''}
    let own = draft?.line ?? null // the line, once someone has changed it by hand
    const line = () => recapText(weekRecap(getStore(), week, dayClock()), words)
    const count = h('div', {class: 'recap'})
    const said = h('span', {class: 'hint', role: 'status'})
    const text = h('textarea', {rows: '3', 'aria-label': 'Text to copy'})
    const again = button('pill', 'Use the numbers again', () => {
      own = null
      remember()
      freshen()
      text.focus()
    })
    function freshen() {
      if (own === null) text.value = line()
      again.hidden = own === null || own === line()
    }
    function remember() {
      if (!draft) return
      Object.assign(draft, words)
      if (own === null) delete draft.line
      else draft.line = own
      keep()
    }
    const write = (key, label, placeholder) => {
      const box = h('textarea', {class: 'one', rows: '2', 'aria-label': label, placeholder, maxLength: 300})
      box.value = words[key]
      box.addEventListener('input', () => {
        words[key] = box.value
        remember()
        freshen()
      })
      box.addEventListener('change', leaveRecap)
      return h('label', {class: 'field'}, h('span', {}, label), box)
    }
    leaveRecap = () => {
      const now = getStore().weeklyReviews?.[week]
      const typed = {win: words.win.trim(), fix: words.fix.trim()}
      if (typed.win !== (now?.win ?? '') || typed.fix !== (now?.fix ?? '')) saveReview(week, typed)
      if (!draft) return
      delete draft.win // the board has them now, and may get newer ones before this draft is opened again
      delete draft.fix
      keep()
    }
    text.addEventListener('input', () => {
      own = text.value
      said.textContent = ''
      remember()
      freshen()
    })
    async function copy() {
      try {
        await navigator.clipboard.writeText(text.value)
      } catch { // no permission, or not a secure page
        text.focus()
        text.select()
        if (!document.execCommand('copy')) {
          said.textContent = 'Could not copy. The text is selected, so you can copy it yourself.'
          return
        }
      }
      said.textContent = 'Copied. Paste it wherever you like.'
    }
    const go = button('btn white', next ? 'Continue' : 'Done', () => {
      leaveLookBack()
      if (next) next()
      else host.close()
    })
    stage(null, h('div', {class: 'sheet wide look-back'},
      h('p', {class: 'eyebrow'}, weekLabel(week)), h('h1', {}, 'How last week went'),
      h('p', {class: 'ask-text'}, 'Tap a day to correct it. Anything not logged stays unknown until you fill it in.'),
      count,
      write('win', 'One win', 'Something that went well'),
      write('fix', 'Next week’s hardest moment, as an if-then plan', 'If it’s late and I’m still working, then I’ll stop and write down where I was'),
      h('div', {class: 'field'}, h('span', {}, 'To share, if you want to'), text,
        h('div', {class: 'row'}, button('pill', 'Copy', copy), again, said)),
      h('div', {class: 'row end'}, h('span'), go)))
    paint = () => {}
    recount = () => {
      drawRecap(count, week)
      freshen()
    }
    recount()
    go.focus({preventScroll: true})
  }
  function leaveLookBack() {
    leaveRecap()
    leaveRecap = recount = () => {}
  }

  const root = () => host.root()
  const titleAt = d => {
    try {
      const cue = partCues()[d.place?.index ?? 0]
      return `“${cue.title}”`
    } catch { return 'the start' }
  }

  // A few sentences over the meditation music, just as the session sounds.
  let sampling = 0
  async function sample() {
    const mine = ++sampling
    sound.unlock()
    if (plays() && !begun) sound.bed('focus')
    sound.duck(true)
    for (let i = 0; i < 4 && mine === sampling; i++) {
      if (!(await sound.narrator.speak(SAMPLE, i))) break
      if (mine === sampling) await new Promise(resolve => setTimeout(resolve, 900))
    }
    if (mine !== sampling) return
    sound.duck(false)
    if (!begun && !root()?.querySelector('.settings')) sound.bed(null, {fade: 2})
  }
  function hushSample() {
    sampling++
    sound.narrator.cancel()
  }

  /* ---- sound settings ---- */
  function settings() {
    const from = document.activeElement
    const was = session.view().playing
    if (was) session.pause()
    // Let the meditation music play here, so its sound and volume can be judged.
    const audible = !begun || shown !== 'energy'
    if (audible && begun) sound.resume()
    if (!begun && plays()) {
      sound.unlock()
      sound.bed('focus')
    }
    const slider = (label, key, apply) => {
      const input = h('input', {type: 'range', min: '0', max: '1', step: '0.05', 'aria-label': label})
      input.value = String(prefs[key])
      input.addEventListener('input', () => {
        prefs[key] = Number(input.value)
        savePrefs()
        apply?.()
      })
      return h('label', {class: 'set'}, h('span', {}, label), input)
    }
    const tick = (label, key) => h('label', {class: 'set'}, h('span', {}, label), h('input', {type: 'checkbox', checked: prefs[key], onchange: event => {
      prefs[key] = event.target.checked
      savePrefs()
    }}))
    const beds = h('select', {'aria-label': 'Meditation music', onchange: () => {
      prefs.bed = beds.value
      savePrefs()
      sound.meditation(prefs.bed)
    }}, Object.entries(BEDS).map(([key, {name}]) => h('option', {value: key, selected: key === prefs.bed}, name)))
    const done = () => {
      hushSample()
      ask.remove()
      from?.focus?.({preventScroll: true})
      off = {}
      if (was) resume()
      else if (begun) sound.pause()
      else {
        sound.bed(null)
        checkSound()
      }
    }
    const ask = h('div', {class: 'ask', role: 'dialog', 'aria-label': 'Sound'}, h('div', {class: 'panel settings'},
      h('h2', {}, 'Sound'),
      tick('Read the session aloud', 'speak'),
      slider('Voice volume', 'voice', () => sound.narrator.volume(prefs.voice)),
      h('label', {class: 'set'}, h('span', {}, 'Meditation'), beds),
      slider('Music volume', 'music', () => sound.volume(prefs.music)),
      tick('Show the time left', 'timer'),
      button('pill', 'Hear them together', sample),
      button('btn', 'Done', done)))
    root().append(ask)
    ask.querySelector('input').focus()
  }

  /* ---- the guided view ---- */
  function guide(first) {
    const {cue} = first
    const open = cue.eyes === 'open'
    const words = h('div', {class: 'say'})
    const left = h('div', {class: 'left', role: 'timer', 'aria-label': 'Time left'})
    const act = h('div', {class: 'row mid act-row'})
    const pauseButton = button('pill', 'Pause', () => (session.view().playing ? session.pause() : resume()))
    const bar = h('i')
    const box = stage(null, h('div', {class: `guide${open ? ' open-eyes' : ''}`, 'aria-live': speaks() ? 'off' : 'polite'},
      h('h1', {class: 'phase', tabindex: '-1'}, cue.title), words, left, act),
      h('div', {class: 'player steady'},
        button('pill', 'Replay', () => session.replay(), {'aria-label': `Replay ${cue.title}`}), pauseButton,
        cue.waitFor ? null : button('pill', 'Skip', () => session.skip(), {'aria-label': first.next ? `Skip to ${first.next.title}` : 'Skip'}),
        button('pill', 'Sound', settings)),
      h('div', {class: 'journey', 'aria-hidden': 'true'}, bar))
    box.classList.add('guiding')
    const sunny = cue.id === 'energy' || cue.id === 'end'
    box.classList.toggle('sunny', sunny)
    root().classList.toggle('writing', !sunny)
    if (!root().contains(document.activeElement) || document.activeElement === root()) pauseButton.focus({preventScroll: true})

    let state = ''
    paint = view => {
      // While writing, keep the whole prompt up. With eyes closed, one line is enough.
      const whole = open && cue.before.length && (view.phase === 'clock' || view.phase === 'wait')
      const text = whole ? cue.before : [view.caption].filter(Boolean)
      const now = JSON.stringify([text, view.playing, view.reason, view.phase === 'wait'])
      bar.style.width = `${progress(view) * 100}%`
      const timed = prefs.timer && view.phase === 'clock'
      left.textContent = timed ? clock(view.remaining) : ''
      if (now === state) return
      state = now
      words.replaceChildren(...text.map(t => h('p', {}, t)))
      pauseButton.textContent = view.playing ? 'Pause' : 'Resume'
      act.replaceChildren(...[
        !view.playing && h('p', {class: 'paused', role: 'status'}, PAUSED[view.reason] ?? 'Paused.'),
        !view.playing && button('btn white', view.reason === 'voice' || view.reason === 'sound' ? 'Try again' : 'Resume', resume),
        !view.playing && view.reason === 'voice' && button('pill', 'Read it on screen', () => {
          off.voice = true
          resume()
        }),
        !view.playing && view.reason === 'sound' && button('pill', 'Go without music', () => {
          off.music = true
          resume()
        }),
        view.playing && cue.waitFor === 'ready' && button('btn white', 'I’m ready', () => session.answer('ready')),
        view.playing && cue.waitFor === 'return' && button('btn white', 'View my week', finish),
      ].filter(Boolean))
      if (act.querySelector('.btn')) act.querySelector('.btn').focus({preventScroll: true})
      else if (!root().contains(document.activeElement)) pauseButton.focus({preventScroll: true})
    }
  }

  async function resume() {
    sound.unlock()
    if (plays() && !(await sound.load())) return session.pause('sound')
    if (!alive) return
    session.play()
    stayAwake(true)
  }

  function finish() {
    const {week} = draft
    drop()
    host.close()
    host.showWeek(week)
  }

  /* ---- choosing roles ---- */
  function chooseRoles(done = null) {
    const picked = draft.roles.map(r => ({...r}))
    const list = h('ol', {class: 'picked', 'aria-label': 'Your roles, in order'})
    const offers = h('div', {class: 'tags'})
    const input = h('input', {type: 'text', 'aria-label': 'Add a role', placeholder: 'Another role', autocomplete: 'off', maxLength: 60})
    const error = h('p', {class: 'err', role: 'alert'})
    const count = h('p', {class: 'hint', role: 'status'})
    const has = name => picked.some(r => sameText(r.name, name))
    const save = () => {
      draft.roles = picked.map(r => ({...r}))
      keep()
      draw()
    }
    function add(role) {
      if (!role.name.trim()) return
      if (has(role.name)) error.textContent = `${role.name} is already on your list.`
      else if (picked.length >= MAX_ROLES) error.textContent = 'Five is the most. Take one off to add another.'
      else {
        error.textContent = ''
        picked.push(role)
        save()
        return true
      }
    }
    const addTyped = () => {
      const name = input.value.trim().replace(/\s+/g, ' ')
      const known = getStore().roles.find(r => sameText(r.name, name))
      if (add(known ? {id: known.id, name: known.name} : {id: '', name})) input.value = ''
      input.focus()
    }
    const move = (i, by) => {
      picked.splice(i + by, 0, ...picked.splice(i, 1))
      save()
      list.children[i + by]?.querySelector(`[data-by="${by}"]:not(:disabled), button:not(:disabled)`)?.focus()
    }
    function draw() {
      list.replaceChildren(...picked.map((role, i) => h('li', {}, h('span', {class: 'rank', 'aria-hidden': 'true'}, String(i + 1)), h('span', {class: 'pname'}, role.name),
        button('icon', '↑', () => move(i, -1), {'aria-label': `Move ${role.name} up`, 'data-by': '-1', disabled: !i}),
        button('icon', '↓', () => move(i, 1), {'aria-label': `Move ${role.name} down`, 'data-by': '1', disabled: i === picked.length - 1}),
        button('icon', '✕', () => {
          picked.splice(i, 1)
          error.textContent = ''
          save()
          input.focus()
        }, {'aria-label': `Take ${role.name} off`}))))
      const known = getStore().roles.filter(r => !has(r.name))
      offers.replaceChildren(...known.map(r => button('chip', r.name, () => {
        add({id: r.id, name: r.name})
        ;(offers.querySelector('button') ?? input).focus({preventScroll: true})
      }, {'aria-label': `Add ${r.name}`})))
      offers.parentElement.hidden = !known.length
      count.textContent = picked.length ? `${picked.length} of 3 to 5` : 'Three to five, in the order you want to consider them.'
    }
    const next = button('btn white', done ? 'Back to the plan' : 'Continue', () => {
      if (input.value.trim()) addTyped()
      if (input.value.trim()) return // it could not be added; the reason is on screen
      const wrong = checkRoles(picked)
      if (wrong) {
        error.textContent = wrong
        return input.focus()
      }
      draft.roles = picked.map(r => ({...r}))
      draft.rows = rowsFor(draft.roles, draft.rows)
      keep()
      if (done) done()
      else if (session.answer('roles')) nextPart('roles')
    })
    stage(null, h('div', {class: 'sheet'},
      h('h1', {}, short() ? 'Choose three roles' : 'Your underlined roles'),
      h('p', {class: 'ask-text'}, short() ? 'The ones that need your best attention this week. Three is plenty; five is the most.' : 'Enter just the ones you underlined, in order.'),
      list, h('div', {class: 'offers'}, h('p', {class: 'hint'}, 'Your roles in Matrix'), offers),
      h('div', {class: 'row'}, input, button('pill', 'Add', addTyped)), count, error,
      h('div', {class: 'row end'}, done ? h('span') : again(), next)))
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return
      event.preventDefault()
      addTyped()
    })
    paint = () => {}
    draw()
    ;(offers.querySelector('button') ?? input).focus({preventScroll: true})
  }

  const again = () => h('div', {class: 'row'}, button('pill', 'Hear it again', () => session.replay()), button('pill', 'Sound', settings))

  /* ---- the plan ---- */
  function review() {
    paint = () => {}
    const store = getStore()
    const theirs = weekRecord(store, draft.week)
    const clash = theirs && !jsonEq(theirs, draft.base) && theirs.savedAt !== draft.stamp
    if (!draft.rows.length) draft.rows = rowsFor(draft.roles)
    const days = weekDates(draft.week).filter(d => d >= isoDay(today()))
    const error = h('p', {class: 'err', role: 'alert'})
    const gone = h('div')
    const rowsBox = h('div', {class: 'commit-rows'})
    const linkLines = [] // a task taken by one role leaves the other roles' lists
    const drawLinks = () => {
      for (const draw of linkLines) draw()
      drawGone()
    }
    const save = button('btn white', 'Save week', submit)

    const dayOptions = row => {
      const list = row.day && !days.includes(row.day) ? [row.day, ...days] : days
      return [h('option', {value: ''}, 'Any day'), ...list.map(d => h('option', {value: d}, parseDay(d).toLocaleDateString('en-US', {weekday: 'long', month: 'short', day: 'numeric'})))]
    }
    const pickList = (label, value, options, set) => {
      const el = h('select', {'aria-label': label}, options)
      el.value = value
      el.addEventListener('change', () => {
        set(el.value)
        keep()
      })
      return el
    }
    const quoted = task => `“${task.title}”`

    function drawRow(row, i) {
      const {name} = row.role
      const box = h('section', {class: 'commit-row', 'aria-label': name})
      const link = h('div', {class: 'link-line'})
      const wrong = h('p', {class: 'err', role: 'alert'})
      const action = h('textarea', {class: 'one', rows: '2', 'aria-label': `One action this week as ${name}`, placeholder: 'One action you can finish this week', maxLength: 200})
      action.value = row.action
      const time = pickList(`Start time for ${name}`, row.time, TIMES.map(([v, t]) => h('option', {value: v}, t)), v => { row.time = v })
      const day = pickList(`Day for ${name}`, row.day, dayOptions(row), v => {
        row.day = v
        time.disabled = !v
      })
      time.disabled = !row.day
      const ambition = h('input', {type: 'text', 'aria-label': `What this is part of, for ${name}`, placeholder: 'e.g. qualify for the program', autocomplete: 'off', maxLength: 200})
      ambition.value = row.ambition
      ambition.addEventListener('input', () => {
        row.ambition = ambition.value
        keep()
      })
      action.addEventListener('input', () => {
        row.action = action.value
        row.repeat = false
        wrong.textContent = ''
        keep()
        drawLink()
        drawGone()
      })
      action.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return
        event.preventDefault()
        day.focus()
      })

      const use = task => {
        Object.assign(row, {taskId: task.id, title: 'keep', takeRole: false, takeImportant: false})
        if (!row.action.trim()) action.value = row.action = task.title
        wrong.textContent = ''
        keep()
        drawLinks()
        link.querySelector('button, select, input')?.focus()
      }
      // A choice about a task that already exists. Nothing about it changes unless it is ticked here.
      const agree = (label, key) => h('label', {class: 'agree'}, h('input', {type: 'checkbox', checked: row[key], onchange: event => {
        row[key] = event.target.checked
        keep()
      }}), h('span', {}, label))

      function drawLink() {
        const now = getStore()
        const used = draft.rows.filter(r => r !== row && r.taskId && r.title !== 'new').map(r => r.taskId)
        const task = row.taskId && now.tasks.find(t => t.id === row.taskId)
        if (task) {
          const from = now.roles.find(r => r.id === task.role)
          const other = !from || (row.role.id ? from.id !== row.role.id : !sameText(from.name, name))
          const renamed = row.action.trim() && !sameText(task.title, row.action)
          if (!renamed) row.title = 'keep'
          link.replaceChildren(...[
            h('p', {}, row.title === 'new' ? `Adds a new task. ${quoted(task)} stays as it is.` : `Uses your task ${quoted(task)}${task.done ? ', already done' : task.due ? `, due ${parseDay(task.due).toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric'})}` : ''}.`,
              ' ', button('btn-link inline', 'Unlink', () => {
                Object.assign(row, {taskId: '', title: 'keep'})
                keep()
                drawLinks()
                action.focus()
              }, {'aria-label': `Unlink ${task.title} from ${name}`})),
            renamed && pickList(`Your wording is different. What should happen to ${task.title}?`, row.title, [
              h('option', {value: 'keep'}, 'Keep the task’s name'), h('option', {value: 'rename'}, 'Rename the task to match'), h('option', {value: 'new'}, 'Add a separate task instead'),
            ], v => {
              row.title = v
              drawLinks()
            }),
            row.title !== 'new' && other && agree(from ? `Move it from ${from.name} to ${name}` : `Give it the role ${name}`, 'takeRole'),
            row.title !== 'new' && task.important === false && agree('Mark it important', 'takeImportant'),
          ].filter(Boolean))
          return
        }
        const mine = row.made
        const open = now.tasks.filter(t => !t.done && !used.includes(t.id) && t.id !== mine)
        const earlier = draft.base?.items.find(item => item.roleId === row.role.id)
        const kept = earlier && open.find(t => t.id === earlier.taskId)
        const alike = similarTask({tasks: open}, row.action) ?? (!row.action.trim() ? kept : null)
        const sorted = [...open].sort((a, b) => (b.role === row.role.id) - (a.role === row.role.id))
        const choose = h('select', {'aria-label': `Use a task you already have for ${name}`}, h('option', {value: ''}, 'Use a task you already have'),
          sorted.map(t => h('option', {value: t.id}, t.title)))
        choose.addEventListener('change', () => use(open.find(t => t.id === choose.value)))
        link.replaceChildren(...[
          alike && !row.repeat && h('p', {}, alike === kept ? 'In your saved plan: ' : 'Already on your board: ', quoted(alike), ' ', button('btn-link inline', 'Use it', () => use(alike), {'aria-label': `Use ${alike.title} for ${name}`})),
          open.length > 0 && choose,
        ].filter(Boolean))
      }

      box.fail = ({field, text}) => {
        wrong.textContent = text
        if (field === 'repeat') wrong.append(' ', button('btn-link inline', 'Add another', () => {
          row.repeat = true
          wrong.textContent = ''
          keep()
          drawLink()
          save.focus()
        }))
        ;(field === 'link' ? link.querySelector('button, select') ?? action : action).focus()
        box.scrollIntoView({block: 'center'})
      }
      box.append(h('div', {class: 'row-head'}, h('span', {class: 'rank', 'aria-hidden': 'true'}, String(i + 1)), h('h2', {}, name)),
        action, h('div', {class: 'when'}, day, time), link, wrong,
        h('details', {open: !!row.ambition}, h('summary', {}, 'Part of something bigger?'), h('div', {class: 'when'}, ambition,
          pickList(`How long that takes, for ${name}`, row.horizon, HORIZONS.map(v => h('option', {value: v}, `This ${v}`)), v => { row.horizon = v }))))
      linkLines.push(drawLink)
      drawLink()
      return box
    }

    function drawGone() {
      const list = replacedItems(getStore(), draft)
      gone.replaceChildren(...(list.length ? [h('section', {class: 'note-box'}, h('h2', {}, 'Coming off this week'),
        h('ul', {}, list.map(item => h('li', {}, `${item.action} (${item.role})`))), h('p', {class: 'hint'}, 'Those tasks stay on your board.'))] : []))
    }

    function crowd() {
      const taken = draft.rows.map(r => r.taskId)
      const due = dueThatWeek(store, draft.week, taken, today()).slice(0, 12)
      if (!due.length) return null
      return h('details', {class: 'note-box'}, h('summary', {}, `Also due by ${parseDay(weekEnd(draft.week)).toLocaleDateString('en-US', {weekday: 'long', month: 'short', day: 'numeric'})} (${due.length})`),
        h('p', {class: 'hint'}, 'If the week already looks full, decide what can wait. Only the dates you change here will move.'),
        h('ul', {}, due.map(task => {
          const date = h('input', {type: 'date', 'aria-label': `Due date for ${task.title}`})
          date.value = draft.defer[task.id] ?? task.due
          date.addEventListener('change', () => {
            if (date.value && date.value !== task.due) draft.defer[task.id] = date.value
            else delete draft.defer[task.id]
            keep()
          })
          return h('li', {}, h('span', {}, task.title), date)
        })))
    }

    async function submit() {
      if (saving) return
      error.textContent = ''
      const wrong = checkWeek(getStore(), draft)
      if (wrong) return rowsBox.children[wrong.row].fail(wrong)
      if (clash) {
        error.textContent = 'Choose which plan to keep for this week first.'
        return root().querySelector('.clash button').focus()
      }
      saving = true
      save.disabled = true
      save.textContent = 'Saving…'
      draft.stamp ||= new Date().toISOString()
      const mine = draft
      let result
      try {
        // A clash over something else, such as two tasks with the same id, settles on a second try.
        for (let i = 0; i < 3; i++) {
          result = await saveWeek(draft)
          if (alive && draft === mine) keep()
          const now = weekRecord(getStore(), mine.week)
          if (result !== 'conflict' || (now && !jsonEq(now, mine.base) && now.savedAt !== mine.stamp)) break
        }
      } catch (err) {
        result = err.row === undefined ? 'failed' : err
      }
      saving = false
      if (!alive || draft !== mine) return // signed out meanwhile; the draft is still in this tab
      if (result === 'saved') return saved()
      const now = weekRecord(getStore(), draft.week)
      if (result === 'conflict' && now && !jsonEq(now, draft.base) && now.savedAt !== draft.stamp) return review()
      save.disabled = false
      save.textContent = 'Save week'
      if (result.row !== undefined) return rowsBox.children[result.row].fail(result)
      error.textContent = 'Could not save. Your plan is still here. Save a copy in Settings, then try again.'
      save.focus()
    }

    rowsBox.append(...draft.rows.map(drawRow))
    stage(null, h('div', {class: 'sheet wide review'},
      h('p', {class: 'eyebrow'}, weekLabel(draft.week)), h('h1', {}, mode === 'edit' ? 'Edit your week' : short() ? 'One action for each role' : 'Give each action a place this week'),
      clash && h('section', {class: 'note-box clash', role: 'alert'}, h('h2', {}, 'This week was also saved somewhere else'),
        h('ul', {}, theirs.items.map(item => h('li', {}, `${item.role}: ${item.action}`))),
        h('div', {class: 'row'}, button('pill', 'Keep that one', () => {
          draft.base = structuredClone(theirs)
          saved()
        }), button('pill', 'Use mine instead', () => {
          draft.base = structuredClone(theirs)
          keep()
          review()
        }))),
      rowsBox, gone, crowd(), error,
      h('div', {class: 'row end'}, h('div', {class: 'row'}, button('pill', 'Change roles', () => chooseRoles(review)), mode === 'session' && again()), save)))
    drawGone()
    const empty = [...rowsBox.querySelectorAll('.commit-row > textarea')].find(el => !el.value)
    ;(clash ? root().querySelector('.clash button') : empty ?? save).focus({preventScroll: true})
  }

  // Only reached once the server has confirmed the week.
  function saved() {
    if (mode === 'edit') return finish()
    draft.saved = true
    draft.brief = briefing(getStore(), draft.week, today())
    draft.rows = []
    draft.defer = {}
    session.answer('saved')
    nextPart('closing')
  }

  function edit(week) {
    const record = weekRecord(getStore(), week)
    if (!record && !read(KEYS.edit)) return host.close()
    mode = 'edit'
    draft = read(KEYS.edit) ?? {week, base: structuredClone(record), roles: [], rows: rowsFromRecord(getStore(), record), defer: {}, stamp: ''}
    if (draft.week !== week) draft = {week, base: structuredClone(record), roles: [], rows: rowsFromRecord(getStore(), record), defer: {}, stamp: ''}
    if (!draft.roles.length) draft.roles = draft.rows.map(row => row.role)
    draft.open = true
    keep()
    review()
  }

  return {
    setUp,
    launch,
    edit,
    lookBack: () => lookBack(),
    refresh: () => recount(),
    // A page that was refreshed, or signed out by the server, comes back to where it was.
    waiting() {
      const editing = read(KEYS.edit)
      if (editing?.open) return {edit: editing.week}
      return read(KEYS.session)?.open ? {} : null
    },
    unfinished: () => !!read(KEYS.session),
    active: () => alive,
    // What to ask before leaving, or null to simply leave.
    question() {
      if (root().querySelector('.launch')) {
        if (draft) {
          draft.open = false
          keep()
        }
        return null
      }
      if (!draft) return null
      if (root().querySelector('.look-back')) {
        return {title: 'Leave for now?', text: 'Last week’s corrections are saved. Your place stays in this tab.', leave: 'Leave', stay: 'Keep going', back() {}, onLeave: () => {
          draft.open = false
          keep()
        }}
      }
      if (mode === 'session') {
        const playing = session.view().playing
        session.pause()
        const back = () => playing && resume()
        return draft.saved
          ? {title: 'End here?', text: 'Your week is already saved.', leave: 'End', stay: 'Keep resting', back, onLeave: () => drop()}
          : {title: 'Leave for now?', text: 'Your place and what you entered stay in this tab. Nothing is on your board yet.', leave: 'Leave', stay: 'Keep going', back, onLeave: () => {
            draft.open = false
            keep()
          }}
      }
      return {title: 'Leave without saving?', text: 'Your changes to this week will be dropped.', leave: 'Leave', stay: 'Keep editing', back() {}, onLeave: () => drop()}
    },
    key(event) {
      if (mode !== 'session' || !root().querySelector('.guiding')) return
      if (event.key === ' ' && event.target.tagName !== 'BUTTON') session.view().playing ? session.pause() : resume()
      else if (event.key === 'ArrowRight') session.skip()
      else if (event.key === 'ArrowLeft') session.replay()
      else return
      event.preventDefault()
    },
    // Close the sound and the timers. The draft stays unless it was finished or dropped.
    tearDown() {
      if (!alive) return
      leaveLookBack()
      if (begun) keep()
      alive = false
      begun = false
      off = {}
      session.stop()
      sound.close()
      stayAwake(false)
      document.removeEventListener('visibilitychange', onVisible)
      removeEventListener('pagehide', onHide)
      draft = null
      shown = ''
      paint = () => {}
    },
    forget() {
      drop('session')
      drop('edit')
    },
  }
}
