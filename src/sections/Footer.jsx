import { COMMUNITY, CONTACT } from '../content.js'
import Loud from '../Loud.jsx'

export default function Footer({ onStart, onKind }) {
  return (
    <footer className="field night finale" id="finale">
      <Loud as="p">Someone else is on next.</Loud>
      <p className="lead">
        They are behind the same curtain you were. Take a seat and be the one kind face they find.
      </p>
      <div className="acts">
        <button className="go" data-act="kind" onClick={onKind}>
          Take a seat
        </button>
        <button className="quiet" data-act="encore" onClick={onStart}>
          Take the mic
        </button>
        <a className="quiet" href={COMMUNITY} target="_blank" rel="noopener">
          Join free on WhatsApp
        </a>
      </div>
      <p className="foot">
        <a href="https://www.linkedin.com/company/interactup/" target="_blank" rel="noopener">
          LinkedIn
        </a>
        <a href="https://www.instagram.com/interactup/" target="_blank" rel="noopener">
          Instagram
        </a>
        <a href={`https://wa.me/${CONTACT}`} target="_blank" rel="noopener">
          Message the team
        </a>
        <span>A redesign concept by Ojas Mali for the InteractUp Nexus hackathon.</span>
      </p>
    </footer>
  )
}
