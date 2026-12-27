import { WAYS } from './content.js'
import Loud from './Loud.jsx'
import { CROWD } from './stats.js'

function Beat({ on, children }) {
  return (
    <article className={on ? 'beat on' : 'beat'} inert={!on}>
      {children}
    </article>
  )
}

function Dare({ dare: { from, stood, topic } }) {
  if (!stood)
    return (
      <p className="dare">
        {from} dares you to talk for 30 seconds on <q>{topic}</q>
      </p>
    )
  return (
    <p className="dare">
      {from} got <b>{stood.toLocaleString('en-IN')}</b> people on their feet with <q>{topic}</q>{' '}
      {stood === CROWD ? 'That is the whole hall. Can you do it too?' : 'Can you beat that?'}
    </p>
  )
}

export default function Story({ beat, dare, onStart, onCopy, onWay, heartRef }) {
  return (
    <section className="view" data-view="idle">
      <Beat on={beat === 0}>
        <Loud as="h1" on={beat === 0}>
          You're on next.
        </Loud>
        <div className="under">
          {dare ? (
            <Dare dare={dare} />
          ) : (
            <p>
              InteractUp is a free public speaking and leadership community for everyone who has stood behind
              this curtain. Scroll to walk out.
            </p>
          )}
          <button className="go" data-act="start" onClick={onStart}>
            {dare ? 'Take the challenge' : 'Take the mic for 30 seconds'}
          </button>
        </div>
        <div className="ways" role="group" aria-label="Take me to my part">
          <p>Or skip the walk. I'm</p>
          {WAYS.map(w => (
            <button key={w.who} data-way={w.who} onClick={() => onWay(w)}>
              {w.who}
            </button>
          ))}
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
          <p className="plate">
            6,000+ members, 45+ campuses, free to join. Now it's your turn, and this time your voice turns on
            the lights.
          </p>
          <div className="acts">
            <button className="go" data-act="start" onClick={onStart}>
              Take the mic
            </button>
            <button className="quiet" data-act="copy" onClick={onCopy}>
              Make the crowd copy you
            </button>
          </div>
        </div>
      </Beat>
    </section>
  )
}
