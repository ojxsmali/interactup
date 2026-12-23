import { TEAM } from '../content.js'
import Loud from '../Loud.jsx'

export default function Team() {
  return (
    <section className="field sand" id="team">
      <Loud>Meet the crew.</Loud>
      <p className="lead">The 2026 to 2027 national core committee. Also on it: Ankur, Tauheed and Dhruv.</p>
      <ul className="lineup" tabIndex={0} aria-label="Core committee members">
        {TEAM.map(m => (
          <li key={m.name} style={{ '--size': m.size }}>
            <img src={`/team/${m.name.toLowerCase()}.webp`} alt="" loading="lazy" />
            <p>
              <strong>{m.name}</strong>
              <span>{m.role}</span>
              <em>{m.trait}</em>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
