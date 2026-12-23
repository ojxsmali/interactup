import { useEffect, useRef, useState } from 'react'
import { drawPoster } from './poster.js'
import { splitFillers } from './stats.js'

const NO_VOICE = 'That was the crowd without your voice. Use a mic to see how you really sound.'

export default function Result({ result: r, topic, snapshot, onAgain }) {
  const sheet = useRef(null)
  const dialog = useRef(null)
  const [name, setName] = useState('')
  const [poster, setPoster] = useState(null)
  const standing = r.standing.toLocaleString('en-IN')
  const share = `I took the mic for 30 seconds on "${topic}" and got ${standing} people on their feet. Your turn: ${location.origin}`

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
      <dl>
        <Stat label="You talked for" value={`${r.talk} s`} />
        <Stat label="Longest silence" value={`${r.silence} s`} />
        <Stat label="Pace" value={r.pace === null ? 'Not heard' : `${r.pace} words a minute`} />
        <Stat label="Filler words" value={r.fillers ?? 'Not heard'} />
        {r.watched && <Stat label="Eye contact" value={r.eyes === null ? 'Face not seen' : `${r.eyes}%`} />}
      </dl>
      {r.text && (
        <p className="said">
          {splitFillers(r.text).map((part, i) => (part.f ? <mark key={i}>{part.t}</mark> : part.t))}
        </p>
      )}
      <p className="tip">{r.real ? r.tip : NO_VOICE}</p>
      {r.lit && <p className="lit">{r.lit}</p>}
      <form className="poster-form" onSubmit={makePoster}>
        <label>
          Your name, for the poster
          <input
            name="poster-name"
            maxLength={24}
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
        <button className="go" data-act="start" onClick={onAgain}>
          Go again
        </button>
        <a
          className="quiet"
          href={`https://wa.me/?text=${encodeURIComponent(share)}`}
          target="_blank"
          rel="noopener"
        >
          Share on WhatsApp
        </a>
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
