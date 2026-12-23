let ctx
export const audio = () => {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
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
    step = 0.145,
    out = c.createGain(),
    noise = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate)
  noise.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1))
  out.gain.value = 0.5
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

// Words come from the browser's own speech service. Not every browser has one.
export function listen(onText) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!R) return null
  const r = new R()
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
    onText((done + now).replace(/\s+/g, ' '))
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
