import { useEffect, useRef, useState } from 'react'
import { CIRCLES, COMMUNITY, GOALS } from '../content.js'
import Loud from '../Loud.jsx'
import { calm } from '../motion.js'
import { pendulums } from '../pendulums.js'

const sag = i => 4 * (i / (CIRCLES.length - 1)) * (1 - i / (CIRCLES.length - 1))

export default function Circles() {
  const [goal, setGoal] = useState('')
  const [picked, setPicked] = useState(0)
  const rope = useRef(null)
  const detail = useRef(null)
  const swing = useRef(null)
  const circle = CIRCLES[picked]
  const behavior = calm.matches ? 'auto' : 'smooth'

  useEffect(() => {
    swing.current = pendulums([...rope.current.querySelectorAll('button')], i => {
      setPicked(i)
      detail.current.scrollIntoView({ block: 'nearest', behavior })
    })
    return () => swing.current.stop()
  }, [])

  function choose(id) {
    const next = goal === id ? '' : id
    const fits = i => !next || CIRCLES[i].for.includes(next)
    const first = CIRCLES.findIndex((_, i) => fits(i))
    setGoal(next)
    setPicked(first)
    swing.current.shake(fits)
    rope.current.scrollTo({ left: rope.current.children[first].offsetLeft - 24, behavior })
  }

  return (
    <section className="field wine" id="circles">
      <Loud>Find your people.</Loud>
      <div className="ask">
        <p>I want to</p>
        <div className="choices" role="group" aria-label="What do you want?">
          {Object.entries(GOALS).map(([id, text]) => (
            <button
              key={id}
              type="button"
              className="choice"
              data-goal={id}
              aria-pressed={goal === id}
              onClick={() => choose(id)}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      <ul className="rope" ref={rope}>
        {CIRCLES.map((c, i) => (
          <li key={c.name} style={{ '--sag': sag(i) }}>
            <button
              type="button"
              className={goal && !c.for.includes(goal) ? 'flag up' : 'flag'}
              aria-pressed={i === picked}
            >
              <span>{c.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="circle" data-circle aria-live="polite" ref={detail}>
        <video
          key={circle.clip}
          src={`/clips/${circle.clip}.mp4`}
          autoPlay={!calm.matches}
          controls={calm.matches}
          muted
          loop
          playsInline
          aria-hidden={!calm.matches}
        />
        <h3>{circle.name}</h3>
        <p>{circle.text}</p>
        <a className="go" href={circle.link ?? COMMUNITY} target="_blank" rel="noopener">
          {circle.link ? `Apply for ${circle.name}` : 'Ask in the WhatsApp community'}
        </a>
      </div>
    </section>
  )
}
