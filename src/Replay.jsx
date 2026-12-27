import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { applause, playInHall } from './audio.js'
import { calm } from './motion.js'
import { CROWD } from './stats.js'

const SETTLE = calm.matches ? 0.4 : 3.1 // seconds for the camera to reach the last row

// Your talk again, seen and heard from the back of the hall.
export default function Replay({ take, scene, setVoice, onKind, onBack }) {
  const first = useRef(null)
  const [round, setRound] = useState(0)
  const [state, setState] = useState('flying') // flying, playing, over
  const [now, setNow] = useState({ count: 0, caption: '' })

  useEffect(() => {
    const { frames, sound } = take
    const length = frames.at(-1).t
    let hall = null,
      playing = false,
      stopped = false,
      began = 0,
      at = 0

    const tick = () => {
      if (!playing) return
      const t = hall ? hall.time() : (performance.now() - began) / 1000
      for (; at < frames.length - 1 && frames[at + 1].t <= t; at++) {
        if (frames[at].heard === 'shout') scene.current.burst()
        if (frames[at].heard === 'clap') scene.current.flash()
      }
      const { crowd, voice, caption } = frames[at]
      scene.current.setCrowd(crowd)
      scene.current.setThrough(t / length)
      hall?.comeCloser(t / length)
      setVoice(voice)
      setNow({ count: Math.round(crowd * CROWD), caption })
      if (t < length) return
      playing = false
      setVoice(0)
      if (crowd) applause(crowd)
      setState('over')
    }

    setState('flying')
    setNow({ count: 0, caption: '' })
    scene.current.setCrowd(0)
    scene.current.setThrough(0)
    scene.current.setShow('replay')
    const cue = gsap.delayedCall(SETTLE, async () => {
      const recording = await sound
      if (stopped) return
      if (recording) hall = playInHall(recording)
      began = performance.now()
      playing = true
      setState('playing')
    })
    gsap.ticker.add(tick)
    return () => {
      stopped = true
      cue.kill()
      gsap.ticker.remove(tick)
      hall?.stop()
      setVoice(0)
    }
  }, [take, round])

  useEffect(() => first.current?.focus({ preventScroll: true }), [state])

  if (state === 'over')
    return (
      <section className="view" data-view="replay">
        <h2 className="loud">That was you up there.</h2>
        <div className="under">
          <p>Now somebody else is walking on, feeling the way you did.</p>
          <div className="acts">
            <button className="go" data-act="kind" ref={first} onClick={onKind}>
              Be their kind face
            </button>
            <button className="quiet" onClick={() => setRound(round + 1)}>
              Play it again
            </button>
            <button className="quiet" data-act="result" onClick={onBack}>
              Back to my result
            </button>
          </div>
        </div>
      </section>
    )

  return (
    <section className="view" data-view="replay">
      <h2 className="loud">From back here, nobody can see your hands shake.</h2>
      <div className="under">
        <p className="caption">
          {now.caption ||
            (state === 'playing' ? `${now.count.toLocaleString('en-IN')} standing` : 'This is the last row.')}
        </p>
        <button className="quiet" data-act="result" ref={first} onClick={onBack}>
          Skip
        </button>
      </div>
    </section>
  )
}
