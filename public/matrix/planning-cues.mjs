// Pure data for Daily Matrix. No browser globals, timers, networking, storage or live data.
// "before" is spoken in order BEFORE seconds starts. "during" uses elapsed time.
// "waitFor" blocks advancement. "bell" is a soft cue before the spoken transition.
const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/gu, ' ') : ''
const lines = values => values.map(clean).filter(Boolean)
const cue = (id, title, before, seconds = 0, options = {}) => ({
  id, title, before: lines([].concat(before)), seconds, during: [], bed: 'focus',
  eyes: 'closed', bell: false, waitFor: null, ...options
})
const paper = { eyes: 'open', bell: true }
const live = (at, text) => ({at, text})

export const memories = [
  {
    id: 'gratitude', title: 'Gratitude',
    arrive: [
      'Go back to a moment when you felt completely grateful. Pick one instant.',
      'Where are you? Look down at your hands. Now look up. What just happened?',
      'Find the detail that made you realize how much this meant to you. Let yourself feel it again.'
    ],
    write: 'Open your eyes. Write down where you were, what happened, and what you were grateful for. You have one minute.'
  },
  {
    id: 'chance', title: 'The coincidence that changed your life',
    arrive: [
      'Set your pen down and close your eyes again.',
      'Go back to something that seemed completely random at the time. A conversation. A change of plans. A place you almost didn’t go. Something that changed your life for the better.',
      'Go to the instant before you knew what it would mean. Who’s there? What happens next? Let it happen again.'
    ],
    write: 'Open your eyes. Write down the coincidence, who was there, and what became possible because of it. Take one minute.'
  },
  {
    id: 'success', title: 'Earned success',
    arrive: [
      'Put your pen down. Close your eyes.',
      'Find a moment when months or years of quiet, repetitive work finally paid off. Something you were deeply proud of.',
      'Go to the second you knew you’d done it. What did you see or hear? What did you do first?',
      'Remember an ordinary day when you kept going. Feel what that day gave you. Stay here.'
    ],
    write: 'Open your eyes. Write down what you achieved and one ordinary thing you kept doing that made it possible. You have one minute.'
  },
  {
    id: 'love', title: 'Love',
    arrive: [
      'Set your pen down and close your eyes once more.',
      'Picture someone you love. A parent, a sibling, a friend, a partner. Let a favorite memory of the two of you come to you.',
      'Look at their face. Hear the way they say your name. What are you doing together?',
      'For the next little while, you get to be there with them again.'
    ],
    write: 'Open your eyes. Write their name and one detail you never want to forget about that moment. Take a minute.'
  }
]

function lookBack(previous, reviewOpen) {
  const saved = lines(previous).slice(0, 5)
  return saved.length
    ? [reviewOpen ? 'Here’s what you chose for the week you’re finishing.' : 'Here’s what you chose to put first last week.', ...saved,
       'Let each one settle. Notice what you did and what you learned.']
    : [reviewOpen ? 'Bring to mind the week you’re finishing. What did you set out to do?' :
       'Bring to mind what mattered most to you last week. Give yourself a moment to remember what you set out to do.']
}

export function opening(previous = [], {reviewOpen = false} = {}) {
  return [
    cue('energy', 'Build up energy', [], 30, {
      bed: 'energy', eyes: 'open',
      during: [live(0, 'Stand up. Jump, dance, shake out your arms. Move however feels natural.')]
    }),
    cue('journal', 'Get a journal and pen', [
      'Take a seat. Get your journal and a pen. Open to a fresh page and write the date.',
      'Tap “I’m ready” when you’re settled.'
    ], 0, {bed: null, eyes: 'open', waitFor: 'ready'}),
    cue('review', reviewOpen ? 'The week you’re finishing' : 'Last week', [
      'Rest your hands. Close your eyes. Take a slow breath in. Let it go.',
      ...lookBack(previous, reviewOpen)
    ], 8),
    cue('best', 'The best moment', [
      reviewOpen ? 'Go back to the best moment of the week so far. Where were you? Who was with you?' :
        'Go back to the best moment of last week. Where were you? Who was with you?',
      'Let it unfold again. What made that moment so good?'
    ], 45),
    cue('improve', 'One thing you would change', [
      'What would have made that moment even better? Or is there another part of the week you’d handle differently?',
      'Pick a specific moment. See yourself making that one small change.'
    ], 45),
    cue('release', reviewOpen ? 'Carry the lesson forward' : 'Let last week go', reviewOpen ? [
      'Take the lesson with you. You can choose what happens next.'
    ] : [
      'Last week is over. Take what you learned from it, and let the rest go.',
      'Take a breath. You get to choose what comes next.'
    ], 7),
    cue('arrive', 'Four moments', [
      'Okay. We’re going to step back into four moments from your life.',
      'Instead of thinking about each moment from here, go there. Look through your own eyes. Hear what you heard. Feel what you felt, as if it’s happening right now.',
      'If a picture doesn’t come, start with a sound or a feeling. Choose a memory you’re comfortable visiting.',
      'When you hear the bell, open your eyes and write. I’ll tell you when to close them again.'
    ]),
    ...memories.flatMap(m => [
      cue(m.id, m.title, m.arrive, 90),
      cue(m.id + '-write', 'Write · ' + m.title, m.write, 60, paper)
    ]),
    cue('roles-think', 'Who are you to others?', [
      'Put your pen down for one minute. Close your eyes. Think of every role you have in life.',
      'I’ll name a few to get you started. Keep thinking until you hear the bell.'
    ], 60, {during: [
      live(0, 'A son or daughter. A brother or sister. A partner. A parent.'),
      live(10, 'A friend. A neighbor. A mentor. A member of a community.'),
      live(20, 'A student. A teacher. A founder. An athlete. A person of faith.')
    ]}),
    cue('roles-list', 'List every role', [
      'Open your eyes. Pick up your pen. List as many roles as you can, one per line.',
      'You have two minutes. Keep writing until time is up. If you get stuck, picture the people you’ll see this week. Who are you to them?'
    ], 120, paper),
    cue('roles-choose', 'Underline three to five', [
      'Now read your list. Which roles need your best attention this week?',
      'Whose life would be different if you showed up for them? Which role has been getting what’s left of your time?',
      'You have two minutes. Underline three to five roles. Number them in the order you want to consider them.'
    ], 120, {eyes: 'open', bell: true}),
    cue('roles-enter', 'Your underlined roles', [
      'Enter just the roles you underlined, in order. You can use a role already in Matrix or add one.',
      'When you’re ready, put the screen aside. We’ll take one role at a time.'
    ], 0, {eyes: 'open', bell: true, waitFor: 'roles'})
  ]
}

