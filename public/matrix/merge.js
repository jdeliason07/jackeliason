// Three-way merge for store.json. Also served to the browser as /merge.js.
// Callers must not write the result when `conflicts` is non-empty.

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v)

function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical)
  if (isObj(v)) return Object.fromEntries(Object.keys(v).sort().map(k => [k, canonical(v[k])]))
  return v
}

export const jsonEq = (a, b) => a === b || JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))

const BY_ID = new Set(['tasks', 'habits', 'roles', 'ideas', 'bucketList', 'quarterlyGoals', 'visionBoard', 'plans'])
const textKey = item => String(item?.text ?? item ?? '').trim().toLowerCase()

// How the items of the array at `path` are matched across versions; null means "one value".
function itemKey(path) {
  const [root] = path
  if (path.length === 1) {
    if (BY_ID.has(root)) return item => item?.id ?? ''
    if (root === 'achieved') return a => [a?.text, a?.doneOn, a?.horizon, a?.sectionId, a?.area].map(v => v ?? '').join('|')
    if (root === 'completedTasks') return t => [t?.title, t?.doneOn, t?.doneQuadrant].map(v => v ?? '').join('|')
  }
  if (root === 'goals' && path.length === 3) return textKey
  if (root === 'quarterlyGoals' && path.length === 3 && path[2] === 'goals') return g => g?.id || textKey(g)
  return null
}

// `undefined` means "absent on that side", so additions and deletions fall out of the same three checks.
function mergeValue(base, ours, theirs, path, conflicts) {
  if (jsonEq(ours, theirs) || jsonEq(ours, base)) return theirs
  if (jsonEq(theirs, base)) return ours
  const whole = path.length === 2 && path[0] === 'weeklyPlans' // two versions of one week are never mixed
  if (isObj(ours) && isObj(theirs) && !whole) return mergeObject(isObj(base) ? base : {}, ours, theirs, path, conflicts)
  if (Array.isArray(ours) && Array.isArray(theirs)) {
    const key = itemKey(path)
    if (key) return mergeById(Array.isArray(base) ? base : [], ours, theirs, key, path, conflicts)
  }
  conflicts.push(path.join('.'))
  return theirs
}

function mergeObject(base, ours, theirs, path, conflicts) {
  const out = {}
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(ours), ...Object.keys(base)])) {
    if (key === '__proto__' || (!path.length && key === 'updatedAt')) continue
    const value = mergeValue(base[key], ours[key], theirs[key], [...path, key], conflicts)
    if (value !== undefined) out[key] = value
  }
  return out
}

function mergeById(base, ours, theirs, keyOf, path, conflicts) {
  const index = list => {
    const map = new Map()
    for (const item of list) {
      const key = keyOf(item)
      if (key && !map.has(key)) map.set(key, item)
    }
    return map
  }
  const [b, o, t] = [index(base), index(ours), index(theirs)]
  const out = []
  for (const key of new Set([...t.keys(), ...o.keys()])) {
    const at = [...path, key]
    const mine = o.get(key)
    const saved = t.get(key)
    if (!b.has(key) && mine !== undefined && saved !== undefined && !jsonEq(mine, saved)) {
      conflicts.push(at.join('.')) // added on both sides with different contents
      out.push(saved)
      continue
    }
    const value = mergeValue(b.get(key), mine, saved, at, conflicts)
    if (value !== undefined) out.push(value)
  }
  return out
}

export function mergeStores(base, ours, theirs) {
  const conflicts = []
  const store = structuredClone(mergeObject(base ?? {}, ours, theirs, [], conflicts))
  store.schema = ours.schema || theirs.schema
  return {store, conflicts}
}
