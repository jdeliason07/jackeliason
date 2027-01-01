// Sound for planning sessions: the energy track, a meditation bed, a soft bell, and a recorded narrator.
export const BEDS = {
  pads: {name: 'Warm pads', file: '/matrix/audio/meditation-pads.mp3'},
  bowls: {name: 'Singing bowls', file: '/matrix/audio/meditation-bowls.mp3'},
  tide: {name: 'Pads and a slow tide', file: '/matrix/audio/meditation-tide.mp3'},
}
const ENERGY = '/matrix/audio/energy.mp3'
const VOICE = '/matrix/voice/'
const LEVEL = {energy: 0.8, focus: 1.15} // at full volume; both drop under speech
const DUCKED = {energy: 0.3, focus: 0.42}

// Some browsers keep the silence an MP3 adds at each end. If this one did, trim it, line the waves up
// so the end matches the beginning, and blend the seam. A clean loop is returned untouched.
export function seamless(channels, rate) {
  const loud = i => channels.some(data => Math.abs(data[i]) > 0.0008)
  const length = channels[0].length
  let from = 0
  let to = length
  while (from < length && !loud(from)) from++
  while (to > from && !loud(to - 1)) to--
  if (from >= to || (from < rate * 0.002 && length - to < rate * 0.002)) return channels
  const blend = Math.min(Math.round(rate * 0.05), Math.floor((to - from) / 4))
  const [data] = channels
  const likeness = end => {
    let both = 0
    let power = 1e-9
    for (let i = 0; i < blend; i += 8) {
      both += data[from + i] * data[end - blend + i]
      power += data[end - blend + i] ** 2
    }
    return both / Math.sqrt(power)
  }
  let end = to
  let best = -Infinity
  for (let e = to; e > to - blend; e -= 2) {
    const now = likeness(e)
    if (now > best) [best, end] = [now, e]
  }
  return channels.map(source => {
    const out = source.slice(from, end - blend)
    for (let i = 0; i < blend; i++) out[i] = source[from + i] * (i / blend) + source[end - blend + i] * (1 - i / blend)
    return out
  })
}

