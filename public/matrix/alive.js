// How things move. Everything rests folded small; touch it and it springs open. All of it stays still
// for people who ask their device for less motion.
export const calm = matchMedia('(prefers-reduced-motion: reduce)')
export const BOUNCE = 'linear(0,0.028,0.098,0.193,0.299,0.407,0.511,0.607,0.691,0.765,0.826,0.876,0.917,0.948,0.972,0.989,1.002,1.01,1.015,1.017,1.018,1.018,1.016,1.015,1.013,1.011,1.009,1.007,1.006,1.004,1)'
export const SOFT = 'linear(0,0.025,0.087,0.171,0.267,0.365,0.46,0.549,0.63,0.702,0.763,0.816,0.86,0.896,0.925,0.947,0.965,0.979,0.989,0.996,1.001,1.005,1.007,1.008,1.008,1.008,1.007,1.007,1.006,1.005,1)'

export const buzz = pattern => { if (!calm.matches && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern) }
export function move(el, frames, options = {}) {
  if (!el || calm.matches) return null
  return el.animate(frames, {duration: 650, easing: BOUNCE, fill: 'backwards', ...options})
}
export const middle = el => {
  const r = el.getBoundingClientRect()
  return [r.left + r.width / 2, r.top + r.height / 2]
}

/* ---------- things that keep their place ---------- */

// Remember where everything marked data-flip is, let the page change, then spring each one from its old place.
export function keepPlaces(root, change) {
  if (calm.matches) return change()
  const was = new Map()
  for (const el of root.querySelectorAll('[data-flip]')) {
    const r = el.getBoundingClientRect()
    if (r.width) was.set(el.dataset.flip, r)
  }
  change()
  let fresh = 0
  for (const el of root.querySelectorAll('[data-flip]')) {
    const now = el.getBoundingClientRect()
    if (!now.width) continue
    const old = was.get(el.dataset.flip)
    if (!old) {
      if (was.size) move(el, [{transform: 'scale(.2)', opacity: 0}, {transform: 'none', opacity: 1}], {delay: Math.min(fresh++, 8) * 40})
      continue
    }
    const [x, y] = [old.left - now.left, old.top - now.top]
    if (Math.abs(x) + Math.abs(y) > 3) move(el, [{transform: `translate(${x}px,${y}px)`, zIndex: 5}, {transform: 'none', zIndex: 5}], {easing: SOFT, duration: 700})
  }
}

// Children arrive one after another.
export function arrive(nodes, {from = 'translateY(46px) scale(.9)', step = 45, delay = 0} = {}) {
  ;[...nodes].slice(0, 24).forEach((el, i) => move(el, [{transform: from, opacity: 0}, {transform: 'none', opacity: 1}], {delay: delay + i * step, duration: 800}))
}

/* ---------- numbers that roll ---------- */

export function roll(el, value) {
  const next = String(value)
  if (el.dataset.now === next) return
  const up = Number(next) > Number(el.dataset.now)
  const first = el.dataset.now === undefined
  el.dataset.now = next
  const digit = document.createElement('span')
  digit.textContent = next
  el.replaceChildren(digit)
  if (!first) move(digit, [{transform: `translateY(${up ? 90 : -90}%) scale(.6)`, opacity: 0}, {transform: 'none', opacity: 1}])
}

/* ---------- lettering that stretches toward you ---------- */

