import { useEffect, useRef, useState } from 'react'
import { hearsWords } from './audio.js'
import { CIRCLES } from './content.js'
import { dareLink, NAME_LENGTH, versus } from './dare.js'
import Join from './Join.jsx'
import { calm } from './motion.js'
import { drawPoster } from './poster.js'
import { splitFillers } from './stats.js'

const NO_VOICE = 'That was the crowd without your voice. Use a mic to see how you really sound.'
const LISTEN_FIRST = { group: 'InspireTalk', why: 'To listen before you speak' }

export default function Result({ result: r, topic, dare, snapshot, onAgain, onReplay }) {
  const sheet = useRef(null)
  const dialog = useRef(null)
  const [name, setName] = useState('')
  const [poster, setPoster] = useState(null)
  const standing = r.standing.toLocaleString('en-IN')
  const { group, why } = r.real ? r : LISTEN_FIRST
  const circle = CIRCLES.find(c => c.name === group)
  // Only a talk with a real voice sets a score to beat.
  const stood = r.real ? r.standing : 0
  const boast = stood ? `I got ${standing} people on their feet. Beat that.` : 'I dare you.'
  const share = `${boast} You get 30 seconds on "${topic}" ${dareLink({ topic, stood, from: name.trim() })}`

  useEffect(() => sheet.current.focus({ preventScroll: true }), [])
  useEffect(() => () => poster && URL.revokeObjectURL(poster), [poster])

  async function makePoster(e) {
    e.preventDefault()
    const blob = await drawPoster({
      name: name.trim() || 'Someone brave',
      standing,
      topic,
      photo: snapshot(),
    })
    setPoster(URL.createObjectURL(blob))
    dialog.current.showModal()
  }

  return (
    <section className="view result" data-view="done" data-lenis-prevent tabIndex={-1} ref={sheet}>
      <h2>
        <span className="loud">{standing}</span> people got on their feet
      </h2>
      {r.real && dare?.stood > 0 && <p className="versus">{versus(dare, r.standing)}</p>}
      <dl>
        <Stat label="You talked for" value={`${r.talk} s`} />
        <Stat label="Longest silence" value={`${r.silence} s`} />
        {hearsWords && <Stat label="Pace" value={r.pace === null ? 'Not heard' : `${r.pace} words a minute`} />}
        {hearsWords && <Stat label="Filler words" value={r.fillers ?? 'Not heard'} />}
        {r.watched && <Stat label="Eye contact" value={r.eyes === null ? 'Face not seen' : `${r.eyes}%`} />}
      </dl>
      {r.text && (
        <p className="said">
          {splitFillers(r.text).map((part, i) => (part.f ? <mark key={i}>{part.t}</mark> : part.t))}
        </p>
      )}
      <p className="tip">{r.real ? r.tip : NO_VOICE}</p>
      {r.lit && <p className="lit">{r.lit}</p>}
      <div className="match" data-match={group}>
        <video src={`/clips/${circle.clip}.mp4`} autoPlay={!calm.matches} muted loop playsInline aria-hidden="true" />
        <div>
          <p className="why">{why}</p>
          <h3>{group}</h3>
          <Join circle={circle} className="join-group" />
        </div>
      </div>
      <button className="go" data-act="replay" onClick={onReplay}>
        {r.real ? 'Hear yourself from the last row' : 'Watch it from the last row'}
      </button>
      <form className="poster-form" onSubmit={makePoster}>
        <label>
          Your name
          <input
            name="poster-name"
            maxLength={NAME_LENGTH}
            autoComplete="name"
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </label>
        <button className="quiet" data-act="poster">
          Make my poster
        </button>
      </form>
      <div className="acts">
        <a
          className="quiet"
          data-act="dare"
          href={`https://wa.me/?text=${encodeURIComponent(share)}`}
          target="_blank"
          rel="noopener"
        >
          Challenge a friend
        </a>
        <button className="quiet" data-act="start" onClick={onAgain}>
          Go again
        </button>
      </div>
      <dialog className="poster" data-made ref={dialog} aria-label="Your poster">
        {poster && <img src={poster} alt={`Festival poster: ${standing} people on their feet`} />}
        <div className="acts">
          <a className="go" href={poster} download="my-interactup-poster.png">
            Save poster
          </a>
          <button className="quiet" onClick={() => dialog.current.close()}>
            Close
          </button>
        </div>
      </dialog>
    </section>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
