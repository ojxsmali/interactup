import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { crowd } from './crowd.js'
import { beam, curtain, microphone, petalCannon, petals, tent } from './hall.js'
import { storyAt } from './story.js'

const VELVET = '#12050a'
const GLOW = 0.36
const ARMS_EVERY = 0.045 // seconds between the poses that travel back through the rows
const spring = (s, target, k, d, dt) => {
  s.v += ((target - s.x) * k - s.v * d) * dt
  s.x += s.v * dt
}

// Everyone up and every light on, for the crowd that copies you.
const FULL_HOUSE = { ...storyAt(1), front: 1.1 }

export function createScene(canvas, { onThump, onHeart }) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(VELVET)
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture // something for the gold to reflect
  scene.fog = new THREE.Fog(VELVET, 30, 150)
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 200)
  camera.position.set(0, 3.6, 0)
  camera.rotation.order = 'YXZ'
  scene.add(new THREE.HemisphereLight('#fff0d0', '#5a1420', 1.6))
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.2)
  sun.position.set(-6, 12, 9)
  scene.add(sun)

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const u = {
    uTime: { value: 0 },
    uFront: { value: 0 },
    uVoice: { value: 0 },
    uMotion: { value: 1 },
    uWave: { value: -99 },
    uPointer: { value: new THREE.Vector2(0, -999) },
    uPointerOn: { value: 0 },
    uHero: { value: new THREE.Vector3() },
    uHeroOn: { value: 0 },
    uRadius: { value: 0 },
    uBeat: { value: 0 },
    uCopy: { value: 0 },
    uArms: { value: Array.from({ length: 24 }, () => new THREE.Vector2()) },
  }
  scene.add(...crowd(u))
  const mic = microphone()
  const rig = new THREE.Group()
  rig.add(mic)
  scene.add(rig)
  const { cloth: roof, bulbs } = tent(),
    fall = petals(),
    hero = u.uHero.value
  const heroBeam = beam('#f0cf8c', 15, 1.5),
    micBeam = beam('#ffe9c2', 9, 1.5)
  heroBeam.position.set(hero.x, hero.y + 14.6, hero.z)
  const sweeps = Array(6)
    .fill('#e8cf9b')
    .map((c, i) => {
      const b = beam(c, 88, 8)
      b.position.set((i - 2.5) * 13, 42, -46)
      scene.add(b)
      return b
    })
  const cannon = petalCannon()
  rig.add(cannon)
  const drape = curtain()
  drape.group.position.set(0, 3.98, -2.2)
  scene.add(roof, bulbs, fall, heroBeam, micBeam, drape.group)

  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
  )
  const glow = new UnrealBloomPass(new THREE.Vector2(1, 1), GLOW, 0.5, 1)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(glow)
  composer.addPass(new OutputPass())

  // Where the camera is, and what it looks at, along the story.
  const V = (x, y, z) => new THREE.Vector3(x, y, z)
  let home = V(0, 5.32, -10)
  const shots = () => [
    [0, V(0, 3.6, 0), home],
    [0.2, V(0, 3.3, -1.4), home],
    [0.42, V(hero.x * 0.8, hero.y + 1.75, hero.z + 4.1), V(hero.x, hero.y + 1.95, hero.z)],
    [0.58, V(hero.x * 0.86, hero.y + 1.6, hero.z + 3.2), V(hero.x, hero.y + 1.85, hero.z)],
    [0.76, V(0, 8.6, 1), V(0, 8.2, -30)],
    [0.9, V(0, 3.6, 0), home],
    [1, V(0, 3.6, 0), home],
  ]
  const eye = V(0, 3.6, 0),
    look = home.clone()
  let path = shots()
  function shoot(p) {
    const i = Math.max(
        1,
        path.findIndex(s => p <= s[0]),
      ),
      [a, e0, l0] = path[i - 1],
      [b, e1, l1] = path[i]
    const t = THREE.MathUtils.smoothstep(p, a, b)
    eye.lerpVectors(e0, e1, t)
    look.lerpVectors(l0, l1, t)
  }
  const story = { on: true, to: 0, p: 0 }
  let open = 0,
    heart = 0,
    warm = 0,
    slow = 0,
    px = Math.min(devicePixelRatio, 2)

  const target = { front: 0, voice: 0, pointer: 0, copy: 0 }
  const arms = new THREE.Vector2()
  let flash = 0,
    armsClock = 0
  const yaw = { x: 0, v: 0 },
    tiltX = { x: 0, v: 0 },
    tiltZ = { x: 0, v: 0 }
  let yawTo = 0,
    tzTo = 0,
    txTo = 0,
    drag = null

  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setPixelRatio(px)
    renderer.setSize(w, h, false)
    composer.setPixelRatio(px)
    composer.setSize(w, h)
    camera.aspect = w / h
    const tall = w / h < 0.8
    camera.fov = tall ? 56 : 44
    home = V(0, 3.6 + Math.tan(tall ? 0.2 : 0.17) * 10, -10)
    path = shots()
    bulbs.material.uniforms.uPx.value = (h * px) / Math.tan((camera.fov * Math.PI) / 360) / 2
    camera.updateProjectionMatrix()
    rig.position.set(tall ? 0.75 : Math.min(2.7, (w / h) * 1.6), tall ? 3.05 : 3.7, tall ? -6.2 : -5.8)
    micBeam.position.set(rig.position.x, rig.position.y + 6.5, rig.position.z)
  }
  new ResizeObserver(resize).observe(canvas)
  resize()

  const ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2()
  // The seating is a cone, so one tilted plane is close enough to find the seat under the pointer.
  const seating = new THREE.Plane(new THREE.Vector3(0, 1, 0.277).normalize(), 0)
  seating.translate(new THREE.Vector3(0, 0.6, -9))
  const hit = new THREE.Vector3()
  const aim = e => {
    const b = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
  }

  function thump() {
    u.uWave.value = 4
    tiltX.v -= 5
    onThump()
  }

  canvas.addEventListener('pointerdown', e => {
    aim(e)
    drag = { x: e.clientX, y: e.clientY, mic: ray.intersectObject(rig, true).length > 0, moved: false }
    canvas.setPointerCapture(e.pointerId)
    canvas.classList.add('grabbing')
  })
  canvas.addEventListener('pointermove', e => {
    aim(e)
    const p = ray.ray.intersectPlane(seating, hit)
    target.pointer = p ? 1 : 0
    if (p) u.uPointer.value.set(p.x, p.z)
    if (!drag) {
      canvas.classList.toggle('on-mic', ray.intersectObject(rig, true).length > 0)
      return
    }
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 6) drag.moved = true
    if (drag.mic) {
      tzTo = THREE.MathUtils.clamp(-dx / 160, -1, 1)
      txTo = THREE.MathUtils.clamp(dy / 200, -0.7, 0.7)
    } else yawTo = THREE.MathUtils.clamp(dx / 700, -0.6, 0.6)
  })
  const release = () => {
    if (drag?.mic && !drag.moved) thump()
    drag = null
    yawTo = tzTo = txTo = 0
    canvas.classList.remove('grabbing')
  }
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('pointerleave', () => {
    target.pointer = 0
  })

  const clock = new THREE.Timer()
  const frame = () => {
    clock.update()
    const real = clock.getDelta(),
      dt = Math.min(real, 0.033)
    // Slower computers get a slightly softer picture instead of a stuttering one.
    slow = slow * 0.95 + (real < 0.3 ? real : 0.016) * 0.05
    if (slow > 0.026 && (glow.enabled || px > 0.8)) {
      if (glow.enabled) glow.enabled = false
      else px = Math.max(0.75, px * 0.75)
      slow = 0.016
      resize()
    }
    u.uMotion.value = calm.matches ? 0 : 1
    const ease = Math.min(1, dt * 5)
    story.p += (story.to - story.p) * (calm.matches ? 1 : ease)
    // Out of the story, your own voice is what turns the lights on.
    const s = target.copy
      ? FULL_HOUSE
      : story.on
        ? storyAt(story.p)
        : {
            hero: 1,
            radius: target.front * 100,
            front: target.front,
            warm: Math.min(1, target.front),
            fear: 0.5 - target.front,
            curtain: 1,
            camera: 1,
          }
    warm += (s.warm - warm) * ease
    u.uHeroOn.value += (s.hero - u.uHeroOn.value) * ease
    u.uRadius.value += (s.radius - u.uRadius.value) * ease
    shoot(calm.matches ? 1 : s.camera)
    camera.position.lerp(eye, story.on ? 1 : ease)
    camera.lookAt(look)

    heart += dt * (1.1 + Math.max(0, s.fear) * 0.7)
    if (heart > 1) {
      heart -= 1
      if (s.fear > 0.15) onHeart(s.fear)
    }
    const beat = calm.matches
      ? 0.3
      : Math.max(0, s.fear) *
        (Math.exp(-heart * 9) + (heart > 0.24 ? 0.7 * Math.exp(-(heart - 0.24) * 9) : 0))
    u.uBeat.value = beat
    camera.zoom = 1 + beat * 0.022
    camera.updateProjectionMatrix()

    roof.material.color.setScalar(0.1 + warm * 0.95 + beat * 0.05)
    bulbs.material.uniforms.uWarm.value = warm
    open += (s.curtain - open) * ease
    drape.uniforms.uOpen.value = open
    drape.uniforms.uTime.value = u.uTime.value
    drape.group.visible = open < 0.995
    fall.material.uniforms.uTime.value = u.uTime.value
    fall.material.uniforms.uOn.value = calm.matches ? 0 : THREE.MathUtils.smoothstep(warm, 0.55, 1)
    heroBeam.material.uniforms.uOn.value = u.uHeroOn.value * (1 - warm)
    micBeam.material.uniforms.uOn.value = 1 - warm * 0.7
    sweeps.forEach((b, i) => {
      b.material.uniforms.uOn.value = THREE.MathUtils.smoothstep(warm, 0.4, 1) * 0.55 + flash
      b.rotation.set(0.5, 0, Math.sin(u.uTime.value * u.uMotion.value * (0.3 + i * 0.05) + i * 1.7) * 0.5)
    })
    u.uCopy.value += (target.copy - u.uCopy.value) * ease
    armsClock += dt
    if (armsClock > ARMS_EVERY) {
      armsClock = 0
      const past = u.uArms.value
      for (let i = past.length - 1; i > 0; i--) past[i].copy(past[i - 1])
    }
    u.uArms.value[0].copy(arms)
    cannon.material.uniforms.uAge.value += dt
    flash *= Math.exp(-dt * 5)
    glow.strength = GLOW + flash * 0.9
    u.uTime.value += dt
    u.uFront.value += ((s.front > 0 ? s.front + 0.015 : 0) - u.uFront.value) * Math.min(1, dt * 6)
    u.uVoice.value += (target.voice - u.uVoice.value) * Math.min(1, dt * 14)
    u.uPointerOn.value += (target.pointer - u.uPointerOn.value) * Math.min(1, dt * 5)
    if (u.uWave.value > -99)
      u.uWave.value = u.uWave.value > 90 || calm.matches ? -99 : u.uWave.value + dt * 38
    spring(yaw, yawTo, 60, 11, dt)
    spring(tiltZ, tzTo, 130, 6, dt)
    spring(tiltX, txTo, 130, 6, dt)
    camera.rotateY(yaw.x)
    rig.rotation.set(tiltX.x, 0, tiltZ.x)
    mic.scale.setScalar(1 + u.uVoice.value * 0.12)
    composer.render()
  }
  // Nothing is drawn while the stage is scrolled out of view.
  new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null)).observe(
    canvas,
  )

  return {
    thump,
    setStory: p => {
      story.to = p
    },
    setBooth: on => {
      story.on = !on
      if (on) target.front = 0
    },
    setCrowd: v => {
      target.front = v
    },
    setVoice: v => {
      target.voice = v
    },
    setCopy: on => {
      target.copy = +on
      arms.set(0, 0)
    },
    setArms: ({ left, right }) => arms.set(right, left),
    burst() {
      if (!calm.matches) cannon.material.uniforms.uAge.value = 0
    },
    flash() {
      if (!calm.matches) flash = 1
    },
    // A copy of the picture right now, for the visitor's poster.
    snapshot() {
      composer.render()
      const copy = Object.assign(document.createElement('canvas'), {
        width: canvas.width,
        height: canvas.height,
      })
      copy.getContext('2d').drawImage(canvas, 0, 0)
      return copy
    },
    info: () => renderer.info.render,
  }
}
