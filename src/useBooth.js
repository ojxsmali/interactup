import { useRef, useState } from 'react'
import { applause, audio, listen, openMic } from './audio.js'
import { createEars, createPause } from './ears.js'
import { analyse, BREAKS, CROWD, nextCrowd, SECONDS, standing } from './stats.js'
import { MIN_TALK } from './streak.js'
import { anotherTopic } from './topics.js'
import { watchEyes } from './vision.js'

const WHY = {
  NotAllowedError:
    'Your browser is blocking the microphone. Allow it from the icon beside the address bar, then try again.',
  NotFoundError: 'We could not find a microphone. Plug one in, then try again.',
  NotReadableError: 'Another app is using your microphone. Close it, then try again.',
}
const START = { count: 0, clock: SECONDS, caption: '', cue: '' }

export function useBooth({ scene, setVoice, onRealTalk, challenge }) {
  const [view, setView] = useState('idle')
  const [topic, setTopic] = useState('')
  const [dare, setDare] = useState(challenge) // a friend's topic and score, until you pick another topic
  const [why, setWhy] = useState('')
  const [live, setLive] = useState(START)
  const [result, setResult] = useState(null)
  const [take, setTake] = useState(null) // the last talk, kept in memory for the replay
  const [coachEyes, setCoachEyes] = useState(false)
  const [starting, setStarting] = useState(false)
  const [holding, setHolding] = useState(false)
  const run = useRef(0)
  const finishNow = useRef(null)
  const held = useRef(false)

  function perform(id, mic, gaze, real) {
    let transcript = '',
      caption = '',
      courage = 0,
      broken = false,
      peak = 0,
      passedAt = 0,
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

    const ears = createEars(),
      pause = createPause()
    const frames = []
    const stopTape = mic.record?.()
    const began = performance.now()
    let last = began
    const finish = () => {
      clearInterval(timer)
      const sound = stopTape?.()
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
      setTake({ frames, sound })
      setView('done')
      scene.current.setCrowd(r.standing / CROWD)
      scene.current.setFrozen(false)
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
        heard = ears(v, dt),
        // While the shadow stands, silence only feeds it. After that, a pause is yours to use.
        frozen = pause(talking, dt) && broken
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
      if (!frozen) courage = nextCrowd(courage, talking, quiet, dt)
      broken ||= courage >= BREAKS
      const crowd = standing(courage)
      peak = Math.max(peak, crowd)
      if (real && !passedAt && dare?.stood && peak * CROWD > dare.stood) {
        passedAt = now
        scene.current.burst()
      }
      frames.push({ t: (now - began) / 1000, voice: v, crowd, caption, heard })
      setVoice(v)
      scene.current.setCrowd(crowd)
      scene.current.setCourage(courage)
      scene.current.setFrozen(frozen)
      setLive({
        count: Math.round(crowd * CROWD),
        clock: Math.max(0, Math.ceil(SECONDS - (now - began) / 1000)),
        caption,
        cue: frozen
          ? 'Hold it. They are waiting for your next word.'
          : awayFor > 1.5
            ? 'Look up. They are still with you.'
            : !broken && (quiet > 1 || !caption)
              ? 'It feeds on silence. Keep talking.'
              : passedAt && now - passedAt < 2500
                ? `${dare.from} is behind you now.`
                : '',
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
    dare,
    why,
    live,
    result,
    take,
    coachEyes,
    setCoachEyes,
    starting,
    holding,
    held,
    speak,
    holdToSpeak,
    finish: () => finishNow.current(),
    newTopic() {
      setDare(null)
      setTopic(anotherTopic)
    },
    open() {
      run.current++
      audio()
      setTake(null)
      setTopic(dare?.topic ?? anotherTopic)
      setView('ready')
    },
    copyMe() {
      run.current++
      setView('copy')
    },
    replay: () => setView('replay'),
    backToResult() {
      scene.current.setCrowd(result.standing / CROWD)
      setView('done')
    },
    beKind() {
      run.current++
      audio()
      setView('kind')
    },
    leave() {
      run.current++
      setTake(null)
      setView('idle')
    },
  }
}
