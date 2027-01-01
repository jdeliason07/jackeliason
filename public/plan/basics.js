// Dates, names, and comparing, shared by the planner. Dates are the visitor's own calendar days.
const DAY_MS = 86_400_000
const pad = n => String(n).padStart(2, '0')

export const today = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate())
export const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export function parseDay(iso) {
  const [y, m, d] = String(iso).split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const daysBetween = (a, b) => Math.round((b - a) / DAY_MS)
export const weekStart = d => addDays(d, -d.getDay())
export const weekKey = d => isoDay(weekStart(d))
export const formatShort = d => d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})

export const sameText = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function uniqueSlug(text, items) {
  const taken = new Set(items.map(item => item.id))
  const root = String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'item'
  let id = root
  for (let n = 2; taken.has(id); n++) id = `${root}-${n}`
  return id
}

// Equal whatever order the keys are in.
const ordered = v => (Array.isArray(v) ? v.map(ordered)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(key => [key, ordered(v[key])])) : v)
export const jsonEq = (a, b) => a === b || JSON.stringify(ordered(a)) === JSON.stringify(ordered(b))
