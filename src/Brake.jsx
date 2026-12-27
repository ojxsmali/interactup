import { useRef } from 'react'

// The brake of the cart. Pull it down and let go, or just press it.
export default function Brake({ onRelease }) {
  const lever = useRef(null)
  const grip = useRef(null) // where the pull started, and how far it is
  const show = pulled => lever.current.style.setProperty('--pull', pulled)
  const travel = () => lever.current.firstElementChild.offsetHeight - 44 // how far the handle can move, in pixels

  function letGo() {
    show(1)
    onRelease()
    setTimeout(() => lever.current && show(0), 2600)
  }
  function onClick() {
    const { moved = 0 } = grip.current ?? {}
    grip.current = null
    lever.current.classList.remove('held')
    // A half-hearted pull springs back.
    if (moved > 0.08 && moved < 0.6) return show(0)
    letGo()
  }
  return (
    <button
      className="brake"
      data-act="letgo"
      ref={lever}
      onPointerDown={e => {
        e.currentTarget.setPointerCapture(e.pointerId)
        e.currentTarget.classList.add('held')
        grip.current = { from: e.clientY, moved: 0 }
      }}
      onPointerMove={e => {
        if (!grip.current) return
        grip.current.moved = Math.min(1, Math.max(0, (e.clientY - grip.current.from) / travel()))
        show(grip.current.moved)
      }}
      onPointerCancel={() => {
        grip.current = null
        lever.current.classList.remove('held')
        show(0)
      }}
      onClick={onClick}
    >
      <span className="brake-box" aria-hidden="true">
        <i />
      </span>
      <span>Let go of the brake</span>
    </button>
  )
}
