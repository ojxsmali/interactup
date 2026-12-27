import { useEffect, useState } from 'react'
import { CONTACT, PARTNERS } from '../content.js'
import Loud from '../Loud.jsx'
import { partnerMessage } from '../rules.js'

// Long names get narrower letters first, then smaller ones.
const fit = n => ({ '--s': Math.min(1, 20 / n) })

export default function Partner({ way }) {
  const [kind, setKind] = useState('college')
  const [org, setOrg] = useState('')
  const [picks, setPicks] = useState([])
  const type = PARTNERS[kind]
  const who = org.trim()
  const banner = who || type.blank
  const message = partnerMessage(type.ask, who, picks)

  const choose = next => () => {
    setKind(next)
    setPicks([])
  }
  useEffect(() => {
    if (way?.kind) choose(way.kind)()
  }, [way])
  const toggle = pick => setPicks(type.picks.filter(p => (p === pick) !== picks.includes(p)))

  return (
    <section className="field wine partner" id="partner">
      <Loud>Bring the stage to you.</Loud>
      <div className="gate" aria-hidden="true">
        <div className="cloth">
          <span>InteractUp at</span>
          <b style={fit(banner.length)}>{banner}</b>
        </div>
      </div>
      <form data-partner onSubmit={e => e.preventDefault()}>
        <fieldset className="kinds">
          <legend>We are a</legend>
          <label className="choice">
            <input type="radio" name="kind" checked={kind === 'college'} onChange={choose('college')} />
            College
          </label>
          <label className="choice">
            <input type="radio" name="kind" checked={kind === 'company'} onChange={choose('company')} />
            Company
          </label>
        </fieldset>
        <label className="org">
          <span>{type.label}</span>
          <input
            name="org"
            maxLength={48}
            autoComplete="organization"
            value={org}
            onChange={e => setOrg(e.target.value)}
          />
        </label>
        <fieldset>
          <legend>We want</legend>
          <div className="choices" data-picks>
            {type.picks.map(p => (
              <label className="choice" key={p}>
                <input type="checkbox" checked={picks.includes(p)} onChange={() => toggle(p)} />
                {p}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="letter">
          <p>{message}</p>
          <a
            className="go"
            data-send
            href={`https://wa.me/${CONTACT}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener"
          >
            Send this on WhatsApp
          </a>
        </div>
      </form>
    </section>
  )
}
