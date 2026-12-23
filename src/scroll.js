import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { calm } from './motion.js'

const lenis = calm.matches ? null : new Lenis({ anchors: true, lerp: 0.11 })
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(time => lenis.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
}

export function toTop() {
  lenis?.scrollTo(0, { immediate: true, force: true })
  scrollTo({ top: 0, behavior: 'instant' })
}
