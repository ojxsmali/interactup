import { useEffect, useRef, useState } from 'react'
import Footer from './sections/Footer.jsx'
import Header from './sections/Header.jsx'
import Circles from './sections/Circles.jsx'
import Contests from './sections/Contests.jsx'
import Events from './sections/Events.jsx'
import India from './sections/India.jsx'
import Partner from './sections/Partner.jsx'
import Ride from './sections/Ride.jsx'
import Questions from './sections/Questions.jsx'
import Streak from './sections/Streak.jsx'
import Team from './sections/Team.jsx'
import Stage from './Stage.jsx'
import { tapSound } from './audio.js'
import { curtainTo, keepPlace } from './scroll.js'
import { useReveals } from './useReveals.js'
import { warmUp } from './warmup.js'
import { addDay, dayOf, readDays, saveDays } from './streak.js'

export default function App({ dare }) {
  const stage = useRef(null)
  const [days, setDays] = useState(readDays)
  const [justLit, setJustLit] = useState(false)

  // Runs after a real talk. Returns the line to show on the result sheet.
  function lightToday() {
    const next = addDay(days, dayOf(new Date()))
    const isNew = next.length > days.length
    const saved = saveDays(next)
    setDays(next)
    setJustLit(isNew)
    if (!saved) return 'Bulb lit, but this browser is blocking storage, so it will not be remembered.'
    if (!isNew) return "Today's bulb is already on. This one was extra practice."
    return `Bulb ${next.length} is lit. Come back tomorrow for the next one.`
  }

  // The crowd misses you when you switch tabs.
  useEffect(() => {
    const title = document.title
    const onChange = () => (document.title = document.hidden ? "They're still in their seats" : title)
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  useReveals()
  useEffect(keepPlace, [])
  useEffect(() => {
    const soon = setTimeout(warmUp, 900)
    return () => clearTimeout(soon)
  }, [])

  const [way, setWay] = useState(null) // who the visitor said they are
  function takeWay(next) {
    setWay({ ...next })
    curtainTo(next.to)
  }
  useEffect(() => {
    const onDown = e => e.target.closest?.('button, a, summary') && tapSound()
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])

  // Every link to a part of this page goes through the curtain.
  useEffect(() => {
    const onClick = e => {
      const id = e.target.closest?.('a[href^="#"]')?.hash.slice(1)
      if (!id || !document.getElementById(id)) return
      e.preventDefault()
      curtainTo(id)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  const takeMic = () => stage.current.start()

  return (
    <>
      <Header onHome={() => stage.current.home()} />
      <main>
        <Stage ref={stage} dare={dare} onRealTalk={lightToday} onWay={takeWay} />
        <Streak days={days} justLit={justLit} onStart={takeMic} />
        <Ride />
        <Circles way={way} />
        <Contests />
        <Events />
        <India />
        <Partner way={way} />
        <Team />
        <Questions />
      </main>
      <div className="change" aria-hidden="true">
        <i />
        <i />
      </div>
      <Footer onStart={takeMic} onKind={() => stage.current.beKind()} />
    </>
  )
}
