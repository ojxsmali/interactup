import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { calm } from './motion.js'

// How each section comes on stage: [what moves, where it starts from, seconds between items]
const ENTRANCES = [
  ['.field .lead, .ask, .tally, .finale .acts', { y: 28, opacity: 0 }, 0.1],
  ['.bulbs li', { y: -36, opacity: 0 }, 0.025],
  ['.rope li', { scaleY: 0, transformOrigin: '50% 0' }, 0.05],
  ['.bands details', { x: -70, opacity: 0 }, 0.12],
  ['.gate', { scaleY: 0, transformOrigin: '50% 0' }, 0],
  ['.partner form > *', { y: 40, opacity: 0 }, 0.12],
  ['.lineup li', { yPercent: 45, opacity: 0 }, 0.06],
  ['.faq details', { y: 30, opacity: 0 }, 0.09],
]

export function useReveals() {
  useGSAP(() => {
    if (calm.matches) return
    for (const [items, from, stagger] of ENTRANCES)
      for (const group of new Set(gsap.utils.toArray(items).map(el => el.parentElement)))
        gsap.from(
          [...group.children].filter(el => el.matches(items)),
          {
            ...from,
            duration: 1,
            ease: 'power3.out',
            stagger,
            clearProps: 'transform,opacity,transformOrigin',
            scrollTrigger: { trigger: group, start: 'top 82%', once: true },
          },
        )
    // The clip opens like the curtain at the start.
    gsap.from('.circle', {
      '--part': '50%',
      duration: 1.3,
      ease: 'power3.inOut',
      scrollTrigger: { trigger: '.circle', start: 'top 98%', once: true },
    })

    // A follow spot: soft light trails the pointer across the dark sections.
    const follow = e => {
      const field = e.target.closest?.('.field')
      if (!field) return
      const box = field.getBoundingClientRect()
      gsap.to(field, {
        '--x': `${e.clientX - box.left}px`,
        '--y': `${e.clientY - box.top}px`,
        duration: 0.6,
        overwrite: 'auto',
      })
    }
    addEventListener('pointermove', follow, { passive: true })
    return () => removeEventListener('pointermove', follow)
  })
}
