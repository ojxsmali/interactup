import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Copy from './Copy.jsx'
import { applause, dhol, hearsWords, heartSound, shatterSound, soundIsOn, thumpSound } from './audio.js'
import Kind from './Kind.jsx'
import { calm } from './motion.js'
import Replay from './Replay.jsx'
import Result from './Result.jsx'
import { createScene } from './scene.js'
import { toTop } from './scroll.js'
import Sound from './Sound.jsx'
import Story from './Story.jsx'
import { beatAt, LAST_BEAT } from './story.js'
import { useBooth } from './useBooth.js'

const skip = () => {}
const NO_SCENE = {
  thump: skip,
  burst: skip,
  flash: skip,
  setAct: skip,
  setArms: skip,
  setBooth: skip,
  setCopy: skip,
  setCourage: skip,
  setCrowd: skip,
  setFrozen: skip,
  setShow: skip,
  setThrough: skip,
  setStory: skip,
  setTalk: skip,
  setVoice: skip,
  snapshot: () => null,
}

export default function Stage({ ref, dare, onRealTalk, onWay }) {
  const track = useRef(null)
  const stage = useRef(null)
  const canvas = useRef(null)
  const heart = useRef(null)
  const ready = useRef(null)
  const holder = useRef(null)
  const scene = useRef(NO_SCENE)
  const [flat, setFlat] = useState(false)
  const [beat, setBeat] = useState(0)

  const setVoice = v => {
    document.documentElement.style.setProperty('--voice', v.toFixed(3)) // the clock and the logo use it
    scene.current.setVoice(v)
  }
  const booth = useBooth({ scene, onRealTalk, setVoice, challenge: dare })
  const idle = booth.view === 'idle'

  useEffect(() => {
    try {
      scene.current = createScene(canvas.current, {
        onThump: thumpSound,
        onShatter: shatterSound,
        onHeart(strength) {
          const { state } = stage.current.dataset
          if (state === 'kind') return heartSound(strength)
          if (state !== 'idle') return
          if (soundIsOn()) heartSound(strength)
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
        if (now === LAST_BEAT && before !== LAST_BEAT && soundIsOn()) {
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
    if (booth.view !== 'replay' && booth.view !== 'kind') scene.current.setShow(null)
    scene.current.setTalk(booth.view)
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
  function beKind() {
    toTop()
    booth.beKind()
  }
  useImperativeHandle(ref, () => ({ start, home, beKind }))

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

        {idle && <Story beat={beat} dare={booth.dare} onStart={start} onCopy={booth.copyMe} onWay={onWay} heartRef={heart} />}

        {booth.view === 'copy' && <Copy scene={scene} onBack={home} />}

        {booth.view === 'ready' && (
          <section className="view" data-view="ready">
            <h2 className="loud topic" data-topic aria-live="polite">
              {booth.topic}
            </h2>
            <div className="under">
              <p>
                Speak for 30 seconds. Your voice breaks the shadow and the hall grows around you. Pause after a
                good line and time stops. Shout for petals, clap for lights. You can hear yourself back later.
                That recording stays in this tab and goes when you leave.
                {hearsWords && " Your browser's speech service turns your words into text."}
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
                  Coach my eye contact too. An AI model on this device watches your camera, and the video never
                  leaves it.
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
                {booth.dare?.stood > 0 && (
                  <p className="rival">
                    {booth.dare.from} had {booth.dare.stood.toLocaleString('en-IN')}
                  </p>
                )}
                <p className="caption">
                  <span>{booth.live.cue || booth.live.caption}</span>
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
            dare={booth.dare}
            snapshot={() => scene.current.snapshot()}
            onAgain={start}
            onReplay={booth.replay}
          />
        )}

        {booth.view === 'replay' && (
          <Replay
            take={booth.take}
            scene={scene}
            setVoice={setVoice}
            onKind={beKind}
            onBack={booth.backToResult}
          />
        )}

        {booth.view === 'kind' && <Kind scene={scene} onStart={start} onBack={home} />}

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
        {idle && <Sound className="hint" />}
      </div>
    </div>
  )
}
