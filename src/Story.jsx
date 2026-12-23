import Loud from './Loud.jsx'

function Beat({ on, children }) {
  return (
    <article className={on ? 'beat on' : 'beat'} inert={!on}>
      {children}
    </article>
  )
}

export default function Story({ beat, onStart, onCopy, heartRef }) {
  return (
    <section className="view" data-view="idle">
      <Beat on={beat === 0}>
        <Loud as="h1" on={beat === 0}>
          You're on next.
        </Loud>
        <div className="under">
          <p>
            InteractUp is a free public speaking and leadership community for everyone who has stood behind
            this curtain. Scroll to walk out.
          </p>
          <button className="go" data-act="start" onClick={onStart}>
            Take the mic for 30 seconds
          </button>
        </div>
      </Beat>
      <Beat on={beat === 1}>
        <Loud on={beat === 1}>Everyone is looking at you.</Loud>
      </Beat>
      <Beat on={beat === 2}>
        <div ref={heartRef} className="heart">
          <Loud on={beat === 2}>Your heart is louder than your voice.</Loud>
        </div>
        <div className="under">
          <p>Dry mouth. Shaky hands. The first line is gone.</p>
        </div>
      </Beat>
      <Beat on={beat === 3}>
        <Loud on={beat === 3}>So find one kind face.</Loud>
        <div className="under">
          <p>Just one person who wants you to do well. Talk to them.</p>
        </div>
      </Beat>
      <Beat on={beat === 4}>
        <Loud on={beat === 4}>Then one more. Then a whole row.</Loud>
      </Beat>
      <Beat on={beat === 5}>
        <Loud on={beat === 5}>They were smiling the whole time.</Loud>
        <div className="under">
          <p>
            6,000+ members, 45+ campuses, free to join. Now it's your turn, and this time your voice turns on
            the lights.
          </p>
          <button className="go" data-act="start" onClick={onStart}>
            Take the mic
          </button>
          <button className="quiet" data-act="copy" onClick={onCopy}>
            Make the crowd copy you
          </button>
        </div>
      </Beat>
    </section>
  )
}
