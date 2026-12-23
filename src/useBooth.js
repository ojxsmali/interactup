import { useRef, useState } from 'react'
import { applause, audio, listen, openMic } from './audio.js'
import { createEars } from './ears.js'
import { analyse, CROWD, nextCrowd, SECONDS } from './stats.js'
import { MIN_TALK } from './streak.js'
import { anotherTopic } from './topics.js'
import { watchEyes } from './vision.js'

const WHY = {
  NotAllowedError:
    'Your browser is blocking the microphone. Allow it from the icon beside the address bar, then try again.',
  NotFoundError: 'We could not find a microphone. Plug one in, then try again.',
  NotReadableError: 'Another app is using your microphone. Close it, then try again.',
}
const START = { count: 0, clock: SECONDS, caption: '', away: false }

export function useBooth({ scene, setVoice, onRealTalk }) {
  const [view, setView] = useState('idle')
  const [topic, setTopic] = useState('')
  const [why, setWhy] = useState('')
  const [live, setLive] = useState(START)
  const [result, setResult] = useState(null)
  const [coachEyes, setCoachEyes] = useState(false)
  const [starting, setStarting] = useState(false)
  const [holding, setHolding] = useState(false)
  const run = useRef(0)
  const finishNow = useRef(null)
  const held = useRef(false)

  function perform(id, mic, gaze, real) {
    let transcript = '',
      caption = '',
      crowd = 0,
      peak = 0,
      talkMs = 0,
      quiet = 0,
      longest = 0,
      seenMs = 0,
      lookMs = 0,
      awayFor = 0
    const words = real
      ? listen(t => {
          transcript = t
          caption = t.split(' ').slice(-12).join(' ')
        })
      : null
    setLive(START)
    setView('live')
    scene.current.thump()

    const ears = createEars()
    const began = performance.now()
    let last = began
    const finish = () => {
      clearInterval(timer)
      mic.close()
      gaze?.close()
      words?.stop()
      setVoice(0)
      if (id !== run.current) return
      const r = analyse({
        transcript,
        talkMs,
        longestSilenceMs: Math.max(longest, quiet) * 1000,
        peak,
        heardWords: !!words,
        seenMs,
        lookMs,
      })
      let lit = ''
      if (real)
        lit =
          r.talk >= MIN_TALK ? onRealTalk() : `Talk for ${MIN_TALK} seconds or more to light today's bulb.`
      setResult({ ...r, lit, real, watched: !!gaze })
      setView('done')
      scene.current.setCrowd(r.standing / CROWD)
      if (r.standing) applause(r.standing / CROWD)
    }
    // A timer, not animation frames, so the clock stays right if the tab is hidden.
    const timer = setInterval(() => {
      const now = performance.now(),
        dt = (now - last) / 1000
      last = now
      if (id !== run.current) return finish()
      const v = mic.level(),
        talking = v > 0.06,
        looking = gaze?.seen() ?? null,
        heard = ears(v, dt)
      if (talking) {
        talkMs += dt * 1000
        longest = Math.max(longest, quiet)
        quiet = 0
      } else quiet += dt
      if (heard === 'shout') scene.current.burst()
      if (heard === 'clap') scene.current.flash()
      if (looking !== null) seenMs += dt * 1000
      if (looking) lookMs += dt * 1000
      awayFor = looking === false ? awayFor + dt : 0
      crowd = nextCrowd(crowd, talking, quiet, dt)
      peak = Math.max(peak, crowd)
      setVoice(v)
      scene.current.setCrowd(crowd)
      setLive({
        count: Math.round(crowd * CROWD),
        clock: Math.max(0, Math.ceil(SECONDS - (now - began) / 1000)),
        caption,
        away: awayFor > 1.5,
      })
      if (now - began >= SECONDS * 1000) finish()
    }, 33)
    finishNow.current = finish
  }

  async function speak() {
    const id = ++run.current
    let mic, gaze
    setStarting(true)
    try {
      mic = await openMic()
      // The talk goes ahead without the camera if it is refused or missing.
      if (coachEyes) gaze = await watchEyes().catch(e => void console.warn('Eye contact is off:', e.message))
    } catch (e) {
      if (id !== run.current) return
      setWhy(WHY[e.name] ?? 'This browser would not give us a microphone. Try Chrome or Edge.')
      return setView('blocked')
    } finally {
      setStarting(false)
    }
    if (id !== run.current) {
      mic.close()
      gaze?.close()
      return
    }
    perform(id, mic, gaze, true)
  }

  function holdToSpeak() {
    held.current = false
    setHolding(true)
    const mic = {
      level: () => (held.current ? 0.45 + Math.sin(performance.now() / 90) * 0.25 : 0),
      close: () => setHolding(false),
    }
    perform(++run.current, mic, null, false)
  }

  return {
    view,
    topic,
    why,
    live,
    result,
    coachEyes,
    setCoachEyes,
    starting,
    holding,
    held,
    speak,
    holdToSpeak,
    finish: () => finishNow.current(),
    newTopic: () => setTopic(anotherTopic),
    open() {
      run.current++
      audio()
      setTopic(anotherTopic)
      setView('ready')
    },
    copyMe() {
      run.current++
      setView('copy')
    },
    leave() {
      run.current++
      setView('idle')
    },
  }
}
