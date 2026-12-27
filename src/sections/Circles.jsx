import { useEffect, useRef, useState } from 'react'
import { CIRCLES, GOALS } from '../content.js'
import Join from '../Join.jsx'
import Loud from '../Loud.jsx'
import { calm } from '../motion.js'

const behavior = calm.matches ? 'auto' : 'smooth'

// Thirteen doors along a corridor. Each one opens onto InteractUp's own clip of that group.
export default function Circles({ way }) {
  const [goal, setGoal] = useState('')
  const [picked, setPicked] = useState(0)
  const hall = useRef(null)
  const circle = CIRCLES[picked]
  const fits = (c, id) => !id || c.for.includes(id)

  function open(i) {
    setPicked(i)
    const door = hall.current.children[i]
    // On a phone the corridor scrolls, so the open door is brought to the middle once it has widened.
    setTimeout(() => {
      const { scrollWidth, clientWidth } = hall.current
      if (scrollWidth > clientWidth + 4)
        hall.current.scrollTo({ left: door.offsetLeft - (clientWidth - door.offsetWidth) / 2, behavior })
    }, 60)
  }
  function choose(id) {
    setGoal(id)
    open(CIRCLES.findIndex(c => fits(c, id)))
  }
  useEffect(() => {
    if (way?.goal) choose(way.goal)
  }, [way])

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
              onClick={() => choose(goal === id ? '' : id)}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      <ul className="corridor" ref={hall}>
        {CIRCLES.map((c, i) => (
          <li key={c.name} className={['bay', i === picked && 'open', !fits(c, goal) && 'dark'].filter(Boolean).join(' ')}>
            <i className="lamp" />
            <div className="room">
              {i === picked && (
                <video
                  src={`/clips/${c.clip}.mp4`}
                  autoPlay={!calm.matches}
                  controls={calm.matches}
                  muted
                  loop
                  playsInline
                  aria-hidden={!calm.matches}
                />
              )}
            </div>
            <button type="button" className="door" aria-pressed={i === picked} onClick={() => open(i)}>
              <b aria-hidden="true">{i + 1}</b>
              <span>{c.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="circle" data-circle aria-live="polite">
        <h3>{circle.name}</h3>
        <p>{circle.text}</p>
        <Join circle={circle} className="go" />
      </div>
    </section>
  )
}
