import { useRef } from 'react'
import Brand from '../Brand.jsx'
import { COMMUNITY } from '../content.js'

const LINKS = [
  ['circles', 'Circles'],
  ['contests', 'Contests'],
  ['events', 'Events'],
  ['india', 'Live projects'],
  ['partner', 'Colleges and companies'],
  ['team', 'Team'],
]

export default function Header({ onHome }) {
  const nav = useRef(null)
  return (
    <header className="awning">
      <a className="brand" href="#top" aria-label="InteractUp, back to the stage" onClick={onHome}>
        <Brand />
      </a>
      <button className="menu" popoverTarget="nav">
        Menu
      </button>
      <nav
        id="nav"
        popover="auto"
        aria-label="Main"
        ref={nav}
        onClick={e => e.target.closest('a') && nav.current.hidePopover()}
      >
        {LINKS.map(([id, text]) => (
          <a key={id} href={`#${id}`}>
            {text}
          </a>
        ))}
        <a className="join" href={COMMUNITY} target="_blank" rel="noopener">
          Join free on WhatsApp
        </a>
      </nav>
    </header>
  )
}
