import { COMMUNITY, CONTACT } from '../content.js'
import Loud from '../Loud.jsx'

export default function Footer({ onStart }) {
  return (
    <footer className="field night finale" id="finale">
      <Loud as="p">Your turn.</Loud>
      <p className="lead">You don't have to be great to start, but you have to start to be great.</p>
      <div className="acts">
        <button className="go" data-act="encore" onClick={onStart}>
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
