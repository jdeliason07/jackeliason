// Plays a list of cues: bell, spoken lines, then a clock, then an optional wait for the person.
// The words and timings live in planning-cues.mjs. No DOM here, so tests can drive it with a fake clock.
// Also served to the browser as /session.js.

const TICK = 200
const AWAY = 5000 // a tick this late means the device slept, not that time passed in the session
const AFTER_BELL = 2200
const BREATH = 1100 // between lines
const PACE = 60_000 / 108 // milliseconds per word; with the breaths between lines this lands near 115 a minute

export const sentences = text => text.replace(/([.!?]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/g, '$1\n').split('\n')
const wordCount = text => text.split(/\s+/).filter(Boolean).length

// Silent reading, a little slower than usual because people are also settling in.
export const readingTime = text => Math.max(2400, 900 + wordCount(text) * 340)

// Voices differ in speed, so the pause after a sentence makes up the difference.
const breathAfter = (text, took) => Math.min(1500, Math.max(400, wordCount(text) * PACE - took))

// While a line inside the clock is still being spoken, the clock may not pass this point.
// It keeps lines from overlapping and protects the quiet that follows the last one.
function holdAt({during, seconds}, i) {
  if (during[i + 1]) return during[i + 1].at
  return i ? Math.min(seconds, 2 * during[i].at - during[i - 1].at) : seconds
}

export const realClock = {
  now: () => performance.now(),
  sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
}

const fresh = (index = 0) => ({index, phase: 'start', line: 0, sentence: 0, said: 0, elapsed: 0})

// voice() returns {has(line), speak(line, sentence) -> Promise<boolean>, cancel()} or null to read on screen instead.
// A line it does not have, such as your own words, stays on screen long enough to read.
// sound is {bed(name, options) -> Promise<boolean>, bell(), duck(on), pause(), resume()}.
export function createSession({clock = realClock, voice = () => null, sound, onChange = () => {}}) {
  let cues = []
  let at = fresh()
  let run = 0 // only the newest run may act; anything older is stale
  let playing = false
  let reason = '' // why it is paused: '', 'away', 'voice' or 'sound'
  let caption = ''
  let speaker = null

  const cue = () => cues[at.index]
  const view = () => ({
    ...at, cue: cue(), next: cues[at.index + 1], playing, reason, caption, count: cues.length,
    remaining: Math.max(0, (cue()?.seconds ?? 0) * 1000 - at.elapsed),
  })
  const tell = () => onChange(view())

  function hush() {
    run++
    speaker?.cancel()
    speaker = null
    sound.duck(false)
  }

  function pause(why = '') {
    if (!playing && !why) return
    if (!playing && why === 'away') return // already paused on purpose
    hush()
    playing = false
    reason = why
    sound.pause()
    tell()
  }

  async function say(text, live) {
    caption = text
    const line = cue().says?.[text] ?? text
    const voiced = voice()?.has(line)
    const parts = voiced ? sentences(line) : [text]
    while (at.sentence < parts.length) {
      const part = parts[at.sentence]
      tell()
      const began = clock.now()
      speaker = voiced ? voice() : null
      if (speaker) {
        sound.duck(true)
        const ok = await speaker.speak(line, at.sentence)
        if (!live()) return
        if (!ok) return pause('voice')
      } else {
        await clock.sleep(readingTime(part))
        if (!live()) return
      }
      const breath = speaker ? breathAfter(part, clock.now() - began) : 250
      at.sentence++
      if (at.sentence === parts.length) {
        sound.duck(false)
        return breath
      }
      await clock.sleep(breath)
      if (!live()) return
    }
  }

  async function timed(live) {
    const {seconds, during, bed} = cue()
    const total = seconds * 1000
    const fixed = bed === 'energy' // tied to its music, so nothing may stretch it
    let talking = false
    let last = clock.now()
    while (at.elapsed < total || (talking && !fixed)) {
      if (!talking && at.said < during.length && at.elapsed >= during[at.said].at * 1000) {
        talking = true
        say(during[at.said].text, live).then(() => {
          if (!live()) return
          talking = false
          at.said++
          at.sentence = 0
          tell()
        })
      }
      const upcoming = during[at.said + (talking ? 1 : 0)]
      const stop = Math.min(total, upcoming ? upcoming.at * 1000 : total)
      await clock.sleep(Math.min(TICK, Math.max(20, stop - at.elapsed)))
      if (!live()) return
      const now = clock.now()
      const passed = now - last
      last = now
      if (passed > AWAY) return pause('away')
      const limit = talking && !fixed ? holdAt(cue(), at.said) * 1000 : total
      at.elapsed = Math.max(at.elapsed, Math.min(limit, total, at.elapsed + passed))
      tell()
    }
  }

  async function play() {
    const mine = ++run
    const live = () => mine === run
    playing = true
    reason = ''
    tell()
    while (live()) {
      const {bed, bell, before, seconds, waitFor} = cue()
      // The first track opens under a spoken line, so it starts already lowered.
      if (cue().during[at.said]?.at === 0 && voice()?.has(cue().during[at.said].text)) sound.duck(true)
      const heard = await sound.bed(bed, {offset: at.elapsed / 1000, fade: bell ? 4 : 0.6})
      if (!live()) return
      if (!heard) return pause('sound')

      if (at.phase === 'start') {
        if (bell) {
          sound.bell()
          await clock.sleep(AFTER_BELL)
          if (!live()) return
        }
        at.phase = 'before'
      }
      if (at.phase === 'before') {
        while (at.line < before.length) {
          const breath = await say(before[at.line], live) ?? 0
          if (!live()) return
          at.line++
          at.sentence = 0
          if (at.line < before.length || seconds) await clock.sleep(Math.max(BREATH, breath))
          if (!live()) return
        }
        at.phase = seconds ? 'clock' : 'wait'
        tell()
      }
      if (at.phase === 'clock') {
        await timed(live)
        if (!live()) return
        at.phase = 'wait'
      }
      if (waitFor) return tell()
      if (!step()) return
    }
  }

  // Move to the next cue. The last cue of a part always waits for the person, so this is only a guard.
  function step() {
    if (at.index + 1 >= cues.length) return false
    at = fresh(at.index + 1)
    caption = ''
    tell()
    return true
  }

  const wake = () => {
    hush()
    sound.resume()
    return play()
  }

  return {
    view,
    // What a draft needs to come back to this exact place.
    place: () => ({...at}),
    load(list, place = null) {
      hush()
      playing = false
      reason = ''
      cues = list
      at = {...fresh(), ...place}
      at.index = Math.min(at.index, cues.length - 1)
      const {before, during} = cue()
      caption = (at.phase === 'clock' || at.phase === 'wait' ? during[Math.max(0, at.said - 1)]?.text ?? before.at(-1) : before[at.line]) ?? ''
      tell()
    },
    play: wake,
    pause,
    replay() {
      hush()
      at = fresh(at.index)
      sound.rewind()
      return wake()
    },
    // Skipping ends speech and clocks. It never answers for the person.
    skip() {
      if (at.phase === 'wait') return
      hush()
      if (cue().waitFor) {
        at = {...fresh(at.index), phase: 'wait', line: cue().before.length}
        caption = cue().before.at(-1) ?? ''
      } else step()
      return wake()
    },
    // The person did what the cue was waiting for. True if that is what it wanted.
    answer(kind) {
      if (cue()?.waitFor !== kind) return false
      hush()
      if (step()) wake()
      return true
    },
    stop() {
      hush()
      playing = false
    },
  }
}
