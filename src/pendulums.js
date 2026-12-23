import { calm } from './motion.js'

// Flags on a rope: each one swings like a pendulum and tugs its neighbours.
export function pendulums(buttons, onPick) {
  const stop = new AbortController()
  const { signal } = stop
  const flags = buttons.map(button => ({ button, a: 0, v: 0, hold: null }))
  let raf = 0,
    last = 0
  const wake = () => {
    if (raf || calm.matches) return
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.03)
    last = now
    let energy = 0
    flags.forEach((f, i) => {
      if (f.hold !== null) {
        f.v = (f.hold - f.a) * 14
        f.a = f.hold
      } else {
        const pull = ((flags[i - 1]?.a ?? 0) + (flags[i + 1]?.a ?? 0) - f.a * 2) * 26
        f.v += (-f.a * 58 + pull - f.v * 1.9) * dt
        f.a += f.v * dt
      }
      energy += Math.abs(f.a) + Math.abs(f.v) + (f.hold !== null)
      f.button.style.rotate = `${f.a.toFixed(2)}deg`
    })
    raf = energy > 0.4 ? requestAnimationFrame(tick) : 0
  }

  flags.forEach((f, i) => {
    let from = 0,
      moved = false
    const on = (type, fn) => f.button.addEventListener(type, fn, { signal })
    on('pointerdown', e => {
      from = e.clientX
      moved = false
      f.hold = f.a
      if (e.pointerType === 'mouse') f.button.setPointerCapture(e.pointerId)
    })
    on('pointermove', e => {
      if (f.hold === null) return
      const d = e.clientX - from
      if (Math.abs(d) > 6) moved = true
      f.hold = Math.max(-55, Math.min(55, -d / 3))
      wake()
    })
    const drop = () => {
      f.hold = null
      wake()
    }
    on('pointerup', drop)
    on('pointercancel', drop)
    on('click', () => {
      if (!moved) {
        f.v += 160
        wake()
        onPick(i)
      }
      moved = false
    })
  })

  const rope = buttons[0].closest('ul')
  let y = scrollY
  addEventListener(
    'scroll',
    () => {
      const d = Math.max(-60, Math.min(60, scrollY - y))
      y = scrollY
      const r = rope.getBoundingClientRect()
      if (r.bottom < 0 || r.top > innerHeight) return
      // Capped, or a fast scroll would spin the flags over the rope.
      flags.forEach(f => (f.v = Math.max(-120, Math.min(120, f.v + d * 0.35))))
      wake()
    },
    { passive: true, signal },
  )

  return {
    // Gives every flag a push, harder for the ones that stay down.
    shake(stays) {
      flags.forEach((f, i) => (f.v += (i % 2 ? 1 : -1) * (stays(i) ? 90 : 30)))
      wake()
    },
    stop() {
      stop.abort()
      cancelAnimationFrame(raf)
    },
  }
}
