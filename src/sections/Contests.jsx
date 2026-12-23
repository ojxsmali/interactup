import { useState } from 'react'
import { CONTESTS } from '../content.js'
import Loud from '../Loud.jsx'
import { contestStatus } from '../rules.js'

const withStatus = () => {
  const now = new Date()
  return CONTESTS.map(c => ({ ...c, ...contestStatus(c.closes, now) })).sort((a, b) => b.open - a.open)
}

export default function Contests() {
  const [contests] = useState(withStatus)
  return (
    <section className="field paper" id="contests">
      <Loud>Then compete.</Loud>
      <div className="bands">
        {contests.map((c, i) => (
          <details key={c.name} name="contest" open={i === 0} className={c.open ? undefined : 'over'}>
            <summary>
              <h3>{c.name}</h3>
              <span className="win">{c.win}</span>
              <span className="when">{c.deadline}</span>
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
    </section>
  )
}
