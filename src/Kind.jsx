import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { applause, dhol } from './audio.js'
import { COMMUNITY } from './content.js'
import { calm } from './motion.js'
import { watchKindness } from './vision.js'

const HOLD_FOR = 4 // seconds of kindness until they can speak
const TAP = 0.14
const LINES = ['Hi.', 'This is my first time on a stage.', 'I nearly went home.', 'I am glad I stayed.']

// The opening, turned around: you are in the audience and somebody else has frozen.
export default function Kind({ scene, onStart, onBack }) {
  const preview = useRef(null)
  const camera = useRef(null)
  const button = useRef(null)
  const held = useRef(false)
  const courage = useRef(0)
  const [state, setState] = useState('walking') // walking, frozen, speaking, over
  const [line, setLine] = useState('')
  const [cam, setCam] = useState('off') // off, starting, on, failed

  // They walk on and freeze.
  useEffect(() => {
    const act = { walk: 0, courage: 0, bloom: 0, talk: 0 }
    const show = () => scene.current.setAct(act)
    scene.current.setCrowd(0)
    scene.current.setShow('kind')
    const entrance = gsap.to(act, {
      walk: 1,
      delay: calm.matches ? 0 : 2,
      duration: calm.matches ? 0 : 3.6,
      ease: 'sine.inOut',
      onUpdate: show,
      onComplete: () => setState('frozen'),
    })
    return () => {
      entrance.kill()
      camera.current?.close()
      camera.current = null
    }
  }, [])

  // Kindness from the button or the camera gives them their voice back.
  useEffect(() => {
    if (state !== 'frozen') return
    const tick = (time, ms) => {
      const kind = held.current || camera.current?.seen()
      const step = Math.min(ms, 100) / 1000
      courage.current = Math.min(1, Math.max(0, courage.current + (kind ? step / HOLD_FOR : -step / 30)))
      scene.current.setAct({ courage: courage.current })
      button.current?.style.setProperty('--given', courage.current)
      if (courage.current === 1) setState('speaking')
    }
    gsap.ticker.add(tick)
    button.current.focus({ preventScroll: true })
    return () => gsap.ticker.remove(tick)
  }, [state])

  useEffect(() => {
    if (state !== 'speaking') return
    camera.current?.close()
    camera.current = null
    const act = { bloom: 0, talk: 0 }
    const show = () => scene.current.setAct(act)
    const speech = gsap.timeline({ onUpdate: show, onComplete: () => setState('over') })
    LINES.forEach((words, i) => {
      speech
        .call(setLine, [words], '+=0.5')
        .to(act, { talk: 1, duration: 0.2 })
        .to(act, { talk: 0, duration: 0.3 }, `+=${0.4 + words.length * 0.045}`)
      if (i === 1)
        speech
          .to(act, { bloom: 1, duration: calm.matches ? 0 : 7, ease: 'sine.inOut' }, '<')
          .call(applause, [0.4], '<2')
    })
    speech.call(() => (applause(1), dhol()), [], '+=0.4').to({}, { duration: 1.6 })
    return () => speech.kill()
  }, [state])

  async function openCamera() {
    setCam('starting')
    try {
      const c = await watchKindness()
      if (!preview.current) return c.close()
      camera.current = c
      c.video.className = 'mirror'
      preview.current.replaceChildren(c.video)
      setCam('on')
    } catch (e) {
      console.warn('Camera is off:', e.message)
      setCam('failed')
    }
  }

  const hold = down => () => (held.current = down)
  const holdKey = down => e => {
    if (e.code !== 'Space' && e.code !== 'Enter') return
    e.preventDefault()
    held.current = down
  }

  if (state === 'over')
    return (
      <section className="view" data-view="kind">
        <h2 className="loud">Someone needed one kind face. Today it was you.</h2>
        <div className="under">
          <p className="plate">That is all InteractUp is: people who stay in their seats for each other. It is free to join.</p>
          <div className="acts">
            <a className="go" data-act="join" href={COMMUNITY} target="_blank" rel="noopener">
              Join free on WhatsApp
            </a>
            <button className="quiet" onClick={onStart}>
              Take the mic
            </button>
            <button className="quiet" data-act="back" onClick={onBack}>
              Back to the start
            </button>
          </div>
        </div>
      </section>
    )

  return (
    <section className="view" data-view="kind">
      {state === 'walking' && (
        <>
          <h2 className="loud">Now you're in the audience.</h2>
          <div className="under">
            <p>Someone new is walking on. You know exactly how this feels.</p>
          </div>
        </>
      )}
      {state === 'frozen' && (
        <>
          <h2 className="loud">They've lost their first line.</h2>
          <div className="under">
            <p>
              {cam === 'failed'
                ? 'We could not open a camera, so use the button.'
                : cam === 'on'
                  ? 'Smile at them, or raise a hand. The video stays on this device.'
                  : 'They are looking for one kind face. Let it be yours.'}
            </p>
            <div className="acts">
              <button
                className="go give"
                data-act="give"
                ref={button}
                onPointerDown={hold(true)}
                onPointerUp={hold(false)}
                onPointerCancel={hold(false)}
                onPointerLeave={hold(false)}
                onBlur={hold(false)}
                onKeyDown={holdKey(true)}
                onKeyUp={holdKey(false)}
                onClick={() => (courage.current = Math.min(1, courage.current + TAP))}
              >
                Hold to smile at them
              </button>
              {cam !== 'on' && (
                <button
                  className="quiet"
                  data-act="camera"
                  onClick={openCamera}
                  disabled={cam === 'starting'}
                >
                  {cam === 'starting' ? 'Setting up' : 'Smile with my camera'}
                </button>
              )}
            </div>
          </div>
        </>
      )}
      {state === 'speaking' && (
        <p className="loud line" aria-live="polite">
          {line && `“${line}”`}
        </p>
      )}
      <div className="mirror-frame" hidden={cam !== 'on' || state !== 'frozen'} ref={preview} />
    </section>
  )
}
