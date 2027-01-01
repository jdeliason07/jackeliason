// The ten-minute weekly plan: look back, choose three roles, picture one action for each, save.
// It borrows its steps and most of its words from planning-cues.mjs, which stays the full session.
// No DOM here. Also served to the browser as /short-plan.js.
import {closing, opening, rolePractice} from './planning-cues.mjs'

const SETTLE = 'Sit down somewhere quiet. We’ll be done in about ten minutes.'
const CHOOSE = 'Open your eyes. Choose the three roles that need your best attention this week.'
const NEXT = 'Keep your eyes closed. Move to your next role.'
const WRITE = 'Open your eyes. Write the one action you saw for each role. Start with a verb, and keep it small enough to finish this week.'
const END = 'That’s it. Your week is ready. Have a good week.'

const SECONDS = {review: 6, best: 20, improve: 20, release: 4, role: 40}
const byId = (cues, id) => cues.find(cue => cue.id === id)

export function shortOpening(previous = [], options = {}) {
  const full = opening(previous, options)
  const pick = id => ({...byId(full, id), seconds: SECONDS[id]})
  const review = pick('review')
  const choose = byId(full, 'roles-choose')
  return [
    {...review, before: [SETTLE, ...review.before]},
    pick('best'), pick('improve'), pick('release'),
    {...byId(full, 'roles-enter'), title: 'Choose three roles', before: [CHOOSE, choose.before[1]]},
  ]
}

// One quiet stretch for each role, with the question that matters most. The writing comes once, at the end.
export function shortRoles(roles) {
  const full = rolePractice(roles)
  const confirm = byId(full, 'confirm')
  return [
    ...roles.map((_, i) => {
      const cue = byId(full, `role-${i}`)
      const [start, name] = cue.before
      return {...cue, before: [i ? NEXT : start, name], seconds: SECONDS.role, during: [{...cue.during.at(-1), at: 0}]}
    }),
    {...confirm, title: 'One action for each role', before: [WRITE, confirm.before[2]]},
  ]
}

// Read the plan back once and go. No rest, and nothing about longer goals.
export function shortClosing({commitments, tasks}) {
  const full = closing({commitments, tasks})
  return [byId(full, 'briefing'), {...byId(full, 'end'), before: [END]}]
}
