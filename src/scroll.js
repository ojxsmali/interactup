import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { curtainSound } from './audio.js'
import { calm } from './motion.js'

const lenis = calm.matches ? null : new Lenis({ lerp: 0.11 })
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(time => lenis.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
}

function jump(y) {
  lenis?.scrollTo(y, { immediate: true, force: true })
  scrollTo({ top: y, behavior: 'instant' })
}

// Turning a phone changes how long every section is, so the same scroll position lands somewhere else.
// This remembers the section and how far through it you are, and goes back there.
export function keepPlace() {
  const turned = matchMedia('(orientation: portrait)')
  let place, wait,
    upright = turned.matches
  const remember = () => {
    wait = null
    if (turned.matches !== upright) return
    const part = [...document.querySelectorAll('main > *, footer')].find(el => el.getBoundingClientRect().bottom > innerHeight / 2)
    const box = part.getBoundingClientRect()
    place = [part, (innerHeight / 2 - box.top) / box.height]
  }
  const onScroll = () => {
    wait ??= setTimeout(remember, 120)
  }
  const goBack = () => {
    if (!place) return
    const [part, through] = place,
      box = part.getBoundingClientRect()
    jump(box.top + scrollY + box.height * through - innerHeight / 2)
  }
  const onTurn = () => {
    upright = turned.matches
    clearTimeout(wait)
    goBack()
    // The browser moves the page once more after it has settled.
    wait = setTimeout(() => {
      wait = null
      goBack()
    }, 350)
  }
  addEventListener('scroll', onScroll, { passive: true })
  turned.addEventListener('change', onTurn)
  return () => {
    removeEventListener('scroll', onScroll)
    turned.removeEventListener('change', onTurn)
  }
}

// Goes to another part of the page behind a closing curtain, so nobody sits through what is in between.
let changing = null
export function curtainTo(id) {
  const place = document.getElementById(id)
  const go = () => {
    const y = id === 'top' ? 0 : place.getBoundingClientRect().top + scrollY - document.querySelector('.awning').offsetHeight + 1
    jump(y)
    ScrollTrigger.update()
    place.tabIndex = -1
    place.focus({ preventScroll: true })
  }
  if (calm.matches) return go()
  curtainSound()
  changing?.kill()
  changing = gsap
    .timeline()
    .set('.change', { visibility: 'visible' })
    .to('.change i', { scaleX: 1, duration: 0.55, ease: 'power3.in' })
    .add(go)
    .to('.change i', { scaleX: 0, duration: 0.8, ease: 'power3.inOut' }, '+=0.12')
    .set('.change', { visibility: 'hidden' })
}

// Scrolls by itself at a steady speed. Any wheel, touch or key press hands control back.
export function glideTo(y, seconds) {
  lenis?.scrollTo(y, { duration: seconds * Math.max(0.05, (y - scrollY) / y), easing: t => t })
}

export const toTop = () => jump(0)
