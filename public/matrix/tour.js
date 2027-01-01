// The demo: four welcome slides, then a spotlight tour of the real page.
// It only looks. The app is inert while it runs, and nothing here reads or writes the store.

import {arrive, calm, move} from './alive.js'
import {GLYPHS} from './glyphs.js'

const SEEN = 'daily-matrix-demo-seen-2' // the second look; everyone gets shown around once more
const phone = matchMedia('(max-width: 860px)')

const el = (html) => {
  const box = document.createElement('div')
  box.innerHTML = html.trim() // only the fixed text in this file, never user data
  return box.firstElementChild
}

const draw = name => `<svg class="glyph g-${name}" viewBox="0 0 48 48">${GLYPHS[name]}</svg>`

// Sample content lives in these pictures only.
const SLIDES = [
  {
    title: 'Everything rests small. Touch it and it opens.',
    body: 'Your whole life on one screen. Touch something and it answers.',
    art: '<div class="show-word"><span>o</span><span>p</span><span>e</span><span>n</span></div>',
  },
  {
    title: 'Four groups, one to protect.',
    body: 'Add a task and it lands where its date and importance say. Hold one and carry it to change your mind.',
    art: '<div class="show-four"><i></i><i></i><i></i><i></i></div>',
  },
  {
    title: 'Seven days close the ring.',
    body: 'Tap a habit when you keep it. A segment lights for each day in a row.',
    art: `<div class="show-row">${draw('habits')}${draw('habits')}${draw('habits')}</div>`,
  },
  {
    title: 'Every knob is a door.',
    body: 'Ideas, goals, roles, vision and more. Throw them around, then tap one to walk in. The big one plans your week.',
    art: `<div class="show-row stones">${draw('ideas')}${draw('goals')}${draw('vision')}${draw('bucket')}</div>`,
  },
]

const STEPS = [
  {at: ['#sentence'], title: 'Your day in one line', text: 'What needs doing now, everything still open, and the habits left today. Each one is a button.'},
  {at: ['#add'], title: 'Add anything', text: 'Type it, then say if it is a task, an idea or a someday. For a task, pick a day and watch which group lights up.'},
  {at: ['.q[data-q="2"]'], group: 2, title: 'Schedule is the one to protect', text: 'Important, not urgent yet. Anything overdue or due within 2 days is urgent, so tasks move from here into Do now on their own.'},
  {at: ['.q[data-q="2"] .task', '#matrix'], group: 2, title: 'Open a task, or carry it',
    text: 'Tap the circle when it is done. Tap the words to change its day, role or importance. Hold and drag it to another group.',
    empty: 'Your tasks will appear in these four groups. Tap one to change its day, role or importance, or drag it to another group. Add one to begin.'},
  {at: ['#pick'], title: 'Can’t decide?', text: 'Roll the die. It picks from Do now first, then Schedule.'},
  {at: ['#today-habits'], title: 'Today’s habits', text: 'Tap to keep one. The number is your streak, and the ring fills with it.'},
  {at: ['#stones'], title: 'Everything else', text: 'Each knob opens a room: ideas, habits, priorities, roles, goals, your mission, your wins, your vision board and your bucket list.'},
  {at: ['#plan-btn'], title: 'Plan from here', text: 'Tap it to plan your week, in ten minutes or a full session, or your month, quarter or year. The ring around it fills as you finish today.'},
]

