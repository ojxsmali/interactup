import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { watchArms } from './vision.js'

// Your arms, copied by 6,000 people. The camera is optional: the pointer works too.
export default function Copy({ scene, onBack }) {
  const preview = useRef(null)
  const camera = useRef(null)
  const back = useRef(null)
  const waving = useRef(null)
  const [state, setState] = useState('off') // off, starting, on, failed

  useEffect(() => {
    const arms = { left: 0, right: 0 }
    const show = () => scene.current.setArms(arms)
    const move = e => {
      if (camera.current) return
      const x = e.clientX / innerWidth,
        up = Math.max(0, 1 - e.clientY / innerHeight)
      Object.assign(arms, { left: up * Math.min(1, 2 * (1 - x)), right: up * Math.min(1, 2 * x) })
      show()
    }
    const tick = () => {
      const seen = camera.current?.seen()
      if (!seen) return
      arms.left += (seen.left - arms.left) * 0.35
      arms.right += (seen.right - arms.right) * 0.35
      show()
    }
    addEventListener('pointermove', move)
    gsap.ticker.add(tick)
    scene.current.setCopy(true)
    back.current.focus({ preventScroll: true })
    return () => {
      removeEventListener('pointermove', move)
      gsap.ticker.remove(tick)
      waving.current?.kill()
      scene.current.setCopy(false)
      camera.current?.close()
      camera.current = null
    }
  }, [])

  async function openCamera() {
    setState('starting')
    try {
      const c = await watchArms()
      if (!preview.current) return c.close()
      camera.current = c
      c.video.className = 'mirror'
      preview.current.replaceChildren(c.video)
      setState('on')
    } catch (e) {
      console.warn('Camera is off:', e.message)
      setState('failed')
    }
  }

  function wave() {
    const arms = { left: 0, right: 0 }
    waving.current?.kill()
    waving.current = gsap.to(arms, {
      left: 1,
      right: 1,
      duration: 0.35,
      yoyo: true,
      repeat: 3,
      ease: 'sine.inOut',
      onUpdate: () => scene.current.setArms(arms),
    })
  }

  return (
    <section className="view" data-view="copy">
      <h2 className="loud">Raise your hands.</h2>
      <div className="under">
        <p className="plate">
          {state === 'failed'
            ? 'We could not open a camera, so use your mouse or finger. Move it up to raise their arms.'
            : 'All 6,000 people copy you, front row first. Use your camera, or move your mouse or finger up and down.'}
        </p>
        <div className="acts">
          {state !== 'on' && (
            <button className="go" data-act="camera" onClick={openCamera} disabled={state === 'starting'}>
              {state === 'starting' ? 'Setting up' : 'Use my camera'}
            </button>
          )}
          <button className="quiet" data-act="wave" onClick={wave}>
            Send a wave
          </button>
          <button className="quiet" data-act="back" ref={back} onClick={onBack}>
            Back
          </button>
        </div>
      </div>
      <div className="mirror-frame" hidden={state !== 'on'} ref={preview} />
      <p className="sr" aria-live="polite">
        {state === 'on' && 'Camera on. The video stays on this device.'}
      </p>
    </section>
  )
}
