let ctx
export const audio = () => {
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') ctx.resume() // an iPhone also says 'interrupted', after a call
  return ctx
}

// Whether the visitor asked for sound. Buttons all over the page share this one answer.
let wanted = false
const askers = new Set()
export function wantSound(on) {
  wanted = on
  for (const tell of askers) tell()
}
export const soundIsOn = () => wanted
export function onSoundChange(tell) {
  askers.add(tell)
  return () => askers.delete(tell)
}

export function hiss(seconds) {
  const c = audio(),
    buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate)
  buf.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1))
  return buf
}

// A knuckle on wood, for anything you press.
export function tapSound() {
  if (!wanted) return
  const c = audio(),
    t = c.currentTime
  for (const [f, loud, length] of [
    [340, 0.12, 0.07],
    [780, 0.05, 0.035],
  ]) {
    const o = c.createOscillator(),
      g = c.createGain()
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + length)
    g.gain.setValueAtTime(loud, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + length)
  }
}

// Heavy cloth being pulled across, and back.
export function curtainSound() {
  if (!wanted) return
  const c = audio(),
    s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain(),
    t = c.currentTime
  s.buffer = hiss(1.8)
  f.type = 'bandpass'
  f.Q.value = 0.9
  g.gain.setValueAtTime(0.0001, t)
  for (const [at, loud, tone] of [
    [0.45, 0.2, 1100],
    [0.62, 0.03, 420],
    [1.1, 0.16, 900],
    [1.7, 0.0001, 300],
  ]) {
    g.gain.exponentialRampToValueAtTime(loud, t + at)
    f.frequency.exponentialRampToValueAtTime(tone, t + at)
  }
  s.connect(f).connect(g).connect(c.destination)
  s.start(t)
}

export function thumpSound() {
  const c = audio(),
    t = c.currentTime,
    o = c.createOscillator(),
    g = c.createGain()
  o.frequency.setValueAtTime(140, t)
  o.frequency.exponentialRampToValueAtTime(42, t + 0.16)
  g.gain.setValueAtTime(0.5, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + 0.3)
}

// The shadow breaking: a deep drop with a spray of small bright pieces over it.
export function shatterSound() {
  const c = audio(),
    t = c.currentTime
  const ring = (at, from, to, length, loud) => {
    const o = c.createOscillator(),
      g = c.createGain()
    o.frequency.setValueAtTime(from, at)
    o.frequency.exponentialRampToValueAtTime(to, at + length)
    g.gain.setValueAtTime(loud, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    o.connect(g).connect(c.destination)
    o.start(at)
    o.stop(at + length)
  }
  ring(t, 110, 28, 0.9, 0.55)
  for (let i = 0; i < 26; i++) {
    const f = 1900 + Math.random() * 4200
    ring(t + Math.random() ** 2 * 0.8, f, f * 0.96, 0.12 + Math.random() * 0.4, 0.035)
  }
}

// One "lub-dub", quieter as the fear goes.
export function heartSound(strength) {
  const c = audio()
  for (const [at, f, v] of [
    [0, 62, 0.5],
    [0.22, 48, 0.36],
  ]) {
    const t = c.currentTime + at,
      o = c.createOscillator(),
      g = c.createGain()
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(34, t + 0.14)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v * Math.min(1, strength), t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + 0.22)
  }
}

// Applause is a few hundred short noise bursts. More people standing means more claps.
export function applause(amount) {
  const c = audio(),
    seconds = 2.6,
    buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < 60 + amount * 500; i++) {
    const at = Math.floor(Math.random() ** 1.4 * (d.length - 2000)),
      loud = 0.05 + Math.random() * 0.12
    for (let j = 0; j < 900; j++) d[at + j] += (Math.random() * 2 - 1) * loud * Math.exp(-j / 130)
  }
  const s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain()
  s.buffer = buf
  f.type = 'bandpass'
  f.frequency.value = 1500
  f.Q.value = 0.6
  g.gain.setValueAtTime(0.7, c.currentTime)
  g.gain.linearRampToValueAtTime(0, c.currentTime + seconds)
  s.connect(f).connect(g).connect(c.destination)
  s.start()
}

