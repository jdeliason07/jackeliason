// The stones around the sun: round bodies that fall, bump, roll aside and can be thrown. Each is a real button.
import {calm} from './alive.js'

const GRAVITY = 2300
const STEP = 1 / 120 // seconds; a slow phone takes more steps per frame, so stones always fall at the same speed

export function createPile(host, {sunSize}) {
  let bodies = []
  let width = 0
  let height = 0
  let sun = {x: 0, y: 0, r: 0}
  let raf = 0
  let last = 0
  let owed = 0
  let quiet = 0
  let held = null
  let still = false

  // Place with `translate`, so a press or a bounce can scale the stone about its own middle.
  function put(b) {
    b.el.style.translate = `${(b.x - b.rest).toFixed(1)}px ${(b.y - b.rest).toFixed(1)}px`
    b.el.style.pointerEvents = b.y < 0 && Math.abs(b.vy) > 160 && b !== held?.body ? 'none' : '' // one falling past must not catch a tap
    b.el.style.transform = `rotate(${b.tilt.toFixed(1)}deg) scale(${(b.r / b.rest).toFixed(3)})`
  }

  function measure() {
    width = host.clientWidth
    height = host.clientHeight
    const r = sunSize() / 2
    sun = r ? {x: width / 2, y: height - r * 0.52, r: r * 1.13} : {x: width / 2, y: 1e5, r: 0} // a jar has no sun in it
    for (const b of bodies) {
      b.rest = b.el.offsetWidth / 2
      b.r = b.want = b.rest
    }
  }

  function step(dt) {
    let fastest = 0
    for (const b of bodies) {
      b.r += (b.want - b.r) * (1 - Math.exp(-dt * 14))
      if (b === held?.body) {
        b.vx = (held.x - b.x) * 16
        b.vy = (held.y - b.y) * 16
      } else b.vy += GRAVITY * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
    }
    for (let round = 0; round < 5; round++) {
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i]
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j]
          const [dx, dy] = [b.x - a.x, b.y - a.y]
          const gap = Math.hypot(dx, dy) || 0.01
          const over = a.r + b.r + 3 - gap
          if (over <= 0) continue
          const [nx, ny] = [dx / gap, dy / gap]
          const [wa, wb] = [a === held?.body ? 0 : 1, b === held?.body ? 0 : 1]
          const share = over / (wa + wb || 1)
          a.x -= nx * share * wa
          a.y -= ny * share * wa
          b.x += nx * share * wb
          b.y += ny * share * wb
          const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
          if (closing < 0) {
            const push = closing * (round ? 0.5 : 0.66)
            a.vx += push * nx * wa
            a.vy += push * ny * wa
            b.vx -= push * nx * wb
            b.vy -= push * ny * wb
          }
        }
        const [sx, sy] = [a.x - sun.x, a.y - sun.y]
        const far = Math.hypot(sx, sy) || 0.01
        if (far < a.r + sun.r) {
          const [nx, ny] = [sx / far, sy / far]
          a.x = sun.x + nx * (a.r + sun.r)
          a.y = sun.y + ny * (a.r + sun.r)
          const into = a.vx * nx + a.vy * ny
          if (into < 0) {
            a.vx -= into * 1.35 * nx
            a.vy -= into * 1.35 * ny
          }
          a.vx += Math.sign(sx || 1) * 9 // nobody rests on the sun for long
        }
        if (a.x < a.r) [a.x, a.vx] = [a.r, Math.abs(a.vx) * 0.5]
        if (a.x > width - a.r) [a.x, a.vx] = [width - a.r, -Math.abs(a.vx) * 0.5]
        if (a.y > height - a.r) {
          a.y = height - a.r
          a.vy = Math.abs(a.vy) > 60 ? -Math.abs(a.vy) * 0.34 : 0
          a.vx *= 0.94
        }
      }
    }
    for (const b of bodies) {
      b.vx *= 1 - 0.7 * dt
      const want = Math.max(-16, Math.min(16, b.vx * 0.045))
      b.tilt += (want - b.tilt) * (1 - Math.exp(-dt * 9))
      fastest = Math.max(fastest, Math.abs(b.vx) + Math.abs(b.vy), Math.abs(b.want - b.r) * 30, Math.abs(b.tilt) * 4)
    }
    return fastest
  }

  function frame(now) {
    owed = Math.min(0.3, owed + Math.max(0, now - last) / 1000)
    last = now
    let fastest = 1e3
    for (; owed >= STEP; owed -= STEP) fastest = step(STEP)
    for (const b of bodies) put(b)
    quiet = fastest < 26 && !held ? quiet + 1 : 0
    raf = quiet > 40 || still ? 0 : requestAnimationFrame(frame)
  }
  function wake() {
    quiet = 0
    if (raf || calm.matches || still) return
    last = performance.now()
    owed = 0
    raf = requestAnimationFrame(frame)
  }

  // Without motion the stones simply stand in rows.
  function stand() {
    const each = Math.max(1, Math.floor(width / (bodies[0].rest * 2 + 6)))
    bodies.forEach((b, i) => {
      const row = Math.floor(i / each)
      const inRow = Math.min(each, bodies.length - row * each)
      Object.assign(b, {x: width / 2 + (i % each - (inRow - 1) / 2) * (b.rest * 2 + 6), y: b.rest + 4 + row * (b.rest * 2 + 6), tilt: 0})
      put(b)
    })
  }

  function drag(event, b) {
    if (event.button || calm.matches) return
    const box = host.getBoundingClientRect()
    const from = [event.clientX, event.clientY]
    let far = false
    const track = e => {
      if (!far && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 7) return
      if (!far) {
        far = true
        b.el.classList.add('held')
        b.el.setPointerCapture?.(event.pointerId)
      }
      held = {body: b, x: Math.max(b.r, Math.min(width - b.r, e.clientX - box.left)), y: Math.min(height - b.r, e.clientY - box.top)}
      wake()
    }
    const drop = () => {
      removeEventListener('pointermove', track)
      removeEventListener('pointerup', drop)
      removeEventListener('pointercancel', drop)
      b.el.classList.remove('held')
      held = null
      b.want = b.rest
      if (far) b.thrown = performance.now() // a throw is not a tap
      wake()
    }
    addEventListener('pointermove', track)
    addEventListener('pointerup', drop)
    addEventListener('pointercancel', drop)
  }

  return {
    fill(elements) {
      bodies = elements.map(el => ({el, x: 0, y: 0, vx: 0, vy: 0, r: 40, rest: 40, want: 40, tilt: 0, thrown: 0}))
      measure()
      bodies.forEach((b, i) => {
        b.x = b.r + ((i * 0.382 + 0.08) % 1) * (width - b.r * 2)
        b.y = -b.r - i * b.r * 1.5
        b.el.addEventListener('pointerdown', event => drag(event, b))
        b.el.addEventListener('pointerenter', event => {
          if (event.pointerType !== 'mouse') return
          b.want = b.rest * 1.2 // it swells, and shoulders the others aside
          wake()
        })
        b.el.addEventListener('pointerleave', () => {
          b.want = b.rest
          wake()
        })
        b.el.addEventListener('focus', () => { if (b.el.matches(':focus-visible')) b.want = b.rest * 1.2; wake() })
        b.el.addEventListener('blur', () => { b.want = b.rest; wake() })
        b.el.addEventListener('click', event => {
          if (performance.now() - b.thrown < 120) event.stopImmediatePropagation()
        }, true)
      })
      let was = width
      new ResizeObserver(() => {
        measure()
        if (calm.matches) return stand()
        if (Math.abs(width - was) > 40) for (const b of bodies) b.x = Math.min(Math.max(b.r, b.x * width / (was || width)), width - b.r)
        was = width
        wake()
      }).observe(host)
      calm.addEventListener('change', () => (calm.matches ? stand() : wake()))
      if (calm.matches) stand()
      else wake()
    },
    // Everything jumps: strongest near the middle, where the sun is.
    cheer(force = 1) {
      for (const b of bodies) {
        b.vy -= (420 + Math.random() * 420) * force
        b.vx += (b.x - sun.x) * 0.9 * force + (Math.random() - 0.5) * 260 * force
      }
      wake()
    },
    rest(value) {
      still = value
      wake()
    },
  }
}