export function createDemo({openGroup, closeAll, writeSomething, cover = () => {}}) {
  const app = document.getElementById('app')
  let root = null // whatever the demo is showing now
  let stop = () => {}
  let opener = null
  const live = el('<div class="sr" aria-live="polite"></div>')
  document.body.append(live)

  const seen = () => { try { return localStorage.getItem(SEEN) === '1' } catch { return false } }
  const remember = () => { try { localStorage.setItem(SEEN, '1') } catch {} }

  function mount(node) {
    stop()
    root?.remove()
    closeAll()
    root = node
    app.inert = true
    document.body.append(node)
    cover(node.classList.contains('slides'))
  }

  function close() {
    stop()
    stop = () => {}
    root?.remove()
    root = null
    app.inert = false
    cover(false)
    live.textContent = ''
    remember()
    opener?.focus({preventScroll: true})
  }

  // Keep Tab inside the dialog and handle arrows and Escape.
  function keys(node, {next, back}) {
    const onKey = event => {
      if (event.key === 'Escape') close()
      else if (event.key === 'ArrowRight') next()
      else if (event.key === 'ArrowLeft') back()
      else if (event.key === 'Tab') {
        const stops = [...node.querySelectorAll('button:not(:disabled):not([hidden])')]
        const i = stops.indexOf(document.activeElement)
        stops[(i + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus()
      } else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }

  /* ---- slides ---- */
  function openSlides() {
    const node = el(`<div class="slides" role="dialog" aria-modal="true" aria-label="Welcome to Daily Matrix">
      <button type="button" class="btn quiet skip">Skip</button>
      <div class="track" tabindex="-1">${SLIDES.map((s, i) => `<section class="slide s${i + 1}" aria-label="${i + 1} of ${SLIDES.length}"><div class="art" aria-hidden="true">${s.art}</div><h2>${s.title}</h2><p>${s.body}</p></section>`).join('')}</div>
      <div class="controls"><div class="pips">${SLIDES.map((s, i) => `<button type="button" aria-label="Slide ${i + 1}"></button>`).join('')}</div>
        <div class="row"><button type="button" class="btn quiet back">Back</button><button type="button" class="btn next">Next</button></div></div>
    </div>`)
    mount(node)
    const $ = s => node.querySelector(s)
    const track = $('.track')
    const pips = [...node.querySelectorAll('.pips button')]
    const last = SLIDES.length - 1
    let at = -1
    const settle = i => {
      if (i === at) return
      at = i
      node.dataset.at = String(i + 1)
      const slide = track.children[i]
      move(slide.querySelector('h2'), [{fontStretch: '50%'}, {fontStretch: '112%'}], {duration: 1000})
      arrive(slide.querySelector('.art').firstElementChild.children, {from: 'translateY(-90px) rotate(-30deg) scale(.5)', step: 80})
      pips.forEach((pip, n) => pip.setAttribute('aria-current', String(n === i)))
      ;[...track.children].forEach((slide, n) => { slide.ariaHidden = String(n !== i) })
      $('.next').textContent = i === last ? 'Show me around' : 'Next'
      $('.back').disabled = i === 0
      $('.skip').textContent = i === last ? 'Skip, let me in' : 'Skip'
      live.textContent = `${SLIDES[i].title} ${SLIDES[i].body}`
    }
    let aim = 0
    const go = i => {
      aim = Math.max(0, Math.min(last, i))
      settle(aim)
      track.scrollTo({left: aim * track.clientWidth, behavior: calm.matches ? 'instant' : 'smooth'})
    }
    let still
    track.addEventListener('scroll', () => { // a swipe moved the track
      clearTimeout(still)
      still = setTimeout(() => {
        if (!track.isConnected) return // the slides closed while it was still gliding
        aim = Math.round(track.scrollLeft / track.clientWidth)
        settle(aim)
      }, 90)
    }, {passive: true})
    const next = () => (aim === last ? openTour() : go(aim + 1))
    const refit = () => { track.scrollLeft = aim * track.clientWidth }
    $('.next').onclick = next
    $('.back').onclick = () => go(aim - 1)
    $('.skip').onclick = close
    pips.forEach((pip, i) => { pip.onclick = () => go(i) })
    addEventListener('resize', refit)
    const unkey = keys(node, {next: () => aim < last && go(aim + 1), back: () => go(aim - 1)})
    stop = () => {
      unkey()
      removeEventListener('resize', refit)
      clearTimeout(still)
    }
    settle(0)
    $('.next').focus()
  }

  /* ---- spotlight ---- */
  function openTour() {
    remember()
    const node = el(`<div class="tour"><div class="veil"></div><div class="ring"></div>
      <div class="tip" role="dialog" aria-modal="true" aria-labelledby="tip-title" aria-describedby="tip-text">
        <p class="count"></p><h3 id="tip-title"></h3><p id="tip-text"></p>
        <div class="row"><button type="button" class="btn quiet skip">Skip tour</button><button type="button" class="btn quiet back">Back</button><button type="button" class="btn next">Next</button></div>
      </div></div>`)
    mount(node)
    const $ = s => node.querySelector(s)
    const [veil, ring, tip] = ['.veil', '.ring', '.tip'].map($)
    let at = 0
    let hole = null // where the light is, in page coordinates, so scrolling never makes it lag
    let raf = 0
    let before = 0

    const shown = node => node && node.getClientRects().length > 0
    function targets(step) {
      const found = step.at.map(s => [...document.querySelectorAll(s)].find(shown)).filter(Boolean)
      return step.union ? found : found.slice(0, 1)
    }
    function box(step) {
      const rects = targets(step).map(n => n.getBoundingClientRect())
      const pad = phone.matches ? 6 : 12
      const left = Math.max(5, Math.min(...rects.map(r => r.left)) - pad)
      const right = Math.min(innerWidth - 5, Math.max(...rects.map(r => r.right)) + pad)
      const top = Math.min(...rects.map(r => r.top)) - pad
      return {x: left, y: top + scrollY, w: right - left, h: Math.max(...rects.map(r => r.bottom)) + pad - top}
    }

    function place(rect) {
      const {offsetWidth: w, offsetHeight: tall} = tip
      if (phone.matches) {
        tip.style.translate = `${(innerWidth - w) / 2}px ${innerHeight - tall - 12}px`
        return
      }
      const top = rect.y - scrollY
      const under = top + rect.h + 16
      const y = under + tall < innerHeight - 12 ? under : top - tall - 16 > 12 ? top - tall - 16 : innerHeight - tall - 22
      const x = Math.max(16, Math.min(innerWidth - w - 16, rect.x + rect.w / 2 - w / 2))
      tip.style.translate = `${x}px ${Math.max(12, y)}px`
    }

    function frame(time) {
      raf = requestAnimationFrame(frame)
      const goal = box(STEPS[at])
      const ease = calm.matches || !hole ? 1 : 1 - Math.exp(-Math.min(0.05, (time - before) / 1000) * 11)
      before = time
      hole ??= {...goal}
      for (const k of 'xywh') hole[k] += (goal[k] - hole[k]) * ease
      const {x, w, h} = hole
      const y = hole.y - scrollY
      const r = Math.min(34, w / 2, h / 2)
      // Outer rectangle, then a rounded one; "evenodd" leaves the second clear.
      veil.style.clipPath = `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z")`
      Object.assign(ring.style, {transform: `translate(${x}px, ${y}px)`, width: `${w}px`, height: `${h}px`})
      place(goal)
    }

    function show(i) {
      at = i
      const step = STEPS[i]
      if (step.group) openGroup(step.group)
      move(tip, [{scale: '.86', rotate: '-3deg'}, {scale: '1', rotate: '0deg'}])
      $('.count').textContent = `${i + 1} of ${STEPS.length}`
      $('#tip-title').textContent = step.title
      $('#tip-text').textContent = step.empty && !document.querySelector('.q[data-q="2"] .task') ? step.empty : step.text
      $('.back').disabled = i === 0
      $('.next').textContent = i === STEPS.length - 1 ? 'Finish' : 'Next'
      live.textContent = `Step ${i + 1} of ${STEPS.length}: ${step.title}`
      const goal = box(step)
      const room = innerHeight - tip.offsetHeight - 48
      const top = goal.h < room ? goal.y - (room - goal.h) / 2 - 12 : goal.y - 20
      scrollTo({top, behavior: calm.matches ? 'instant' : 'smooth'})
      ring.classList.remove('pulse')
      void ring.offsetWidth // restart the one pulse
      ring.classList.add('pulse')
      $('.next').focus({preventScroll: true})
    }

    const next = () => (at === STEPS.length - 1 ? finish() : show(at + 1))
    const back = () => at > 0 && show(at - 1)
    $('.next').onclick = next
    $('.back').onclick = back
    $('.skip').onclick = close
    const unkey = keys(node, {next, back})
    stop = () => {
      cancelAnimationFrame(raf)
      unkey()
    }
    show(0)
    tip.style.transition = 'none' // appear in place; glide only between steps
    raf = requestAnimationFrame(time => {
      frame(time)
      void tip.offsetWidth
      tip.style.transition = ''
    })
  }

  function finish() {
    const node = el(`<div class="tour done"><div class="veil"></div><div class="tip" role="dialog" aria-modal="true" aria-labelledby="done-title">
      <h3 id="done-title">You're in. Capture one thing.</h3><p>It can be small. Settings plays this again, and changes the colors.</p>
      <div class="row"><button type="button" class="btn quiet skip">Close</button><button type="button" class="btn next">Write it down</button></div></div></div>`)
    mount(node)
    scrollTo({top: 0, behavior: calm.matches ? 'instant' : 'smooth'})
    live.textContent = "You're in. Capture one thing."
    node.querySelector('.skip').onclick = close
    node.querySelector('.next').onclick = () => {
      close()
      writeSomething()
    }
    stop = keys(node, {next() {}, back() {}})
    node.querySelector('.next').focus({preventScroll: true})
  }

  function open(from = null) {
    opener = from // focus goes back here; Safari does not focus a tapped button by itself
    openSlides()
  }

  return {open, active: () => !!root, firstRun: () => { if (!seen()) open() }}
}