const WIDTHS = [62, 125] // how narrow and how wide the lettering goes
export function stretchy(el) {
  let letters = []
  let base = 100
  let pointer = null
  let raf = 0
  let lift = 0 // extra width on arrival, settling to none
  const set = (letter, width) => {
    letter.width = width
    letter.el.style.fontStretch = `${width.toFixed(1)}%`
    letter.el.style.fontWeight = String(Math.round(640 + Math.max(0, width - base) * 3))
  }
  // Fill the line: first the size, within reason, then the widest setting that still fits.
  function fit() {
    if (!letters.length) return
    const room = el.clientWidth
    const total = () => letters.reduce((sum, l) => sum + l.el.offsetWidth + 0.5, 0) // whole pixels, so allow for rounding; unlike a rect, not fooled by the page's entrance
    el.style.fontSize = ''
    for (const l of letters) set(l, 112)
    const size = parseFloat(getComputedStyle(el).fontSize) * Math.max(0.8, Math.min(1.15, room / (total() || room)))
    el.style.fontSize = `${size.toFixed(1)}px`
    let [low, high] = WIDTHS
    for (let i = 0; i < 7; i++) {
      base = (low + high) / 2
      for (const l of letters) set(l, base)
      if (total() > room - 2) high = base
      else low = base
    }
    base = low
    for (const l of letters) set(l, base)
  }
  function frame() {
    raf = 0
    const places = letters.map(l => middle(l.el))
    const pull = letters.map((l, i) => (pointer ? 74 * Math.exp(-(((pointer[0] - places[i][0]) / 62) ** 2) - ((pointer[1] - places[i][1]) / 110) ** 2) : 0)
      + lift * Math.sin(performance.now() / 90 - i * 0.7))
    const mean = pull.reduce((a, b) => a + b, 0) / letters.length
    let moving = lift > 0.4
    lift *= 0.965
    letters.forEach((l, i) => {
      const want = Math.max(WIDTHS[0], Math.min(WIDTHS[1], base + pull[i] - mean))
      const now = l.width + (want - l.width) * 0.2
      if (Math.abs(want - now) > 0.25) moving = true
      set(l, now)
    })
    if (moving) raf = requestAnimationFrame(frame)
    else if (!pointer) for (const l of letters) set(l, base)
  }
  const wake = () => { if (!raf && !calm.matches) raf = requestAnimationFrame(frame) }
  addEventListener('pointermove', event => {
    const r = el.getBoundingClientRect()
    const near = event.clientY > r.top - 130 && event.clientY < r.bottom + 130
    if (near) pointer = [event.clientX, event.clientY]
    else if (pointer) pointer = null
    else return
    wake()
  }, {passive: true})
  const leave = () => {
    pointer = null
    wake()
  }
  addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') leave() })
  document.documentElement.addEventListener('pointerleave', leave)
  new ResizeObserver(() => fit()).observe(el)
  // The real letters are announced a moment before they are laid out.
  document.fonts?.addEventListener('loadingdone', () => requestAnimationFrame(() => requestAnimationFrame(fit)))
  return {
    write(word) {
      if (el.getAttribute('aria-label') === word) return
      el.setAttribute('aria-label', word)
      letters = [...word].map(char => {
        const span = document.createElement('span')
        span.textContent = char
        span.ariaHidden = 'true'
        return {el: span, width: 100}
      })
      el.replaceChildren(...letters.map(l => l.el))
      fit()
      this.enter()
    },
    enter(delay = 0) {
      letters.forEach((l, i) => move(l.el, [{transform: 'translateY(110%) scaleY(2.2)', opacity: 0}, {transform: 'none', opacity: 1}], {delay: delay + i * 40, duration: 900}))
    },
    wave() {
      lift = 34
      wake()
    },
  }
}

/* ---------- light ---------- */

export function createLight(canvas) {
  const ctx = canvas.getContext('2d')
  let streaks = []
  let raf = 0
  let last = 0
  const size = () => {
    const k = Math.min(devicePixelRatio || 1, 2)
    canvas.width = innerWidth * k
    canvas.height = innerHeight * k
    ctx.setTransform(k, 0, 0, k, 0, 0)
  }
  size()
  addEventListener('resize', size)
  // One clean line, thin behind and bright in front.
  function draw({from, to, bend, color, t}) {
    const at = q => {
      const e = q * q * (3 - 2 * q)
      const arch = Math.sin(q * Math.PI)
      return [from[0] + (to[0] - from[0]) * e + arch * bend, from[1] + (to[1] - from[1]) * e - arch * 60]
    }
    const [tail, parts] = [0.34, 26]
    ctx.strokeStyle = ctx.shadowColor = color
    for (let i = 0; i < parts; i++) {
      const near = i / parts
      ctx.globalAlpha = near ** 1.5
      ctx.lineWidth = 0.6 + near * 5
      ctx.beginPath()
      ctx.moveTo(...at(Math.max(0, t - tail + near * tail)))
      ctx.lineTo(...at(Math.max(0, t - tail + (near + 1 / parts) * tail)))
      ctx.stroke()
    }
  }
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016)
    last = now
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    ctx.lineCap = 'round'
    ctx.shadowBlur = 12
    streaks = streaks.filter(s => {
      s.t = Math.min(1, s.t + dt / 0.8)
      if (s.t < 1) draw(s)
      else s.land?.()
      return s.t < 1
    })
    raf = streaks.length ? requestAnimationFrame(frame) : 0
  }
  return {
    // Light leaves one place and lands in another.
    fly(from, to, land) {
      if (calm.matches) return land?.()
      const color = getComputedStyle(document.documentElement).getPropertyValue('--hot-lit')
      streaks.push({from, to, land, color, t: 0, bend: to[0] > from[0] ? -70 : 70})
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    },
  }
}

/* ---------- a press goes in, on anything you can press ---------- */

export function pressable() {
  document.addEventListener('pointerdown', event => {
    const el = event.target.closest('button, .press, summary, a.btn')
    if (!el || el.disabled || calm.matches || el.closest('.playing, .guiding')) return
    if (!el.offsetWidth || el.offsetWidth > 700) return
    el.animate([{scale: '1'}, {scale: '.96'}], {duration: 90, easing: 'ease-out', fill: 'forwards', id: 'press'})
    const up = () => {
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      for (const a of el.getAnimations()) if (a.id === 'press') a.cancel()
      if (el.isConnected) el.animate([{scale: '.97'}, {scale: '1'}], {duration: 360, easing: BOUNCE})
    }
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  })
}
