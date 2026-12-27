import { useEffect, useRef, useState } from 'react'
import { TEAM } from '../content.js'
import Loud from '../Loud.jsx'
import { calm } from '../motion.js'

const TURN = 3200 // ms each person has the light before it moves on

// The curtain call: the spot goes along the line, or stays with whoever you choose.
export default function Team() {
  const [lit, setLit] = useState(4)
  const [mine, setMine] = useState(false) // true once the visitor touches the line or picks someone
  const [here, setHere] = useState(false)
  const line = useRef(null)
  const person = TEAM[lit]

  useEffect(() => {
    // Opens once the heading reaches the middle of the screen, however short the screen is.
    const seen = new IntersectionObserver(([e]) => setHere(e.isIntersecting), { rootMargin: '0px 0px -45% 0px' })
    seen.observe(line.current.closest('section'))
    return () => seen.disconnect()
  }, [])
  useEffect(() => {
    if (!here || mine || calm.matches) return
    const timer = setInterval(() => setLit(i => (i + 1) % TEAM.length), TURN)
    return () => clearInterval(timer)
  }, [here, mine])
  useEffect(() => {
    const { scrollWidth, clientWidth, children } = line.current
    if (scrollWidth <= clientWidth + 4) return
    const { offsetLeft, offsetWidth } = children[lit]
    line.current.scrollTo({ left: offsetLeft - (clientWidth - offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' })
  }, [lit])

  const light = i => () => {
    setMine(true)
    setLit(i)
  }

  return (
    <section className={here ? 'field night call up' : 'field night call'} id="team">
      <div className="drapes" aria-hidden="true">
        <i />
        <i />
      </div>
      <Loud>Take a bow.</Loud>
      <p className="lead">The 2026 to 2027 national core committee. Also on it: Ankur, Tauheed and Dhruv.</p>
      <p className="bow" key={person.name} aria-live={mine ? 'polite' : 'off'}>
        <strong>{person.name}</strong>
        <span>
          {person.role}. <em>{person.trait}.</em>
        </span>
      </p>
      <ul className="lineup" ref={line} onPointerDown={() => setMine(true)}>
        {TEAM.map((m, i) => (
          <li key={m.name} style={{ '--size': m.size }} className={i === lit ? 'lit' : undefined}>
            <button aria-pressed={i === lit} onClick={light(i)} onPointerEnter={e => e.pointerType === 'mouse' && light(i)()}>
              <img src={`/team/${m.name.toLowerCase()}.webp`} alt="" loading="lazy" />
              <span>{m.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
