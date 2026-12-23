import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { calm } from './motion.js'

// A headline whose letters rise one after another. With `on` the parent decides when,
// otherwise it plays once as it scrolls into view.
export default function Loud({ as: Tag = 'h2', on, className = '', children }) {
  const ref = useRef(null)
  useGSAP(
    () => {
      if (calm.matches || on === false) return
      const { chars } = SplitText.create(ref.current, { type: 'words,chars' })
      gsap.from(chars, {
        yPercent: 55,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.022,
        scrollTrigger: on === undefined ? { trigger: ref.current, start: 'top 88%', once: true } : undefined,
      })
    },
    { dependencies: [on], revertOnUpdate: true, scope: ref },
  )
  return (
    <Tag ref={ref} className={`loud ${className}`}>
      {children}
    </Tag>
  )
}
