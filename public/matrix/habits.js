// Habits beyond the one-tap row: a week of cells, the schedule editor, the morning check and last week's count.
// Every number comes from logic.js and sleep.js. This file only shows it and writes down what was tapped.
import {
  addDays, asRule, formatShort, inEffect, isoDay, morningCheck, nextMark, parseDay, ruleLabel, ruleOn, sameText, setMark, weekKey,
} from './logic.js'
import {jsonEq} from './merge.js'
import {
  averageHours, bedtimeHabit, deadlineLabel, deadlineOn, goalNow, goalStats, hoursOn, parseHours, setHours, sleepGoals, tonight,
} from './sleep.js'
import {weekLabel, weekRecap} from './week.js'

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const CHECK = 'M5 12.8 10 17.500 19.500 7'
const CROSS = 'M6.500 6.500 17.500 17.500 M17.500 6.500 6.500 17.500'
// 8 PM to 3:45 AM, on the clock of the evening it belongs to.
const TIMES = Array.from({length: 32}, (_, i) => `${20 + (i >> 2)}:${String(i % 4 * 15).padStart(2, '0')}`)
const LOGS = [['', 'That day'], ['confirm', 'That day, and ask again next morning'], ['next', 'Only the next morning']]

const long = iso => parseDay(iso).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})
const weekday = (iso, style = 'short') => parseDay(iso).toLocaleDateString('en-US', {weekday: style})
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const capital = text => text.charAt(0).toUpperCase() + text.slice(1)
const names = days => days.map(d => weekday(typeof d === 'string' ? d : d.iso)).join(', ')
const DAY_MS = 86_400_000

