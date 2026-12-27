import { useEffect, useState } from 'react'
import { CONTESTS } from '../content.js'
import Loud from '../Loud.jsx'
import { contestStatus } from '../rules.js'

const withStatus = () => {
  const now = new Date()
  return CONTESTS.map(c => ({ ...c, ...contestStatus(c.closes, now) })).sort((a, b) => b.open - a.open)
}

const UNITS = [
  ['days', 86400],
  ['hours', 3600],
  ['min', 60],
  ['sec', 1],
]

// Cards that flip over, like the boards in an old station.
function Countdown({ closes }) {
  const [left, setLeft] = useState(() => Math.max(0, (new Date(closes) - Date.now()) / 1000))
  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, (new Date(closes) - Date.now()) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [closes])
  return (
    <span className="flaps" aria-hidden="true">
      {UNITS.map(([name, size], i) => {
        const n = Math.floor((i ? left % UNITS[i - 1][1] : left) / size)
        return (
          <span key={name}>
            <b key={n}>{String(n).padStart(2, '0')}</b>
            <small>{name}</small>
          </span>
        )
      })}
    </span>
  )
}

export default function Contests() {
  const [contests] = useState(withStatus)
  return (
    <section className="field night" id="contests">
      <Loud>Then compete.</Loud>
      <div className="marquee">
        <p className="now-showing">Now showing</p>
        <div className="bands">
        {contests.map((c, i) => (
          <details key={c.name} name="contest" open={i === 0} className={c.open ? undefined : 'over'}>
            <summary>
              <h3>{c.name}</h3>
              <span className="win">{c.win}</span>
              <span className="when">
                {c.open && <Countdown closes={c.closes} />}
                {c.deadline}
              </span>
            </summary>
            <div className="more">
              <p>{c.text}</p>
              <p>{c.team}</p>
              <a className="go" href={c.link} target="_blank" rel="noopener">
                {c.open ? 'Register on Unstop' : 'See it on Unstop'}
              </a>
            </div>
          </details>
        ))}
        </div>
      </div>
    </section>
  )
}
