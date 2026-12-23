import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Copy from './Copy.jsx'
import { applause, dhol, heartSound, thumpSound } from './audio.js'
import { calm } from './motion.js'
import Result from './Result.jsx'
import { createScene } from './scene.js'
import { toTop } from './scroll.js'
import Story from './Story.jsx'
import { beatAt, LAST_BEAT } from './story.js'
import { useBooth } from './useBooth.js'

const skip = () => {}
const NO_SCENE = {
  thump: skip,
  burst: skip,
  flash: skip,
  setArms: skip,
  setBooth: skip,
  setCopy: skip,
  setCrowd: skip,
  setStory: skip,
  setVoice: skip,
  snapshot: () => null,
}

export default function Stage({ ref, onRealTalk }) {
  const track = useRef(null)
  const stage = useRef(null)
  const canvas = useRef(null)
  const heart = useRef(null)
  const ready = useRef(null)
  const holder = useRef(null)
  const scene = useRef(NO_SCENE)
  const sound = useRef(false)
  const [soundOn, setSoundOn] = useState(false)
  const [flat, setFlat] = useState(false)
  const [beat, setBeat] = useState(0)

  const booth = useBooth({
    scene,
    onRealTalk,
    setVoice(v) {
      document.documentElement.style.setProperty('--voice', v.toFixed(3)) // the clock and the logo use it
      scene.current.setVoice(v)
    },
  })
  const idle = booth.view === 'idle'

  useEffect(() => {
    try {
      scene.current = createScene(canvas.current, {
        onThump: thumpSound,
        onHeart(strength) {
          if (stage.current.dataset.state !== 'idle') return
          if (sound.current) heartSound(strength)
          if (!calm.matches)
            gsap.fromTo(
              heart.current,
              { scale: 1.035 },
              { scale: 1, duration: 0.5, ease: 'elastic.out(1.4, .4)' },
            )
        },
      })
    } catch (e) {
      console.warn('3D is off:', e.message)
      setFlat(true)
    }
  }, [])

  // Scrolling moves you from the dark hall to the full house.
  useGSAP(
    () => {
      if (!idle) return
      let before = -1
      const tell = p => {
        const now = beatAt(p)
        scene.current.setStory(p)
        setBeat(now)
        if (now === LAST_BEAT && before !== LAST_BEAT && sound.current) {
          applause(1)
          dhol()
        }
        before = now
      }
      tell(0)
      ScrollTrigger.create({
        trigger: track.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: t => tell(t.progress),
        onRefresh: t => tell(t.progress),
      })
    },
    { dependencies: [idle], revertOnUpdate: true },
  )

  // The booth fills one screen, so the long scroll track folds away while it is open.
  useEffect(() => {
    scene.current.setBooth(!idle)
    toTop()
    ScrollTrigger.refresh()
  }, [idle])

  useEffect(() => {
    if (booth.view === 'ready') ready.current.focus({ preventScroll: true })
    if (booth.holding) holder.current.focus({ preventScroll: true })
  }, [booth.view, booth.holding])

  function start() {
    toTop()
    scene.current.setCrowd(0)
    booth.open()
  }
  function home() {
    booth.leave()
    toTop()
  }
  useImperativeHandle(ref, () => ({ start, home }))

  const hold = down => () => {
    booth.held.current = down
    holder.current?.classList.toggle('down', down)
  }
  const holdKey = down => e => {
    if (e.code !== 'Space' && e.code !== 'Enter') return
    e.preventDefault()
    hold(down)()
  }

  return (
    <div className={idle ? 'track' : 'track short'} id="top" ref={track}>
      <div className={flat ? 'stage flat' : 'stage'} data-state={booth.view} ref={stage}>
        <canvas className="scene" aria-hidden="true" ref={canvas} />

        {idle && <Story beat={beat} onStart={start} onCopy={booth.copyMe} heartRef={heart} />}

        {booth.view === 'copy' && <Copy scene={scene} onBack={home} />}

        {booth.view === 'ready' && (
          <section className="view" data-view="ready">
            <h2 className="loud topic" data-topic aria-live="polite">
              {booth.topic}
            </h2>
            <div className="under">
              <p>
                Speak for 30 seconds. The longer you keep talking, the more people stand. Shout to throw
                petals, clap to flash the lights. Your voice is never recorded here; your browser's speech
                service turns your words into text.
              </p>
              <div className="acts">
                <button
                  className="go"
                  data-act="speak"
                  ref={ready}
                  onClick={booth.speak}
                  disabled={booth.starting}
                >
                  {booth.starting ? 'Setting up' : "I'm ready"}
                </button>
                <button className="quiet" data-act="topic" onClick={booth.newTopic}>
                  Different topic
                </button>
              </div>
              <label className="eyes">
                <input
                  type="checkbox"
                  data-eyes
                  checked={booth.coachEyes}
                  onChange={e => booth.setCoachEyes(e.target.checked)}
                />
                <span>
                  Coach my eye contact too. It uses your camera and an AI model that runs on this device, so
                  the video never leaves it.
                </span>
              </label>
            </div>
          </section>
        )}

        {booth.view === 'live' && (
          <section className="view" data-view="live">
            <p className="topic-line">{booth.topic}</p>
            <div className="now">
              <p className="loud clock" role="timer" data-clock>
                {booth.live.clock}
              </p>
              <div className="side">
                <p className="count" data-count>
                  {booth.live.count.toLocaleString('en-IN')} standing
                </p>
                <p className="caption">
                  {booth.live.away ? 'Look up. They are still with you.' : booth.live.caption}
                </p>
                <button className="quiet" data-act="stop" onClick={booth.finish}>
                  Finish early
                </button>
              </div>
            </div>
          </section>
        )}

        {booth.view === 'blocked' && (
          <section className="view" data-view="blocked">
            <h2 className="loud">No mic yet.</h2>
            <div className="under">
              <p>{booth.why}</p>
              <div className="acts">
                <button className="go" data-act="speak" onClick={booth.speak}>
                  Try the mic again
                </button>
                <button className="quiet" data-act="hold" onClick={booth.holdToSpeak}>
                  Play without a mic
                </button>
              </div>
            </div>
          </section>
        )}

        {booth.view === 'done' && (
          <Result
            result={booth.result}
            topic={booth.topic}
            snapshot={() => scene.current.snapshot()}
            onAgain={start}
          />
        )}

        {booth.holding && (
          <button
            className="holder"
            data-hold
            ref={holder}
            onPointerDown={hold(true)}
            onPointerUp={hold(false)}
            onPointerCancel={hold(false)}
            onPointerLeave={hold(false)}
            onBlur={hold(false)}
            onKeyDown={holdKey(true)}
            onKeyUp={holdKey(false)}
          >
            Hold to speak
          </button>
        )}
        {idle && (
          <button
            className="hint"
            data-act="sound"
            aria-pressed={soundOn}
            onClick={() => {
              sound.current = !soundOn
              setSoundOn(!soundOn)
              if (!soundOn) heartSound(0.8)
            }}
          >
            {soundOn ? 'Sound off' : 'Turn on the sound'}
          </button>
        )}
      </div>
    </div>
  )
}
