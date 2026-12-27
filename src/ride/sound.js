import { applause, audio, hiss, soundIsOn } from '../audio.js'

// Four held notes for each part of the way. It starts dark, and turns major when the sun comes up.
const CHORDS = {
  climb: [73.4, 110, 146.8, 174.6],
  water: [58.3, 116.5, 146.8, 220],
  cave: [49, 98, 146.8, 196],
  dawn: [87.3, 130.8, 220, 261.6],
  hall: [116.5, 174.6, 293.7, 349.2],
}
// Every arch rings one note higher than the last.
const GATES = [293.7, 349.2, 392, 440, 587.3]

// Everything you hear on the ride. No recordings: wind, water, birds and people are all made here.
export function rideSound() {
  const c = audio(),
    out = c.createGain(),
    echo = c.createConvolver(),
    space = c.createGain(), // how much of it comes back off the walls
    limit = c.createDynamicsCompressor(),
    noise = hiss(4),
    beds = []
  out.gain.value = 0
  out.connect(limit).connect(c.destination)
  const tail = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate)
  for (const side of [0, 1]) tail.getChannelData(side).forEach((_, i, d) => (d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3))
  echo.buffer = tail
  space.gain.value = 0.25
  space.connect(echo).connect(out)

  // Endless noise through a filter: wind, wheels, water, a crowd.
  const bed = (type, frequency, Q = 0.6) => {
    const source = c.createBufferSource(),
      tone = c.createBiquadFilter(),
      loud = c.createGain()
    source.buffer = noise
    source.loop = true
    source.playbackRate.value = 0.9 + Math.random() * 0.2
    Object.assign(tone, { type })
    tone.frequency.value = frequency
    tone.Q.value = Q
    loud.gain.value = 0
    source.connect(tone).connect(loud).connect(out)
    source.start(0, Math.random() * 3)
    beds.push(source)
    return (level, hz = frequency) => {
      loud.gain.setTargetAtTime(level, c.currentTime, 0.18)
      tone.frequency.setTargetAtTime(hz, c.currentTime, 0.18)
    }
  }
  const wind = bed('bandpass', 420),
    wheels = bed('lowpass', 95, 1.2),
    lake = bed('lowpass', 520),
    spray = bed('highpass', 2400),
    voices = bed('bandpass', 620, 1.1),
    cheers = bed('bandpass', 1250, 1.6)

  // Held strings under it all.
  const warm = c.createBiquadFilter(),
    strings = c.createGain()
  warm.type = 'lowpass'
  warm.frequency.value = 500
  strings.gain.value = 0
  warm.connect(strings)
  strings.connect(out)
  strings.connect(space)
  const bows = CHORDS.climb.map((hz, k) =>
    [-5, 5].map(cents => {
      const o = c.createOscillator(),
        g = c.createGain()
      o.type = 'sawtooth'
      o.frequency.value = hz
      o.detune.value = cents + k
      g.gain.value = 0.16 / (1 + k * 0.35)
      o.connect(g).connect(warm)
      o.start()
      beds.push(o)
      return o
    }),
  )

  // One note that slides from one pitch to another and dies away.
  const note = (from, to, length, loud, { at = 0, type = 'sine', attack = 0.004, pan = 0, far = 0.3 } = {}) => {
    const o = c.createOscillator(),
      g = c.createGain(),
      side = c.createStereoPanner(),
      send = c.createGain(),
      t = c.currentTime + at
    o.type = type
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + length * 0.7)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(loud, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    side.pan.value = pan
    send.gain.value = far
    o.connect(g).connect(side)
    side.connect(out)
    side.connect(send).connect(space)
    o.start(t)
    o.stop(t + length + 0.02)
  }
  // One breath of noise whose filter slides the same way.
  const puff = (type, from, to, length, loud, { at = 0, attack = 0.005, pan = 0 } = {}) => {
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      side = c.createStereoPanner(),
      t = c.currentTime + at
    s.buffer = noise
    f.type = type
    f.Q.value = 0.8
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t + length)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(loud, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    side.pan.value = pan
    s.connect(f).connect(g).connect(side)
    side.connect(out)
    side.connect(space)
    s.start(t, Math.random() * 2, length + 0.1)
  }
  const clunk = loud => {
    note(92, 46, 0.42, loud, { far: 0.5 })
    puff('bandpass', 700, 240, 0.09, loud * 0.4)
  }

  const next = { clunk: 0, joint: 0, owl: 0, bird: 0, drip: 0 }
  const every = (what, now, low, high) => {
    if (now < next[what]) return false
    const first = !next[what]
    next[what] = now + low + Math.random() * (high - low)
    return !first
  }
  let chord = '',
    flashed = false,
    clapped = false

  return {
    set({ pace, climb, cave, water, dawn, crowd, hush, flash }) {
      const now = c.currentTime,
        level = Math.min(1, pace),
        open = 1 - cave
      out.gain.setTargetAtTime(soundIsOn() ? 0.9 : 0, now, 0.15)
      space.gain.setTargetAtTime(0.22 + cave * 0.9, now, 0.3)
      wind(level ** 1.5 * (0.2 + open * 0.24) + open * 0.018, 260 + level * 900 * (0.4 + open * 0.6))
      wheels(level * 0.5, 70 + level * 60)
      lake(water * 0.16)
      spray(water ** 3 * 0.06)
      const swell = 0.8 + 0.2 * Math.sin(now * 0.9) * Math.sin(now * 0.37)
      voices(crowd * 0.5 * swell, 560 + crowd * 160)
      cheers(crowd ** 2 * 0.36 * swell)

      const part = crowd > 0.75 ? 'hall' : dawn > 0.4 ? 'dawn' : cave > 0.5 ? 'cave' : climb ? 'climb' : 'water'
      if (part !== chord) {
        chord = part
        bows.forEach((pair, k) => pair.forEach(o => o.frequency.setTargetAtTime(CHORDS[part][k], now, 0.5)))
      }
      // The music holds its breath at the top of the hill.
      strings.gain.setTargetAtTime(hush ? 0 : 0.1 + dawn * 0.05 + crowd * 0.05, now, hush ? 0.25 : 0.9)
      warm.frequency.setTargetAtTime(340 + climb * 420 + dawn * 700, now, 0.6)

      // The lift, once a second and no faster.
      if (climb && level > 0.02 && every('clunk', now, 0.95, 1.1)) clunk(0.2)
      if (!climb && level > 0.12 && every('joint', now, 0.9, 1.5)) {
        note(74, 48, 0.2, 0.16 * level)
        note(70, 46, 0.22, 0.13 * level, { at: 0.13 })
      }
      if (!soundIsOn()) return
      if (cave > 0.5 && every('drip', now, 0.8, 2.4)) note(820 + Math.random() * 500, 1500 + Math.random() * 500, 0.1, 0.07, { pan: Math.random() * 1.6 - 0.8, far: 1 })
      if (cave < 0.1 && dawn < 0.1 && every('owl', now, 7, 14)) {
        const pan = Math.random() * 1.6 - 0.8
        for (const [at, long] of [[0, 0.34], [0.55, 0.2], [0.85, 0.6]]) note(372, 338, long, 0.05, { at, attack: 0.07, pan, far: 1.2 })
      }
      if (cave < 0.1 && dawn > 0.3 && crowd < 0.7 && every('bird', now, 0.9, 2.6)) {
        const pan = Math.random() * 1.8 - 0.9,
          base = 2100 + Math.random() * 1500,
          notes = 2 + ((Math.random() * 3) | 0)
        for (let k = 0; k < notes; k++) note(base * (1 + Math.random() * 0.25), base * (0.8 + Math.random() * 0.5), 0.13, 0.028, { at: k * 0.17, attack: 0.02, pan, far: 0.7 })
      }
      if (flash && !flashed) {
        // The shutter of the photo camera: open, close.
        for (const at of [0, 0.085]) puff('highpass', 3200, 1800, 0.035, 0.3, { at, attack: 0.001 })
      }
      flashed = flash
      if (crowd > 0.95 && !clapped) applause(1)
      clapped = crowd > 0.95
    },
    quiet: () => out.gain.setTargetAtTime(0, c.currentTime, 0.15),
    gate(k, pace) {
      puff('bandpass', 1500, 240, 0.75, 0.1 + 0.3 * Math.min(1, pace), { attack: 0.09 })
      for (const [times, loud, long] of [[1, 0.13, 3], [2, 0.05, 2.2], [2.76, 0.035, 1.3], [5.4, 0.014, 0.6]]) note(GATES[k] * times, GATES[k] * times, long, loud, { far: 0.9 })
    },
    firework() {
      note(120, 34, 0.9, 0.42, { far: 0.8 })
      puff('lowpass', 1600, 180, 1.1, 0.34)
      for (let k = 0; k < 9; k++) puff('highpass', 5200, 3800, 0.05, 0.05, { at: 0.35 + Math.random() * 1.1, pan: Math.random() * 1.4 - 0.7 })
    },
    brake() {
      clunk(0.45)
      puff('highpass', 5200, 1500, 1, 0.1, { at: 0.06, attack: 0.05 })
    },
    stop() {
      for (const source of beds) source.stop()
      out.disconnect()
      limit.disconnect()
    },
  }
}
