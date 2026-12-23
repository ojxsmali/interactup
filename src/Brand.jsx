import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { calm } from './motion.js'
import { blend, CURTAIN, poseAt, SECTIONS, SHUT } from './poses.js'
import { FLOOR, LETTERS, RAIL, VIEW_BOX } from './wordmark.js'

const place = (x, [top, bottom]) => ({ transform: `translate(${x} ${top})`, height: bottom - top })

// Draws a gold line outwards from its middle.
function stretch(line, amount) {
  line.setAttribute('width', RAIL.width * amount)
  line.setAttribute('x', RAIL.x + (RAIL.width * (1 - amount)) / 2)
}

export default function Brand() {
  const svg = useRef(null)

  useGSAP(() => {
    if (calm.matches) return
    const paths = svg.current.querySelectorAll('path')
    const [rail, floor] = svg.current.querySelectorAll('rect')
    const curtain = { open: 0 }
    let sections // a trigger can fire while the others are still being made

    const watch = (trigger, start, end) =>
      ScrollTrigger.create({ trigger, start, end, onUpdate: draw, onRefresh: draw })
    const story = watch('#top', 'top top', 'bottom bottom')
    const ride = watch('#ride', 'top bottom', 'bottom top')
    sections = SECTIONS.map(({ id }) => watch(`#${id}`, 'clamp(top 90%)', 'clamp(top 35%)'))

    function draw() {
      if (!sections) return
      const arrived = sections.map(section => section.progress)
      const pose = blend(SHUT, poseAt(story.progress, arrived, ride.progress), curtain.open)
      paths.forEach((path, i) => {
        const { transform, height } = place(LETTERS[i].x, pose.letters[i])
        path.setAttribute('transform', transform)
        path.setAttribute('d', LETTERS[i].draw(height))
      })
      // The rail is drawn in before the floor is drawn out.
      stretch(rail, Math.max(0, 1 - pose.floor * 2))
      stretch(floor, Math.max(0, pose.floor * 2 - 1))
    }

    const part = gsap.to(curtain, {
      open: 1,
      delay: 0.4,
      duration: 1.8,
      ease: 'power3.inOut',
      onUpdate: draw,
    })
    draw()
    const reopen = () => part.isActive() || part.restart()
    const link = svg.current.closest('a')
    link.addEventListener('pointerenter', reopen)
    return () => link.removeEventListener('pointerenter', reopen)
  })

  return (
    <svg ref={svg} className="wordmark" viewBox={VIEW_BOX} aria-hidden="true">
      <rect className="rail" {...RAIL} />
      <rect className="rail" {...FLOOR} />
      {LETTERS.map(({ x, draw }, i) => {
        const { transform, height } = place(x, CURTAIN.letters[i])
        return <path key={x} transform={transform} d={draw(height)} />
      })}
    </svg>
  )
}
