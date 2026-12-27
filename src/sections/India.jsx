import { useEffect, useRef, useState } from 'react'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CITIES, NUMBERS, TRACKS } from '../content.js'
import Loud from '../Loud.jsx'

export default function India() {
  const canvas = useRef(null)
  const names = useRef(null)
  const map = useRef(null)
  const shown = useRef(0) // what the map should light once it has loaded
  const [track, setTrack] = useState(0)
  const [city, setCity] = useState(0)
  const [flat, setFlat] = useState(false)
  const work = TRACKS[track]

  useGSAP(() => {
    // Built just before it is needed, so the first screen loads fast.
    ScrollTrigger.create({
      trigger: canvas.current,
      start: 'top 200%',
      once: true,
      async onEnter() {
        try {
          const { createIndia } = await import('../india.js')
          if (!canvas.current) return
          map.current = await createIndia(canvas.current, CITIES, {
            onPick: pickCity,
            onFrame(spots) {
              spots.forEach(([x, y, seen], i) => {
                const { style } = names.current.children[i]
                style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
                style.opacity = seen
              })
            },
          })
          map.current.show(shown.current)
        } catch (e) {
          console.warn('The map is off:', e.message)
          setFlat(true)
        }
      },
    })
    return () => map.current?.stop()
  })
  useEffect(() => {
    shown.current = work.cities ? city : null
    map.current?.show(shown.current)
  }, [work, city])

  function pickCity(i) {
    setTrack(0)
    setCity(i)
  }

  return (
    <section className={flat ? 'field night india flat' : 'field night india'} id="india">
      <canvas ref={canvas} aria-hidden="true" />
      <div className="india-words">
        <Loud>Real work, right across India.</Loud>
        <dl className="numbers">
          {NUMBERS.map(([n, what]) => (
            <div key={what}>
              <dt>{what}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
        <div className="tracks" role="group" aria-label="Kinds of live project">
          {TRACKS.map((t, i) => (
            <button
              key={t.name}
              className="track-name"
              data-track={i}
              aria-pressed={i === track}
              onClick={() => setTrack(i)}
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className="work" aria-live="polite">
          <p>
            <strong>{work.cities ? CITIES[city].name : work.where}</strong> {work.text}
            {work.cities && CITIES[city].also && ` ${CITIES[city].also}`}
          </p>
        </div>
      </div>
      <ul className="cities" ref={names}>
        {CITIES.map((c, i) => (
          <li key={c.name} className={c.label}>
            <button data-city={i} aria-pressed={!!work.cities && i === city} onClick={() => pickCity(i)}>
              {c.name}
            </button>
          </li>
        ))}
      </ul>
      <p className="credit">
        Map outline by{' '}
        <a href="https://mapsvg.com/maps/india" target="_blank" rel="noopener">
          MapSVG
        </a>
        , CC BY 4.0
      </p>
    </section>
  )
}