export function createSound({onLost = () => {}, meditation = 'pads'} = {}) {
  const Context = window.AudioContext || window.webkitAudioContext
  let ctx
  let room // the music's volume, as chosen
  let throat // the narrator's volume
  let bed = null // {name, source, fade, duck}
  let musicLevel = 1
  let voiceLevel = 1
  let ducked = false
  let held = false // paused on purpose
  let turn = 0 // a newer request replaces one still fading or waiting
  let choice = BEDS[meditation] ? meditation : 'pads'
  let lines = null // what the narrator has recorded: {line: {file, cuts}}
  let speaking = null
  const buffers = new Map() // by address; the promise is kept so nothing is fetched twice
  const address = name => (name === 'energy' ? ENERGY : BEDS[choice].file)
  const glide = (param, value, seconds) => {
    param.cancelScheduledValues(ctx.currentTime)
    param.setTargetAtTime(value, ctx.currentTime, seconds / 3)
  }

  function open() {
    if (ctx) return
    if (navigator.audioSession) navigator.audioSession.type = 'playback' // play even when an iPhone is on silent
    ctx = new Context()
    room = ctx.createGain()
    room.gain.value = musicLevel
    room.connect(ctx.destination)
    throat = ctx.createGain()
    throat.gain.value = voiceLevel
    throat.connect(ctx.destination)
    ctx.addEventListener('statechange', () => {
      if (ctx && bed && !held && ctx.state !== 'running') onLost() // a phone call, or the system took the speaker
    })
  }

  async function decode(url) {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${url} did not load`)
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer())
    if (!url.includes('meditation')) return buffer
    const channels = seamless(Array.from({length: buffer.numberOfChannels}, (_, i) => buffer.getChannelData(i)), buffer.sampleRate)
    if (channels[0].length === buffer.length) return buffer
    const loop = ctx.createBuffer(channels.length, channels[0].length, buffer.sampleRate)
    channels.forEach((data, i) => loop.copyToChannel(data, i))
    return loop
  }
  // Resolves to the sound, or null if it could not be had. A failure is forgotten, so it can be tried again.
  function fetched(url) {
    if (!buffers.has(url)) {
      buffers.set(url, decode(url).catch(() => {
        buffers.delete(url)
        return null
      }))
    }
    return buffers.get(url)
  }

  function drop(old, seconds) {
    glide(old.fade.gain, 0, seconds)
    old.source.stop(ctx.currentTime + seconds + 0.3)
  }

  // The browser starts audio only after a tap, so confirm it is really running.
  async function running() {
    held = false
    if (ctx.state === 'running') return true
    ctx.resume().catch(() => {})
    for (let i = 0; i < 40 && ctx?.state !== 'running'; i++) await new Promise(resolve => setTimeout(resolve, 50))
    return ctx?.state === 'running'
  }

  const sound = {
    // Fetch and decode the music. True when every track asked for is ready to play.
    async load(names = ['energy', 'focus']) {
      if (!Context) return false
      open()
      return (await Promise.all(names.map(name => fetched(address(name))))).every(Boolean)
    },
    unlock() {
      if (!Context) return
      open()
      held = false
      ctx.resume().catch(() => {})
    },
    // Resolves once the bed is what was asked for: started, faded out, or already playing.
    async bed(name, {offset = 0, fade = 0.6, music = true} = {}) {
      const mine = ++turn
      const want = music ? name : null
      if ((bed?.name ?? null) === want) return !want || running()
      if (bed) {
        const old = bed
        bed = null
        drop(old, fade)
        await new Promise(resolve => setTimeout(resolve, fade * 1000))
        if (mine !== turn) return true
      }
      if (!want) return true
      if (!Context) return false
      open()
      const buffer = await fetched(address(want))
      if (mine !== turn || !ctx) return true // left while it was loading
      if (!buffer || !(await running())) return false
      if (mine !== turn) return true
      const source = ctx.createBufferSource()
      const gain = ctx.createGain()
      const duck = ctx.createGain()
      source.buffer = buffer
      source.loop = want === 'focus'
      gain.gain.value = want === 'energy' ? LEVEL.energy : 0
      duck.gain.value = ducked ? DUCKED[want] : 1
      source.connect(gain).connect(duck).connect(room)
      source.start(0, want === 'energy' ? Math.min(offset, source.buffer.duration) : 0)
      if (want === 'focus') glide(gain.gain, LEVEL.focus, 4)
      bed = {name: want, source, fade: gain, duck}
      return true
    },
    // Change the meditation music. If it is playing, the new one takes over.
    async meditation(key) {
      choice = BEDS[key] ? key : 'pads'
      if (bed?.name !== 'focus') return
      drop(bed, 1)
      bed = null
      await sound.bed('focus')
    },
    // Forget the energy track so a replay starts it from the top.
    rewind() {
      if (bed?.name !== 'energy') return
      drop(bed, 0.1)
      bed = null
    },
    duck(on) {
      ducked = on
      if (bed) glide(bed.duck.gain, on ? DUCKED[bed.name] : 1, on ? 0.35 : 1.4)
    },
    volume(value) {
      musicLevel = value
      if (ctx) glide(room.gain, value, 0.3)
    },
    bell() {
      if (!ctx || ctx.state !== 'running') return
      const at = ctx.currentTime + 0.02
      ;[[392, 0.13, 4.6], [784, 0.05, 3.2], [1176, 0.018, 2]].forEach(([freq, loud, ring]) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.frequency.value = freq
        gain.gain.setValueAtTime(0.0001, at)
        gain.gain.exponentialRampToValueAtTime(loud, at + 0.03)
        gain.gain.exponentialRampToValueAtTime(0.0001, at + ring)
        osc.connect(gain).connect(ctx.destination)
        osc.start(at)
        osc.stop(at + ring + 0.1)
      })
    },
    // A chord that opens under a celebration.
    swell() {
      if (!ctx || ctx.state !== 'running') return
      ;[288.3, 363.3, 432, 576.7, 726.5, 864].forEach((freq, i) => {
        const at = ctx.currentTime + 0.05 + i * 0.16
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.frequency.value = freq
        gain.gain.setValueAtTime(0.0001, at)
        gain.gain.linearRampToValueAtTime(0.045, at + 0.9)
        gain.gain.setValueAtTime(0.045, at + 2.5)
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 7)
        osc.connect(gain).connect(room)
        osc.start(at)
        osc.stop(at + 7.1)
      })
    },
    pause() {
      held = true
      ctx?.suspend()
    },
    resume() {
      held = false
      ctx?.resume().catch(() => {})
    },
    close() {
      const old = ctx
      sound.narrator.cancel()
      if (old && bed) drop(bed, 0.6)
      bed = null
      ctx = null
      buffers.clear()
      if (old) setTimeout(() => old.close(), 1200)
    },

    // Recorded once, line by line. `cuts` holds the seconds where each sentence starts and ends.
    narrator: {
      async load(first = []) {
        if (!Context) return false
        open()
        lines ??= await fetch(`${VOICE}lines.json`).then(res => (res.ok ? res.json() : null)).catch(() => null)
        if (!lines) return false
        return (await Promise.all(first.map(line => sound.narrator.ready(line)))).every(Boolean)
      },
      has: line => !!lines && Object.hasOwn(lines, line),
      // Have a line at hand before it is needed. Older ones are let go, so a phone never holds the whole script.
      ready(line) {
        if (!sound.narrator.has(line)) return Promise.resolve(true)
        const url = VOICE + lines[line].file
        const kept = [...buffers.keys()].filter(key => key.startsWith(VOICE) && key !== url)
        for (const old of kept.slice(0, Math.max(0, kept.length - 11))) buffers.delete(old)
        return fetched(url)
      },
      volume(value) {
        voiceLevel = value
        if (ctx) glide(throat.gain, value, 0.1)
      },
      // One sentence of a recorded line. True once it has been heard, false if it could not play.
      async speak(line, sentence = 0) {
        sound.narrator.cancel()
        const mine = speaking = {}
        if (!sound.narrator.has(line)) return false
        const buffer = await sound.narrator.ready(line)
        if (speaking !== mine) return true
        if (!buffer || !(await running())) return false
        if (speaking !== mine) return true
        const {cuts} = lines[line]
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(throat)
        return new Promise(resolve => {
          mine.stop = () => {
            source.onended = null
            source.stop()
            resolve(true)
          }
          source.onended = () => {
            if (speaking === mine) speaking = null
            resolve(true)
          }
          const [from, to] = cuts[sentence]
          source.start(0, from, to - from)
        })
      },
      cancel() {
        const old = speaking
        speaking = null
        old?.stop?.()
      },
    },
  }
  return sound
}
