import Loud from '../Loud.jsx'
import { BULBS, dayOf, streakText } from '../streak.js'

export default function Streak({ days, justLit, onStart }) {
  const today = dayOf(new Date())
  const bulb = i => (i >= days.length ? '' : justLit && i === days.length - 1 ? 'on new' : 'on')
  return (
    <section className="field night" id="streak">
      <Loud>Light one a day.</Loud>
      <p className="lead">
        Talk for 10 seconds or more in the booth and that day's bulb comes on. Miss a day and your string
        waits for you, it never resets.
      </p>
      <ul className="bulbs" aria-hidden="true">
        {Array.from({ length: BULBS }, (_, i) => (
          <li key={i} className={bulb(i)}>
            <i>{i + 1}</i>
          </li>
        ))}
      </ul>
      <div className="tally">
        <p>{streakText(days, today)}</p>
        <button className="go" data-act="encore" onClick={onStart}>
          {days.includes(today) ? 'Practise again' : "Light today's bulb"}
        </button>
        <small>Your days are saved only in this browser.</small>
      </div>
    </section>
  )
}
