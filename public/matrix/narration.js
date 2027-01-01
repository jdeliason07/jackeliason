// What the recorded narrator can say, beyond the script itself. Also served to the browser as /narration.js.
// Your own words are never recorded or sent anywhere, so the narrator hands those over to the screen.
import {opening, rolePractice, closing} from './planning-cues.mjs'
import {shortClosing, shortOpening, shortRoles} from './short-plan.js'

export const READ_THEM = 'Open your eyes for a moment, and read them on the screen.'
export const EYES_AGAIN = 'Now close your eyes again.'
export const SAMPLE = 'Rest your hands. Close your eyes. Take a slow breath in. Let it go.'
const ON_LIST = ['first', 'second', 'third', 'fourth', 'fifth'].map(nth => `The ${nth} role on your list.`)

export const ROLE_NAMES = `Son, Daughter, Brother, Sister, Husband, Wife, Father, Mother, Dad, Mom, Parent, Partner, Boyfriend, Girlfriend, Fiancé, Fiancée,
Grandson, Granddaughter, Grandfather, Grandmother, Grandparent, Uncle, Aunt, Cousin, Nephew, Niece, Friend, Best friend, Roommate, Neighbor,
Child of God, Son of God, Daughter of God, Disciple, Disciple of Christ, Missionary, Returned missionary, Ministering brother, Ministering sister,
Priesthood holder, Church member, Person of faith, Student, Teacher, Tutor, Mentor, Coach, Athlete, Runner, Teammate, Captain, Founder, Co-founder,
Entrepreneur, Business owner, Leader, Team leader, Manager, Boss, Employee, Coworker, Colleague, Engineer, Designer, Developer, Accountant, Salesman,
Creator, Content creator, Writer, Artist, Musician, Photographer, Filmmaker, Investor, Provider, Homeowner, Volunteer, Citizen, Community member,
Caregiver, Learner, Builder, Myself, Self, Individual`.split(',').map(s => s.trim())
const RECORDED = new Map(ROLE_NAMES.map(name => [name.toLowerCase(), `${name}.`]))

// Fit a part of the script to a narrator who has never seen this person's words. `says` maps what is on
// screen to what is spoken. Lines that are neither recorded nor mapped are simply given time to be read.
export function narrated(cues, {previous = []} = {}) {
  const own = new Set(previous)
  return cues.map(cue => {
    if (cue.id === 'review' && cue.before.some(line => own.has(line))) {
      const first = cue.before.findIndex(line => own.has(line))
      const last = cue.before.findLastIndex(line => own.has(line))
      return {...cue, before: [...cue.before.slice(0, first), READ_THEM, ...cue.before.slice(first, last + 1), EYES_AGAIN, ...cue.before.slice(last + 1)]}
    }
    const nth = /^role-(\d)$/.exec(cue.id)?.[1]
    if (nth === undefined) return cue
    const name = cue.before.at(-1)
    return {...cue, says: {[name]: RECORDED.get(name.slice(0, -1).toLowerCase()) ?? ON_LIST[nth]}}
  })
}

// Every weekly line that must have a recording. A test compares this with public/voice/lines.json.
export function weeklyLines() {
  const roles = ['One', 'Two', 'Three']
  const plan = {commitments: roles.map(role => ({role, action: 'Own words'})), tasks: ['Own words']}
  const cues = [
    ...opening(), ...opening(['Own words']), ...opening([], {reviewOpen: true}), ...opening(['Own words'], {reviewOpen: true}), ...rolePractice(roles),
    ...closing({...plan, goals: ['Own words']}), ...closing({...plan, goals: ['Own words', 'More own words']}),
    ...shortOpening(), ...shortRoles(roles), ...shortClosing(plan),
  ]
  const lines = cues.flatMap(cue => [...cue.before, ...cue.during.map(d => d.text)])
  return [...new Set([...lines.filter(line => !/own words/i.test(line) && !/^(One|Two|Three)\./.test(line)), READ_THEM, EYES_AGAIN, SAMPLE, ...ON_LIST, ...RECORDED.values()])]
}
