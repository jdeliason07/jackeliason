// The look: a color, and day or night. Runs before first paint so the page never flashes the wrong one.
// Kept in this browser, so each device can have its own. public/settings.js is where it is chosen.
window.look = (() => {
  const CHOICES = {
    theme: {key: 'daily-matrix-look', all: ['dark', 'light']},
    color: {key: 'daily-matrix-color', all: ['orange', 'yellow', 'green', 'blue', 'plum', 'titanium']},
  }
  const root = document.documentElement
  const look = {
    colors: CHOICES.color.all,
    set(part, value) {
      if (!CHOICES[part].all.includes(value)) return
      look[part] = value
      show()
      try { localStorage.setItem(CHOICES[part].key, value) } catch {}
      root.dispatchEvent(new CustomEvent('look', {detail: part}))
    },
  }
  for (const [part, {key, all}] of Object.entries(CHOICES)) {
    look[part] = all[0]
    try {
      const kept = localStorage.getItem(key)
      if (all.includes(kept)) look[part] = kept
    } catch {}
  }
  function show() {
    const night = look.theme === 'dark'
    root.dataset.theme = look.theme
    root.dataset.color = look.color
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#161615' : '#E6E4DD')
    document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.setAttribute('content', night ? 'black-translucent' : 'default')
  }
  show()
  return look
})()