function checkRoles(roles) {
  const names = lines(roles)
  if (names.length !== roles.length || names.length < 3 || names.length > 5 ||
      new Set(names.map(x => x.toLowerCase())).size !== names.length) {
    throw new RangeError('Choose three to five distinct, named roles.')
  }
  return names
}

export function rolePractice(roles) {
  const names = checkRoles(roles)
  return [
    ...names.flatMap((name, index) => [
      cue('role-' + index, name + ' · ' + (index + 1) + ' of ' + names.length, [
        index === 0 ? 'Close your eyes. Bring your first role to mind.' :
          'Set down your pen. Close your eyes again. Move to your next role.',
        name + '.'
      ], 120, {during: [
        live(0, 'Walk through an ordinary day in this role. What small things need your attention? Is there a promise to keep, a call to make, something you’ve put off?'),
        live(40, 'Now look further ahead. Imagine you’re living this role as well as you hope to. Who would notice the difference? What would they see you doing?'),
        live(80, 'Of everything you could do this week, this month, this quarter, or this year, which one action would make the greatest difference? Picture yourself starting it this week.')
      ]}),
      cue('role-' + index + '-write', 'One action · ' + name, [
        'Open your eyes. Beside this role, write the one action you chose.',
        'If it takes longer than a week, write the part you can finish this week. Start with a verb. How will you know it’s done? You have one minute.'
      ], 60, paper)
    ]),
    cue('confirm', 'Give each action a place this week', [
      'Look at the actions beside your roles. These get the first claim on your week.',
      'Bring each one into Matrix. Pick when you’ll start. If the week already looks full, decide what can wait.',
      'Read the plan once. When it feels honest and doable, save it.'
    ], 0, {eyes: 'open', bell: true, waitFor: 'saved'})
  ]
}

// Supply active, deduplicated, human-readable strings in priority order.
// "when" is an optional spoken start slot, e.g. "Tuesday morning".
// Only invoke after an acknowledged save. No task details are sent anywhere here.
export function closing({commitments, tasks = [], goals = []}) {
  checkRoles(commitments.map(c => c.role))
  if (commitments.some(c => !clean(c.action))) throw new RangeError('Every role needs an action.')
  const actions = commitments.map(c => clean(c.role) + '. ' +
    (clean(c.when) ? clean(c.when) + '. ' : '') + clean(c.action))
  const next = lines(tasks).slice(0, 2)
  const targets = lines(goals).slice(0, 2)
  return [
    cue('briefing', 'Your week', [
      'Your week is saved. Here’s what you’ve chosen to make time for.',
      ...actions,
      ...(next.length ? ['A little heads-up for the week ahead.', ...next] : []),
      ...(targets.length ? [targets.length === 1 ? 'One goal to keep in view.' : 'Two goals to keep in view.', ...targets] : []),
      'You’ve made some real choices about where your time will go. When the week gets crowded, come back to this list. Begin with one small step.'
    ], 0, {eyes: 'open'}),
    cue('rest', 'Five minutes to breathe', [
      'You can set your journal aside now. Close your eyes. Let your shoulders drop.',
      'For the next five minutes, just rest. Feel the breath come in, and feel it leave.',
      'Let it find its own pace. When your mind wanders, gently come back to the next breath. I’ll let you know when it’s time.'
    ], 300),
    cue('end', 'Your week is ready', [
      'Take one more easy breath. When you’re ready, open your eyes. Have a good week.'
    ], 0, {eyes: 'open', bed: null, bell: true, waitFor: 'return'})
  ]
}