// Four bars of dhol: "dha" is the deep side of the drum, "na" the sharp side.
const BAR = 'D.nnD.n.'
export function dhol(bars = 4) {
  const c = audio(),
    step = 0.2, // unhurried: any faster and it rattles
    out = c.createGain(),
    noise = hiss(0.05)
  out.gain.value = 0.36
  out.connect(c.destination)
  const hit = (t, from, to, length, loud) => {
    const o = c.createOscillator(),
      g = c.createGain()
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + length * 0.6)
    g.gain.setValueAtTime(loud, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + length)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + length)
  }
  const slap = (t, loud) => {
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain()
    s.buffer = noise
    f.type = 'bandpass'
    f.frequency.value = 2600
    g.gain.setValueAtTime(loud, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
    s.connect(f).connect(g).connect(out)
    s.start(t)
  }
  for (let i = 0; i < bars * BAR.length; i++) {
    const kind = BAR[i % BAR.length]
    // Every second stroke lands late, which gives it the bhangra swing.
    const t = c.currentTime + 0.05 + (i + (i % 2) * 0.24) * step
    if (kind === 'D') hit(t, 150, 62, 0.34, 0.8)
    if (kind !== '.') {
      hit(t, 460, 330, 0.09, 0.3)
      slap(t, 0.45)
    }
  }
}

// Plays a recording the way the back of a big hall hears it: late, dull and full of echo.
// comeCloser(1) is the front of the hall, where the voice is clear again.
export function playInHall(recording) {
  const c = audio(),
    seconds = 2.4,
    echo = c.createBuffer(2, c.sampleRate * seconds, c.sampleRate)
  for (let side = 0; side < 2; side++)
    echo
      .getChannelData(side)
      .forEach((_, i, d) => (d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2))
  const voice = c.createBufferSource(),
    air = c.createBiquadFilter(),
    clear = c.createGain(),
    late = c.createDelay(),
    room = c.createConvolver(),
    wet = c.createGain()
  voice.buffer = recording
  room.buffer = echo
  air.type = 'lowpass'
  late.delayTime.value = 0.05
  voice.connect(air)
  air.connect(clear).connect(c.destination)
  air.connect(late).connect(room).connect(wet).connect(c.destination)
  const comeCloser = t => {
    air.frequency.value = 2600 + t * 7000
    clear.gain.value = 0.65 + t * 0.45
    wet.gain.value = 1.5 - t * 1.1
  }
  comeCloser(0)
  const began = c.currentTime
  voice.start()
  return {
    comeCloser,
    time: () => c.currentTime - began,
    stop() {
      voice.stop()
      wet.disconnect()
      clear.disconnect()
    },
  }
}

export async function openMic() {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotSupportedError')
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const c = audio(),
    src = c.createMediaStreamSource(stream),
    an = c.createAnalyser()
  an.fftSize = 1024
  src.connect(an)
  const data = new Float32Array(an.fftSize)
  let floor = 0.01
  return {
    // Starts recording. Call what it returns to stop and get the sound, or null if it could not be kept.
    record() {
      if (!window.MediaRecorder) return async () => null
      const recorder = new MediaRecorder(stream),
        parts = [],
        ended = new Promise(done => (recorder.onstop = done))
      recorder.ondataavailable = e => parts.push(e.data)
      recorder.start()
      return async () => {
        if (recorder.state !== 'inactive') recorder.stop()
        await ended
        try {
          return await c.decodeAudioData(await new Blob(parts).arrayBuffer())
        } catch (e) {
          console.warn('No replay sound:', e.message)
          return null
        }
      }
    },
    // Loudness 0..1 above the room's own noise, which is tracked as it changes.
    level() {
      an.getFloatTimeDomainData(data)
      const rms = Math.sqrt(data.reduce((a, v) => a + v * v, 0) / data.length)
      floor = rms < floor ? floor + (rms - floor) * 0.2 : Math.min(0.03, floor * 1.0015)
      return Math.min(1, Math.max(0, rms - floor * 1.8) * 9)
    },
    close() {
      stream.getTracks().forEach(t => t.stop())
      src.disconnect()
    },
  }
}

// Words come from the browser's own speech service. Not every browser has one, and on a phone it takes the mic
// away from the page, so there the voice keeps the mic and the words are left out.
const Speech = !matchMedia('(pointer: coarse)').matches && (window.SpeechRecognition || window.webkitSpeechRecognition)
export const hearsWords = !!Speech
export function listen(onText) {
  if (!Speech) return null
  const r = new Speech()
  let done = '',
    live = true,
    blocked = false
  r.lang = 'en-IN'
  r.continuous = true
  r.interimResults = true
  r.onresult = e => {
    let now = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) done += e.results[i][0].transcript + ' '
      else now += e.results[i][0].transcript
    }
    onText((done + now).replace(/\s+/g, ' ').trim()) // a lone space arrives before the first word
  }
  r.onerror = e => {
    if (e.error !== 'no-speech') blocked = true
  }
  r.onend = () => {
    if (live && !blocked)
      try {
        r.start()
      } catch {}
  }
  try {
    r.start()
  } catch {
    return null
  }
  return {
    stop() {
      live = false
      try {
        r.stop()
      } catch {}
    },
  }
}
