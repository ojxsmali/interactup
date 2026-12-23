import { useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { createCoaster } from '../coaster.js'
import Loud from '../Loud.jsx'
import { calm } from '../motion.js'

// [where the arch stands, its sign, what you read as you reach it]
const STEPS = [
  [
    0.1,
    'Your first minute',
    'The climb. One minute, a small friendly group, and everyone else is shaking too.',
  ],
  [0.3, 'Debate night', 'The drop. Someone disagrees with you and there is no time left to be scared.'],
  [0.45, 'Mock press', 'The loop. Questions come from every side and you stay the right way up.'],
  [0.74, 'Storytelling', 'The hill. You hear people laugh, and you slow down to enjoy it.'],
  [0.91, 'Theatre', 'The last run. The lights are on you, and you want to go again.'],
]

export default function Ride() {
  const section = useRef(null)
  const canvas = useRef(null)
  const [step, setStep] = useState(-1)
  const [still, setStill] = useState(calm.matches) // a plain list, for reduced motion or no 3D

  useGSAP(
    () => {
      if (still) return
      let coaster
      const start = async () => {
        await document.fonts.load('600 100px "Bodoni Moda Variable"')
        try {
          coaster = createCoaster(canvas.current, STEPS)
        } catch (e) {
          console.warn('The ride is off:', e.message)
          setStill(true)
        }
      }
      // Built just before it is needed, so the first screen loads fast.
      ScrollTrigger.create({ trigger: section.current, start: 'top 250%', once: true, onEnter: start })
      ScrollTrigger.create({
        trigger: section.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate({ progress }) {
          coaster?.ride(progress * 0.985)
          setStep(STEPS.findLastIndex(([at]) => progress > at - 0.07))
        },
      })
    },
    { scope: section, dependencies: [still], revertOnUpdate: true },
  )

  return (
    <section className={still ? 'ride still' : 'ride'} id="ride" ref={section}>
      <div className="seat">
        <canvas ref={canvas} aria-hidden="true" />
        <div className={step < 0 ? 'ride-title' : 'ride-title gone'}>
          <Loud>Stage fear is a ride.</Loud>
          <p className="lead">These are the rounds you go through at InteractUp. Keep scrolling, hands up.</p>
        </div>
        <ol className="stops">
          {STEPS.map(([, name, text], i) => (
            <li key={name} className={i === step ? 'on' : ''}>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        {!still && (
          <a className="skip-ride" href="#circles">
            Skip the ride
          </a>
        )}
      </div>
    </section>
  )
}