export function createHabits({h, button, icon, paint, change, getStore, clock, move}) {
  const find = id => getStore().habits.find(habit => habit.id === id)
  const choices = (label, list, value, set, key) => h('div', {class: 'choices', role: 'group', 'aria-label': label}, h('span', {class: 'asks'}, label),
    list.map(([own, text]) => button('choice', text, () => set(own), {'aria-pressed': String(own === value), 'data-k': `${key}:${own}`})))
  const press = (label, on, tap, props) => button('choice', label, tap, {'aria-pressed': String(on), ...props})

  // Leaving a text field saves it in the middle of the next tap. Rebuilding the buttons then would swallow that tap,
  // so while this is set a redraw only updates the numbers.
  let leaving = false
  function quietly(edit) {
    leaving = true
    change(edit)
    leaving = false
  }

  /* ---- a week of cells: the Habits room and last week's count draw the same ones ---- */
  function cells(habit, days, tap) {
    const {today} = clock()
    return days.map(({iso, rule, due, open, mark}) => {
      const off = rule.every === 'days' && !due
      const says = [mark === false && 'missed', off && 'not scheduled', !open && rule.log === 'next' && iso === today && 'asked in the morning'].filter(Boolean)
      return button(['cell', mark && 'on', mark === false && 'missed', off && 'off', iso === today && 'today', !open && 'future'].filter(Boolean).join(' '),
        mark ? icon(CHECK) : mark === false ? icon(CROSS) : '', event => tap(habit, iso, nextMark(rule, mark), event.currentTarget),
        {'aria-label': [habit.name, formatShort(parseDay(iso)), ...says].join(', '), 'aria-pressed': String(!!mark), disabled: !open, 'data-k': `${habit.id}:${iso}`})
    })
  }

  // One box for the hours slept on one night. It writes when you leave it.
  function hoursBox(iso, label, key) {
    const saved = hoursOn(getStore(), iso)
    const box = h('input', {type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '–', 'aria-label': label, 'data-k': `${key}:${iso}`, maxLength: 5})
    box.value = saved ?? ''
    box.addEventListener('change', () => {
      const hours = parseHours(box.value)
      const wrong = !!box.value.trim() && hours === null
      box.setAttribute('aria-invalid', String(wrong))
      if (wrong) return
      box.value = hours ?? ''
      if (hours !== hoursOn(getStore(), iso)) quietly(() => setHours(getStore(), iso, hours))
    })
    return box
  }

  /* ---- how last week went ---- */
  function drawRecap(box, week) {
    const recap = weekRecap(getStore(), week, clock())
    const {sleep} = recap
    const goal = sleep && goalNow(sleep.habit, clock().night)
    const sums = sleep ? [sleep.nights ? `${sleep.average} average` : 'None', `${count(sleep.nights, 'night')} recorded${goal?.hours ? `, aiming for ${goal.hours}` : ''}.`] : []
    if (leaving) return box.querySelectorAll('[data-sum]').forEach((el, i) => { el.textContent = sums[i] })
    if (!recap.rows.length) return paint(box, h('p', {class: 'hint'}, 'No habits yet. Add some in the Habits room to see them counted here.'))
    const tap = (habit, iso, mark) => change(() => setMark(getStore(), habit.id, iso, mark))
    const row = ({habit, weekly, days, kept, target, short, missed, blank}) => {
      const about = [missed.length && `Missed ${names(missed)}.`, blank.length && `Not logged ${names(blank)}.`].filter(Boolean).join(' ')
      return h('li', {class: `habit${short ? ' short' : ''}`, 'data-habit': habit.id},
        h('div', {class: 'hn'}, h('span', {}, habit.name), h('b', {}, `${kept} of ${target}`)),
        h('p', {class: 'gaps'}, weekly ? (short ? `${short} short of the goal.` : 'Goal met.') : about || 'Nothing missing.'),
        cells(habit, days, tap))
    }
    paint(box,
      h('div', {class: 'habit days', 'aria-hidden': 'true'}, recap.rows[0].days.map(d => h('span', {}, weekday(d.iso).slice(0, 2)))),
      h('ul', {class: 'recap-rows'}, recap.rows.map(row),
        sleep && h('li', {class: 'habit'},
          h('div', {class: 'hn'}, h('span', {}, 'Hours slept'), h('b', {'data-sum': true}, sums[0])),
          h('p', {class: 'gaps', 'data-sum': true}, sums[1]),
          recap.rows[0].days.map(d => (d.iso <= clock().night ? hoursBox(d.iso, `Hours slept, ${formatShort(parseDay(d.iso))}`, 'recap') : h('span'))))),
      sleep?.twice.length > 0 && h('p', {class: 'flag'}, `Missed the night after a miss: ${names(sleep.twice)}.`))
  }

  /* ---- the morning check ---- */
  let night = '' // the evening being asked about, while the card is open
  let opener = null
  const sheet = h('div', {id: 'night', hidden: true, onclick: event => { if (event.target === sheet) closeNight() }})
  const card = h('div', {class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'night-title', tabindex: '-1'})
  sheet.append(card)
  document.body.append(sheet)

  function openNight(iso = clock().night, from = document.activeElement) {
    night = iso
    opener = from?.dataset?.k ?? ''
    sheet.hidden = false
    document.getElementById('app').inert = true
    drawNight()
    move(card, [{translate: '0 40px', opacity: 0}, {translate: '0 0', opacity: 1}], {duration: 320})
    card.focus({preventScroll: true})
  }
  function closeNight() {
    if (!night) return
    if (card.contains(document.activeElement)) document.activeElement.blur() // hours still being typed are kept
    night = ''
    sheet.hidden = true
    card.replaceChildren()
    document.getElementById('app').inert = false
    ;[...document.querySelectorAll('[data-k]')].find(el => el.dataset.k === opener)?.focus({preventScroll: true})
  }
  function drawNight() {
    if (!night) return
    const iso = night
    const store = getStore()
    const now = clock()
    const last = iso === now.night
    const bed = bedtimeHabit(store)
    if (leaving) return card.querySelector('.night-count')?.replaceChildren(...sleepLines(store, bed, now))
    const asks = morningCheck(store, iso, now)
    const step = n => {
      if (card.contains(document.activeElement)) document.activeElement.blur()
      night = isoDay(addDays(parseDay(iso), n))
      drawNight()
      card.focus({preventScroll: true})
    }
    paint(card,
      h('div', {class: 'card-top'},
        h('h2', {id: 'night-title'}, last ? 'Last night' : `${weekday(iso, 'long')} night`),
        button('ball', '‹', () => step(-1), {'aria-label': 'The night before'}),
        button('ball', '›', () => step(1), {'aria-label': 'The next night', disabled: last}),
        button('ball', '✕', closeNight, {'aria-label': 'Close'})),
      h('p', {class: 'why'}, `Saved under ${parseDay(iso).toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric'})}.`),
      asks.map(({habit, mark}) => {
        const by = habit === bed && deadlineLabel(deadlineOn(habit, iso))
        return choices(by ? `${habit.name}, by ${by}` : habit.name, [[true, habit === bed ? 'On time' : 'Kept'], [false, 'Missed'], [null, 'Not logged']], mark,
          own => change(() => setMark(getStore(), habit.id, iso, own)), `night:${habit.id}`)
      }),
      !asks.length && h('p', {}, 'Nothing was due for a morning check that day.'),
      bed && h('label', {class: 'hours'}, h('span', {}, 'Hours slept, if you know'), hoursBox(iso, 'Hours slept', 'night')),
      bed && h('div', {class: 'night-count'}, sleepLines(store, bed, now)),
      button('btn big', 'Done', closeNight, {'data-k': 'night:done'}))
  }
  document.addEventListener('keydown', event => {
    if (!night) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      return closeNight()
    }
    if (event.key !== 'Tab') return
    const stops = [...card.querySelectorAll('button:not(:disabled), input')]
    const edge = event.shiftKey ? stops[0] : stops.at(-1)
    if (document.activeElement !== edge && document.activeElement !== card) return
    event.preventDefault()
    ;(event.shiftKey ? stops.at(-1) : stops[0]).focus()
  }, true)

  /* ---- the count toward the goal ---- */
  function goalLines(store, habit, goal, now) {
    const s = goalStats(store, habit, goal, now.night)
    const span = `${formatShort(parseDay(goal.from))} – ${long(goal.to)}`
    const {average, nights, first} = s.sleep
    return [
      h('p', {class: 'big-count'}, h('b', {}, `${s.kept} of ${goal.nights}`), ` nights on time, ${span}`),
      h('p', {}, s.begun
        ? `${s.elapsed} of ${s.total} nights are over: ${s.kept} on time, ${s.missed} missed, ${s.blank} not logged.${s.met ? ' Goal met.' : s.reachable ? '' : ' The goal is out of reach now.'}`
        : `The count starts ${long(goal.from)} and runs ${s.total} nights.`),
      h('p', {}, `${nights ? `${average} hours of sleep on average, from ${count(nights, 'night')} with hours recorded${s.begun ? '' : ` since ${formatShort(parseDay(first))}`}` : 'No hours of sleep recorded yet'}${goal.hours ? `. The aim is ${goal.hours}` : ''}.`),
    ]
  }
  function sleepLines(store, habit, now) {
    const goal = goalNow(habit, now.night)
    if (goal) return goalLines(store, habit, goal, now)
    const {nights, average} = averageHours(store, '', now.night)
    return nights ? [h('p', {}, `${average} hours of sleep on average, from ${count(nights, 'night')} with hours recorded.`)] : []
  }
  // The panel under the grid, with any goals that are already behind you.
  function sleepPanel() {
    const store = getStore()
    const habit = bedtimeHabit(store)
    if (!habit) return null
    const now = clock()
    const goal = goalNow(habit, now.night)
    const {deadline} = tonight(store, now)
    return h('section', {class: 'night-panel', 'aria-label': 'Nights'}, h('h3', {}, habit.name),
      sleepLines(store, habit, now),
      deadline && h('p', {}, `Tonight’s deadline is ${deadline}.`),
      sleepGoals(habit).filter(g => g.from < (goal?.from ?? '')).reverse().map(g => {
        const s = goalStats(store, habit, g, now.night)
        return h('p', {class: 'hint'}, `Before that: ${s.kept} of ${g.nights} nights, ${formatShort(parseDay(g.from))} – ${long(g.to)}.`)
      }),
      h('div', {class: 'row'}, button('btn quiet', 'Log a night', event => openNight(undefined, event.currentTarget), {'data-k': 'night-open'})))
  }
  // After a confirmed miss, tonight's deadline comes to the front of the board.
  function tonightFlag() {
    const now = tonight(getStore(), clock())
    if (!now?.run) return null
    return h('p', {class: 'flag', id: 'tonight'}, `${now.run > 1 ? `${now.run} nights missed in a row` : 'Missed last night'}. ${now.deadline ? `Lights out by ${now.deadline} tonight.` : 'Be on time tonight.'}`)
  }

  /* ---- one habit's schedule ---- */
  function scheduleLabel(habit) {
    const {today} = clock()
    const rule = ruleOn(habit, today)
    const coming = Object.keys(habit.schedule ?? {}).filter(from => from > today).sort()[0]
    return [ruleLabel(rule), rule.log === 'next' && 'asked next morning', coming && `changes ${formatShort(parseDay(coming))}`].filter(Boolean).join(', ')
  }

  function editSchedule(id, place, done) {
    const {today} = clock()
    const habit = structuredClone(find(id))
    const state = {
      name: habit.name, noun: habit.noun ?? '', from: today, rule: {days: [1, 2, 3, 4, 5], times: 3, log: '', ...ruleOn(habit, today)}, schedule: {...habit.schedule},
      sleep: !!habit.sleep, deadlines: Object.entries(habit.sleep?.deadlines ?? {}).sort().map(([from, time]) => ({from, time})), goals: sleepGoals(habit).map(goal => ({...goal})),
    }
    const box = h('div', {class: 'editor habit-editor', role: 'group', 'aria-label': `Schedule for ${habit.name}`})
    const error = h('p', {class: 'err', role: 'alert'})
    const field = (type, label, value, set, props = {}) => {
      const el = h('input', {type, 'aria-label': label, autocomplete: 'off', ...props})
      el.value = value ?? ''
      el.addEventListener('input', () => set(el.value))
      return el
    }
    const lined = (text, el, hint) => h('label', {class: 'field'}, h('span', {}, text), el, typeof hint === 'string' ? h('small', {}, hint) : hint)
    // Typing a date one part at a time reports a new date for each key, so dates never redraw the form.
    const starts = h('small')
    const sayStart = () => {
      starts.textContent = state.rule.every === 'week' && state.from
        ? `A weekly goal counts whole weeks, beginning with ${weekLabel(weekKey(parseDay(state.from)))}.` : 'Days before this keep the rule they had.'
    }
    const set = values => {
      Object.assign(state, values)
      draw()
    }
    const setRule = values => set({rule: {...state.rule, ...values}})
    const remove = (list, item, label) => button('icon', '✕', () => {
      list.splice(list.indexOf(item), 1)
      draw()
    }, {'aria-label': label})

    function draw() {
      const {rule} = state
      const owner = bedtimeHabit(getStore())
      const mayTrack = rule.every !== 'week' && rule.log === 'next' && (!owner || owner.id === id)
      const past = Object.keys(state.schedule).sort()
      sayStart()
      paint(box,
        h('div', {class: 'field-pair'},
          lined('Name', field('text', 'Name', state.name, v => { state.name = v }, {maxLength: 80, 'data-k': 'edit:name'})),
          lined('Word for counting', field('text', 'Word for counting', state.noun, v => { state.noun = v }, {maxLength: 40, placeholder: 'like Runs, for “1 of 2 runs”', 'data-k': 'edit:noun'}),
            'Habits with a word are listed in the weekly text you can copy.')),
        choices('How often', [['day', 'Every day'], ['days', 'Certain days'], ['week', 'Some days a week']], rule.every, every => setRule({every}), 'edit:every'),
        rule.every === 'days' && h('div', {class: 'choices week-days', role: 'group', 'aria-label': 'Which days'}, WEEKDAYS.map((name, d) => press(LETTERS[d], rule.days.includes(d),
          () => setRule({days: rule.days.includes(d) ? rule.days.filter(x => x !== d) : [...rule.days, d].sort()}), {'aria-label': name, 'data-k': `edit:day:${d}`}))),
        rule.every === 'week' && choices('Days a week', [1, 2, 3, 4, 5, 6, 7].map(n => [n, String(n)]), rule.times, times => setRule({times}), 'edit:times'),
        rule.every !== 'week' && choices('When you log it', LOGS, rule.log ?? '', log => setRule({log}), 'edit:log'),
        lined('Starting', field('date', 'Starting', state.from, v => {
          state.from = v
          sayStart()
        }, {'data-k': 'edit:from'}), starts),
        past.length > 0 && h('div', {class: 'field'}, h('span', {}, 'Rules so far'), h('ul', {class: 'rules'}, h('li', {}, h('span', {}, 'Before that: every day')), past.map(from => h('li', {},
          h('span', {}, `From ${long(from)}: ${ruleLabel(asRule(state.schedule[from])).replace('Every', 'every')}${{confirm: ', asked again next morning', next: ', logged the next morning'}[asRule(state.schedule[from]).log] ?? ''}`),
          button('icon', '✕', () => {
            delete state.schedule[from]
            draw()
          }, {'aria-label': `Remove the rule from ${long(from)}`}))))),
        mayTrack && h('label', {class: 'agree'}, h('input', {type: 'checkbox', checked: state.sleep, 'data-k': 'edit:sleep', onchange: event => {
          if (event.target.checked && !state.deadlines.length) state.deadlines.push({from: state.from, time: '22:30'})
          set({sleep: event.target.checked})
        }}), h('span', {}, 'This is my bedtime. Track deadlines, nights and hours slept.')),
        mayTrack && state.sleep && sleepFields(),
        error,
        h('div', {class: 'row'}, h('span', {class: 'hint'}, ''), button('btn ghost', 'Cancel', close), button('btn', 'Save', save, {'data-k': 'edit:save'})))
    }

    function sleepFields() {
      const later = (list, days) => { // the next one begins where the last one stops
        const last = list.at(-1)?.to || list.at(-1)?.from
        return last ? isoDay(addDays(parseDay(last), days)) : state.from
      }
      return [
        h('div', {class: 'field', role: 'group', 'aria-label': 'Deadlines'}, h('span', {}, 'Lights-out deadlines'),
          state.deadlines.map((line, i) => {
            const time = h('select', {'aria-label': `Deadline ${i + 1}`, 'data-k': `edit:time:${i}`, onchange: () => { line.time = time.value }},
              [...new Set([...TIMES, line.time])].map(t => h('option', {value: t}, capital(deadlineLabel(t)))))
            time.value = line.time
            return h('div', {class: 'line-row'}, h('span', {}, 'From'), field('date', `Deadline ${i + 1} starts`, line.from, v => { line.from = v }), time,
              remove(state.deadlines, line, `Remove deadline ${i + 1}`))
          }),
          button('btn quiet', 'Add a deadline', () => {
            state.deadlines.push({from: later(state.deadlines, 7), time: state.deadlines.at(-1)?.time ?? '22:30'})
            draw()
          }, {'data-k': 'edit:add-deadline'})),
        h('div', {class: 'field', role: 'group', 'aria-label': 'Goals'}, h('span', {}, 'Nights on time'),
          state.goals.map((line, i) => h('div', {class: 'line-row'},
            field('text', `Goal ${i + 1}, nights on time`, line.nights, v => { line.nights = v }, {inputmode: 'numeric', class: 'tiny'}), h('span', {}, 'nights, from'),
            field('date', `Goal ${i + 1} starts`, line.from, v => { line.from = v }), h('span', {}, 'through'),
            field('date', `Goal ${i + 1} ends`, line.to, v => { line.to = v }), h('span', {}, 'averaging'),
            field('text', `Goal ${i + 1}, hours of sleep`, line.hours, v => { line.hours = v }, {inputmode: 'decimal', class: 'tiny'}), h('span', {}, 'hours'),
            remove(state.goals, line, `Remove goal ${i + 1}`))),
          button('btn quiet', 'Add a goal', () => {
            state.goals.push({from: later(state.goals, 1), to: '', nights: '', hours: '8'})
            draw()
          }, {'data-k': 'edit:add-goal'})),
      ]
    }

    // The first thing wrong with it, or the finished settings.
    function finished() {
      const {rule, from} = state
      const name = state.name.trim()
      if (!name) return 'Give the habit a name.'
      if (getStore().habits.some(other => other.id !== id && sameText(other.name, name))) return 'Another habit already has that name.'
      if (rule.every === 'days' && !rule.days.length) return 'Choose at least one day.'
      if (!from) return 'Choose the day this starts.'
      const out = {name, noun: state.noun.trim(), schedule: {...state.schedule}}
      const wanted = asRule(rule)
      if (!jsonEq(wanted, asRule(inEffect(out.schedule, from)))) out.schedule[from] = wanted
      if (!state.sleep) return out
      if (wanted.log !== 'next') return {...out, sleep: habit.sleep} // out of sight here, so left alone
      const [deadlines, goals] = [{}, {}]
      for (const line of state.deadlines) {
        if (!line.from) return 'Give every deadline a starting day.'
        if (deadlines[line.from]) return `Two deadlines start on ${long(line.from)}.`
        deadlines[line.from] = line.time
      }
      let until = ''
      for (const line of [...state.goals].sort((a, b) => a.from.localeCompare(b.from))) {
        const [nights, hours] = [Number(line.nights), parseHours(String(line.hours ?? ''))]
        if (!line.from || !line.to || line.to < line.from) return 'Give every goal a first and a last night.'
        const total = Math.round((parseDay(line.to) - parseDay(line.from)) / DAY_MS) + 1
        if (total > 800) return 'A goal can cover two years at most.'
        if (!Number.isInteger(nights) || nights < 1 || nights > total) return `That goal covers ${count(total, 'night')}. Aim for 1 to ${total}.`
        if (!hours) return 'Give the hours of sleep as a number, like 7 or 7.5.'
        if (line.from <= until) return 'Two goals cover the same night.'
        until = line.to
        goals[line.from] = {to: line.to, nights, hours}
      }
      return {...out, sleep: {deadlines, goals}}
    }

    function close() {
      box.remove()
      done()
    }
    function save() {
      const out = finished()
      if (typeof out === 'string') {
        error.textContent = out
        return error.scrollIntoView({block: 'nearest'})
      }
      box.remove()
      change(() => {
        const target = find(id)
        if (!target) return
        Object.assign(target, {sleep: undefined}, out)
        for (const key of ['noun', 'sleep']) if (!target[key]) delete target[key]
        if (!Object.keys(target.schedule).length) delete target.schedule
      })
      done()
    }
    box.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target.matches('input:not([type=checkbox])')) {
        event.preventDefault()
        save()
      } else if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        close()
      }
    })
    draw()
    place(box)
    box.querySelector('input').focus()
  }

  return {
    cells, drawRecap, sleepPanel, tonightFlag, scheduleLabel, editSchedule, openNight, closeNight, quietly,
    asking: () => !!night,
    refresh: drawNight,
  }
}
