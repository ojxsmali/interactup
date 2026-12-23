import { useEffect, useRef, useState } from 'react'
import { EVENTS } from '../content.js'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import Loud from '../Loud.jsx'
import { calm } from '../motion.js'
import { throwable } from '../throwable.js'

const scatter = i => ({
  '--col': i % 7,
  '--row': Math.floor(i / 7),
  '--tilt': `${((i * 37) % 13) - 6}deg`,
  '--nudge': `${((i * 53) % 9) * 7 - 28}px`,
})

export default function Events() {
  const wall = useRef(null)
  const dialog = useRef(null)
  const [[file, title], setOpen] = useState(EVENTS[0])

  // Posters slap onto the wall one after another, and the wall takes each hit.
  useGSAP(
    () => {
      if (calm.matches) return
      gsap
        .timeline({ scrollTrigger: { trigger: wall.current, start: 'top 72%', once: true } })
        .from(wall.current.children, {
          scale: 2.7,
          rotation: i => (i % 2 ? 24 : -24),
          opacity: 0,
          duration: 0.24,
          ease: 'power3.in',
          stagger: 0.1,
          clearProps: 'transform,opacity',
        })
        .fromTo(
          wall.current,
          { y: 0 },
          { y: 7, duration: 0.05, yoyo: true, repeat: 27, clearProps: 'transform' },
          0.24,
        )
    },
    { scope: wall },
  )

  useEffect(() => {
    let top = 1
    const undo = [...wall.current.children].map((li, i) =>
      throwable(li.firstChild, wall.current, {
        onTop: () => (li.style.zIndex = ++top),
        onOpen() {
          setOpen(EVENTS[i])
          dialog.current.showModal()
        },
      }),
    )
    return () => undo.forEach(fn => fn())
  }, [])

  return (
    <section className="field night" id="events">
      <Loud>Look who came.</Loud>
      <p className="lead">
        Leaders from Bain, Paytm and Volvo, and a lot of loud debates.{' '}
        <span className="wide">Pick up a poster and throw it, or click one to read it.</span>
        <span className="narrow">Swipe along, and tap a poster to read it.</span>
      </p>
      <ul className="wall" ref={wall}>
        {EVENTS.map(([name, alt], i) => (
          <li key={name} style={scatter(i)}>
            <button className="sheet" type="button">
              <img src={`/events/${name}.webp`} alt={alt} loading="lazy" draggable={false} />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        className="poster"
        data-poster
        aria-label="Event poster"
        ref={dialog}
        onClick={e => e.target.tagName !== 'IMG' && dialog.current.close()}
      >
        <img src={`/events/${file}.webp`} alt={title} loading="lazy" />
        <button className="go" type="button">
          Close
        </button>
      </dialog>
    </section>
  )
}
