import { useEffect, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { shatterSound, soundIsOn } from '../audio.js'
import Brake from '../Brake.jsx'
import Loud from '../Loud.jsx'
import { calm } from '../motion.js'
import { drawRidePhoto } from '../poster.js'
import { rideSound } from '../ride/sound.js'
import { glideTo } from '../scroll.js'
import Sound from '../Sound.jsx'

// [the sign on the arch, what you read as you reach it]
const STEPS = [
  ['Your first minute', 'The climb. One minute, a small friendly group, and everyone else is shaking too.'],
  ['Debate night', 'The drop. Someone disagrees with you and there is no time left to be scared.'],
  ['Mock press', 'The loop. Questions come from every side and you stay the right way up.'],
  ['Storytelling', 'The tunnel. Someone on the walls finds the courage to stand up, and it is morning outside.'],
  ['Theatre', 'The last run. The sun is up, the curtain is opening, and they are here for you.'],
]
const SECONDS = 50 // the whole ride, when it runs by itself

export default function Ride() {
  const section = useRef(null)
  const canvas = useRef(null)
  const sound = useRef(null)
  const [step, setStep] = useState(-1)
  const [photo, setPhoto] = useState(null)
  const [ended, setEnded] = useState(false)
  const [[broken, doubts], setBroken] = useState([0, 0]) // doubts smashed, out of how many
  const [built, setBuilt] = useState(false)
  const riding = useRef(null) // where the finger went down, once the ride runs by itself
  const [still, setStill] = useState(calm.matches) // a plain list, for reduced motion or no 3D

  useGSAP(
    () => {
      if (still) return
      let coaster, stops,
        progress = 0,
        gone = false
      const move = () => {
        coaster.ride(progress)
        setStep(stops.findLastIndex(at => progress > at))
        setEnded(progress > 0.955)
      }
      const start = async () => {
        try {
          const [ride] = await Promise.all([
            import('../coaster.js'),
            document.fonts.load('600 100px "Bodoni Moda Variable"'),
          ])
          if (gone) return
          stops = ride.stops
          coaster = await ride.createCoaster(canvas.current, STEPS.map(([name]) => name), {
            onPhoto: async view => setPhoto(URL.createObjectURL(await drawRidePhoto(view))),
            onSmash(...count) {
              setBroken(count)
              if (soundIsOn()) shatterSound()
            },
            onLaunch: () => sound.current?.firework(),
            onGate: (...gate) => sound.current?.gate(...gate),
            onMove(now) {
              if (soundIsOn()) sound.current ??= rideSound()
              sound.current?.set(now)
            },
          })
          if (gone) coaster.stop()
          else {
            move()
            setBuilt(true)
          }
        } catch (e) {
          console.warn('The ride is off:', e)
          setStill(true)
        }
      }
      // Built well before it is needed, a little at a time.
      ScrollTrigger.create({ trigger: section.current, start: 'top 480%', once: true, onEnter: start })
      ScrollTrigger.create({
        trigger: section.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate(self) {
          progress = self.progress
          if (coaster) move()
        },
        onToggle: ({ isActive }) => !isActive && sound.current?.quiet(),
      })
      return () => {
        gone = true
        coaster?.stop()
        sound.current?.stop()
        sound.current = null
      }
    },
    { scope: section, dependencies: [still], revertOnUpdate: true },
  )
  useEffect(() => () => photo && URL.revokeObjectURL(photo), [photo])

  function letGo() {
    sound.current?.brake()
    glide()
  }
  function glide() {
    riding.current ??= 0
    const { offsetTop, offsetHeight } = section.current
    glideTo(offsetTop + offsetHeight - innerHeight, SECONDS)
  }
  // A tap or a sideways look also stops the glide on a phone. Only a real scroll should.
  function onTouchEnd(e) {
    if (riding.current === null) return
    if (Math.abs(e.changedTouches[0].clientY - riding.current) < 30) setTimeout(glide, 60)
    else riding.current = null
  }

  // Turning the phone stops the glide too. It goes on once the page has found its place again.
  useEffect(() => {
    const turned = matchMedia('(orientation: portrait)')
    const goOn = () => {
      const { top, bottom } = section.current.getBoundingClientRect()
      if (riding.current !== null && top <= 0 && bottom > innerHeight) glide()
    }
    const onTurn = () => setTimeout(goOn, 500)
    turned.addEventListener('change', onTurn)
    return () => turned.removeEventListener('change', onTurn)
  }, [])

  return (
    <section className={still ? 'ride still' : 'ride'} id="ride" ref={section}>
      <div
        className={built ? 'seat built' : 'seat'}
        onTouchStart={e => riding.current !== null && (riding.current = e.touches[0].clientY)}
        onTouchEnd={onTouchEnd}
      >
        <canvas ref={canvas} aria-hidden="true" />
        <div className={step < 0 ? 'ride-title' : 'ride-title gone'} inert={step >= 0 && !still}>
          <Loud>Stage fear is a ride.</Loud>
          <p className="lead">These are the rounds you go through at InteractUp. Scroll to ride, or let go.</p>
          {!still && <Brake onRelease={letGo} />}
        </div>
        <ol className="stops">
          {STEPS.map(([name, text], i) => (
            <li key={name} className={i === step && !ended ? 'on' : ''}>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        {!still && photo && (
          <figure className={ended ? 'snap on' : 'snap'} inert={!ended}>
            <img src={photo} alt="Your ride photo: six riders with their hands in the air at the top of the drop" />
            <figcaption>
              <p>They caught you at the drop. Hands up, not hiding.</p>
              {broken > 0 && (
                <p className="tally">
                  You broke {broken} of {doubts} doubts on the way.
                </p>
              )}
              <a className="go" href={photo} download="interactup-ride.png">
                Save my ride photo
              </a>
            </figcaption>
          </figure>
        )}
        {!still && (
          <>
            <p className={step > 0 && step < 3 ? 'doubts on' : 'doubts'} role="status">
              {broken ? (
                `${broken} of ${doubts} doubts broken`
              ) : (
                <>
                  Press a doubt to break it. <span className="wide">Press the sky to light it up.</span>
                </>
              )}
            </p>
            <div className="ride-tools">
              <Sound className="ride-tool" />
              <a className="ride-tool skip-ride" href="#circles">
                Skip the ride
              </a>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
