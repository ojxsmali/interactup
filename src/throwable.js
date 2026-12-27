import { calm } from './motion.js'

// Lets a poster be dragged, thrown and bounced off the edges of its wall.
export function throwable(button, wall, { onTop, onOpen }) {
  const stop = new AbortController()
  const on = (type, fn) => button.addEventListener(type, fn, { signal: stop.signal })
  let x = 0,
    y = 0,
    vx = 0,
    vy = 0,
    grab = null,
    moved = false,
    raf = 0,
    last = 0
  const place = () => {
    button.style.translate = `${x}px ${y}px`
  }
  function glide(now) {
    const dt = Math.min((now - last) / 1000, 0.03)
    last = now
    x += vx * dt
    y += vy * dt
    place()
    const w = wall.getBoundingClientRect(),
      r = button.getBoundingClientRect()
    if (r.left < w.left) {
      x += w.left - r.left
      vx = Math.abs(vx) * 0.5
    } else if (r.right > w.right) {
      x -= r.right - w.right
      vx = -Math.abs(vx) * 0.5
    }
    if (r.top < w.top) {
      y += w.top - r.top
      vy = Math.abs(vy) * 0.5
    } else if (r.bottom > w.bottom) {
      y -= r.bottom - w.bottom
      vy = -Math.abs(vy) * 0.5
    }
    place()
    const friction = Math.exp(-3.2 * dt)
    vx *= friction
    vy *= friction
    raf = Math.hypot(vx, vy) > 12 ? requestAnimationFrame(glide) : 0
  }

  on('pointerdown', e => {
    moved = false
    if (e.button || !matchMedia('(min-width: 961px)').matches) return
    cancelAnimationFrame(raf)
    vx = vy = 0
    grab = { px: e.clientX, py: e.clientY, t: performance.now(), x0: e.clientX, y0: e.clientY }
    onTop()
    button.setPointerCapture(e.pointerId)
  })
  on('pointermove', e => {
    if (!grab) return
    const now = performance.now(),
      dt = Math.max(now - grab.t, 1) / 1000,
      dx = e.clientX - grab.px,
      dy = e.clientY - grab.py
    if (Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) > 6) {
      moved = true
      button.classList.add('held')
    }
    x += dx
    y += dy
    vx = vx * 0.6 + (dx / dt) * 0.4
    vy = vy * 0.6 + (dy / dt) * 0.4
    Object.assign(grab, { px: e.clientX, py: e.clientY, t: now })
    place()
  })
  const drop = () => {
    if (!grab) return
    if (calm.matches || performance.now() - grab.t > 90) vx = vy = 0
    grab = null
    button.classList.remove('held')
    if (moved) {
      last = performance.now()
      raf = requestAnimationFrame(glide)
    }
  }
  on('pointerup', drop)
  on('pointercancel', drop)
  on('click', () => {
    if (!moved) onOpen()
    moved = false
  })
  return () => {
    stop.abort()
    cancelAnimationFrame(raf)
  }
}
