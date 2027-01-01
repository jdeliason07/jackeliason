// Settings: the color, day or night, the iPhone widget's keys, the tour and signing out. It opens beside the board, not over it,
// so each choice shows on the real thing the moment it is tapped.
import {SOFT, arrive, buzz, move} from './alive.js'
import {createWidgetPanel} from './widget-keys.js'

const NAMES = {orange: 'Orange', yellow: 'Yellow', green: 'Green', blue: 'Blue', plum: 'Plum', titanium: 'Titanium'}

export function createSettings({openTour, signOut}) {
  const $ = id => document.getElementById(id)
  const {look} = window
  const sheet = $('settings')
  const card = sheet.firstElementChild
  const swatches = look.colors.map(color => {
    const el = document.createElement('button')
    Object.assign(el, {type: 'button', className: 'swatch', title: NAMES[color]})
    el.dataset.color = color
    el.setAttribute('aria-label', NAMES[color])
    el.addEventListener('click', () => {
      buzz(12)
      look.set('color', color)
    })
    return el
  })
  $('swatches').append(...swatches)
  const themes = [...sheet.querySelectorAll('[data-theme-set]')]
  const widget = createWidgetPanel({button: $('widget-open'), body: $('widget-body'), signOut})

  function show() {
    for (const el of swatches) el.setAttribute('aria-pressed', String(el.dataset.color === look.color))
    for (const el of themes) el.setAttribute('aria-pressed', String(el.dataset.themeSet === look.theme))
    $('color-name').textContent = NAMES[look.color]
    $('daynight').setAttribute('aria-label', look.theme === 'dark' ? 'Switch to day' : 'Switch to night')
  }
  function open() {
    sheet.hidden = false
    $('app').inert = true
    move(card, [{translate: '0 40px', scale: '.94', opacity: 0}, {translate: '0 0', scale: '1', opacity: 1}], {easing: SOFT, duration: 420})
    arrive(swatches, {from: 'translateY(18px) scale(.6)', step: 35, delay: 80})
    card.focus({preventScroll: true})
  }
  function close() {
    if (sheet.hidden) return
    sheet.hidden = true
    widget.close() // a key on screen goes with the panel
    $('app').inert = false
    $('settings-btn').focus({preventScroll: true})
  }

  for (const el of themes) el.addEventListener('click', () => look.set('theme', el.dataset.themeSet))
  $('daynight').addEventListener('click', () => look.set('theme', look.theme === 'dark' ? 'light' : 'dark'))
  $('settings-btn').addEventListener('click', open)
  $('settings-close').addEventListener('click', close)
  $('demo-btn').addEventListener('click', () => {
    close()
    openTour($('settings-btn'))
  })
  $('signout').addEventListener('click', signOut)
  sheet.addEventListener('click', event => { if (event.target === sheet) close() })
  sheet.addEventListener('keydown', event => {
    if (event.key === 'Escape') close()
    else if (event.key === 'Tab') { // Tab stays in the panel
      const stops = [...sheet.querySelectorAll('button:not(:disabled), input')].filter(el => el.offsetParent)
      const edge = event.shiftKey ? stops[0] : stops.at(-1)
      if (document.activeElement !== edge && document.activeElement !== card) return
      ;(event.shiftKey ? stops.at(-1) : stops[0]).focus()
    } else return
    event.preventDefault()
    event.stopPropagation()
  })
  document.documentElement.addEventListener('look', show)
  show()
}
