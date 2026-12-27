import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { crowd } from './crowd.js'
import { createEncore } from './encore.js'
import { beam, curtain, haze, microphone, petalCannon, petals, tent } from './hall.js'
import { compileAll } from './shaders.js'
import { createShadow } from './shadow.js'
import { createStadium } from './stadium.js'
import { BREAKS, OPENS } from './stats.js'
import { storyAt } from './story.js'

const VELVET = '#12050a'
const GLOW = 0.36
const ARMS_EVERY = 0.045 // seconds between the poses that travel back through the rows
const WALL = 87 // how far back the wall stands
const SMALL = 26 / WALL // and how close it comes while you are afraid
const FLIGHT = 3 // seconds for the camera to cross the hall
const spring = (s, target, k, d, dt) => {
  s.v += ((target - s.x) * k - s.v * d) * dt
  s.x += s.v * dt
}

// Everyone up and every light on, for the crowd that copies you.
const FULL_HOUSE = { ...storyAt(1), front: 1.1 }

// Darker corners and fine grain, which also hides the steps in the dark gradients.
const FILM = {
  uniforms: { tDiffuse: { value: null }, uSeed: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSeed; varying vec2 vUv;
    void main() {
      vec3 c = clamp(texture2D(tDiffuse, vUv).rgb, 0., 1.);
      c = mix(c, c * c * (3. - 2. * c), .28);
      vec2 d = vUv - .5;
      c *= 1. - smoothstep(.16, .62, dot(d, d) * 1.35) * .5;
      float grain = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453) - .5;
      gl_FragColor = vec4(c + grain * .022, 1.);
    }`,
}

export function createScene(canvas, { onThump, onShatter, onHeart }) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(VELVET)
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture // something for the gold to reflect
  scene.fog = new THREE.Fog(VELVET, 30, 150)
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 200)
  camera.position.set(0, 3.6, 0)
  camera.rotation.order = 'YXZ'
  scene.add(new THREE.HemisphereLight('#fff0d0', '#5a1420', 1.6))
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.2)
  sun.position.set(-9, 15, 7)
  sun.target.position.set(0, 0, -14)
  scene.add(sun.target)
  // Phones and tablets skip the shadows and get fewer detailed people.
  const plenty = !matchMedia('(pointer: coarse)').matches
  renderer.shadowMap.enabled = sun.castShadow = plenty
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 16, bottom: -12, near: 1, far: 50 })
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.02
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
  const { meshes, lastRow, seats } = crowd(u, plenty)
  scene.add(...meshes)
  const mic = microphone()
  const rig = new THREE.Group()
  rig.add(mic)
  scene.add(rig)
  const { roof, wall, bulbs, paint, uOpen: uRoof } = tent(),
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
  const encore = createEncore({ hero, lastRow })
  const shadow = createShadow(u),
    stadium = createStadium(seats, { ...u, uPx: bulbs.material.uniforms.uPx })
  const smoke = haze(plenty ? 4 : 2)
  scene.add(smoke.group)
  scene.add(shadow.body, shadow.gold, ...stadium.parts)
  scene.add(roof, wall, bulbs, fall, heroBeam, micBeam, drape.group, encore.group)

  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
  )
  const glow = new UnrealBloomPass(new THREE.Vector2(1, 1), GLOW, 0.5, 1)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(glow)
  composer.addPass(new OutputPass())
  const film = new ShaderPass(FILM)
  composer.addPass(film)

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

  // Your 30 seconds: the shadow, the hall opening up, and the pauses that stop time.
  const talk = { on: false, courage: 0, best: 0, broken: false, full: false, frozen: false }
  let grown = 1, // 0 is the small room, 1 is the whole hall
    sky = 0, // 0 is under the roof, 1 is an open stadium
    flow = 1, // speed of time
    orbit = 0 // how far the camera has swung round the mic
  const swung = V(0, 0, 0),
    UP = V(0, 1, 0)
  function resetTalk() {
    Object.assign(talk, { courage: 0, best: 0, broken: false, full: false, frozen: false })
    shadow.reset()
    stadium.celebrate(false)
  }
  function moveHall(dt) {
    const roomy = !talk.on || encore.show || flight.t < 1 || calm.matches
    const size = roomy ? 1 : THREE.MathUtils.smoothstep(talk.best, BREAKS, OPENS)
    grown += (size - grown) * Math.min(1, dt * (size < grown ? 3 : 1.8))
    if (!talk.on || encore.show === 'kind') sky = 0
    else if (talk.best >= OPENS) sky = calm.matches ? 1 : Math.min(1, sky + dt / 4.5)
    else sky = 0
    const wide = THREE.MathUtils.lerp(SMALL, 1, grown)
    wall.scale.set(wide, 1, wide)
    wall.position.y = -21 * THREE.MathUtils.smoothstep(sky, 0.25, 0.8)
    uRoof.value = sky
    roof.visible = sky < 1
    shadow.update(dt, talk.courage / BREAKS, target.voice > 0.06)
    shadow.gold.visible &&= !encore.show || sky > 0
    stadium.update(sky, camera)
  }
  // Lifts the camera for the stadium and swings it round the mic while time stands still.
  function frameTalk(dt) {
    const lift = THREE.MathUtils.smootherstep(sky, 0.1, 1)
    eye.y += lift * 3.4
    look.y += lift * (tall ? 4.6 : 4.2)
    rig.position.y = micY + lift * 3.7
    orbit += talk.frozen ? (1 - orbit) * dt * 0.75 : -orbit * Math.min(1, dt * 4)
    if (calm.matches || orbit < 0.001) return
    swung.copy(eye).sub(rig.position).applyAxisAngle(UP, orbit * (tall ? -0.7 : -1.05))
    eye.copy(rig.position).add(swung.multiplyScalar(1 - orbit * 0.12))
    eye.y += orbit * 0.5
    look.lerp(swung.copy(rig.position).add(V(0, 0.6, -1)), orbit * 0.85)
  }

  // Crossing the hall means turning right round, so the flight blends angles instead of a look-at point.
  const flight = { t: 1, from: V(0, 0, 0), yaw: 0, pitch: 0, zoom: 1 }
  let zoom = 1
  function takeOff() {
    flight.t = calm.matches ? 1 : 0
    flight.from.copy(camera.position)
    flight.yaw = camera.rotation.y
    flight.pitch = camera.rotation.x
    flight.zoom = zoom
  }
  function fly(dt, zoomTo) {
    flight.t = Math.min(1, flight.t + dt / FLIGHT)
    const k = THREE.MathUtils.smootherstep(flight.t, 0, 1),
      far = flight.from.distanceTo(eye)
    camera.position.lerpVectors(flight.from, eye, k)
    camera.position.y += Math.sin(k * Math.PI) * far * 0.05
    camera.lookAt(look)
    const { x: pitch, y: yaw } = camera.rotation
    const turn = THREE.MathUtils.euclideanModulo(yaw - flight.yaw + Math.PI, Math.PI * 2) - Math.PI
    camera.rotation.set(THREE.MathUtils.lerp(flight.pitch, pitch, k), flight.yaw + turn * k, 0)
    zoom = THREE.MathUtils.lerp(flight.zoom, zoomTo, k)
  }
  let tall = false,
    open = 0,
    heart = 0,
    warm = 0,
    slow = 0,
    micY = 0,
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
    tall = w / h < 0.8
    camera.fov = tall ? 56 : 44
    home = V(0, 3.6 + Math.tan(tall ? 0.2 : 0.17) * 10, -10)
    path = shots()
    bulbs.material.uniforms.uPx.value = (h * px) / Math.tan((camera.fov * Math.PI) / 360) / 2
    camera.updateProjectionMatrix()
    micY = tall ? 3.05 : 3.7
    rig.position.set(tall ? 0.75 : Math.min(2.7, (w / h) * 1.6), micY, tall ? -6.2 : -5.8)
    shadow.fit(tall ? 0.5 : 0.76, tall ? 0 : -0.1)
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

  const onMic = () => mic.visible && ray.intersectObject(rig, true).length > 0

  function thump() {
    u.uWave.value = 4
    tiltX.v -= 5
    onThump()
  }

  canvas.addEventListener('pointerdown', e => {
    aim(e)
    drag = { x: e.clientX, y: e.clientY, mic: onMic(), moved: false }
    canvas.setPointerCapture(e.pointerId)
    canvas.classList.add('grabbing')
  })
  canvas.addEventListener('pointermove', e => {
    aim(e)
    const p = ray.ray.intersectPlane(seating, hit)
    target.pointer = p && !encore.show ? 1 : 0
    if (p) u.uPointer.value.set(p.x, p.z)
    if (!drag) {
      canvas.classList.toggle('on-mic', onMic())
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
    // Time runs down in a fraction of a second, so whatever is in the air hangs there.
    flow = calm.matches ? 1 : talk.frozen ? flow * Math.exp(-dt * 5) : Math.min(1, flow + dt * 5)
    const step = dt * flow
    // Slower computers get a slightly softer picture instead of a stuttering one.
    slow = slow * 0.95 + Math.min(real, 0.05) * 0.05 // one long stop is not a slow computer
    if (slow > 0.026 && (sun.castShadow || glow.enabled || px > 0.8)) {
      if (sun.castShadow) sun.castShadow = false
      else if (glow.enabled) glow.enabled = false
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
      : encore.show === 'kind'
        ? encore.hall()
        : story.on
          ? storyAt(story.p)
          : {
              hero: 1,
              radius: target.front * 100,
              front: target.front,
              warm: Math.min(1, target.front),
              fear: talk.on ? shadow.dread : 0.5 - target.front,
              curtain: 1,
              camera: 1,
            }
    warm += (s.warm - warm) * ease
    u.uHeroOn.value += (s.hero - u.uHeroOn.value) * ease
    u.uRadius.value += (s.radius - u.uRadius.value) * ease
    let zoomTo = 1
    if (encore.show) {
      const shot = encore.shot(tall)
      eye.copy(shot.eye)
      look.copy(shot.look)
      zoomTo = shot.zoom
    } else {
      shoot(calm.matches ? 1 : s.camera)
      if (talk.on) frameTalk(dt)
    }
    moveHall(step)
    if (flight.t < 1) fly(dt, zoomTo)
    else {
      camera.position.lerp(eye, story.on || calm.matches ? 1 : ease)
      camera.lookAt(look)
      zoom = zoomTo
    }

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
    camera.zoom = zoom * (1 + beat * 0.022)
    camera.updateProjectionMatrix()

    paint.setScalar(0.1 + warm * 0.95 + beat * 0.05)
    bulbs.material.uniforms.uWarm.value = warm * (1 - THREE.MathUtils.smoothstep(sky, 0, 0.25))
    open += (s.curtain - open) * ease
    drape.uniforms.uOpen.value = open
    drape.uniforms.uTime.value = u.uTime.value
    drape.group.visible = open < 0.995 && !encore.show
    // The stage set appears once the camera has left the stage, and stays until it has turned away again.
    encore.group.visible = encore.show ? flight.t > 0.2 : flight.t < 0.5
    mic.visible = micBeam.visible = heroBeam.visible = !encore.group.visible
    fall.material.uniforms.uTime.value = u.uTime.value
    fall.material.uniforms.uOn.value = calm.matches ? 0 : THREE.MathUtils.smoothstep(warm, 0.55, 1)
    heroBeam.material.uniforms.uOn.value = u.uHeroOn.value * (1 - warm)
    // The stage light struggles while the shadow stands.
    const dying = shadow.dread * (0.45 + 0.25 * Math.sin(u.uTime.value * 5) * Math.sin(u.uTime.value * 1.7))
    micBeam.material.uniforms.uOn.value = (1 - warm * 0.7) * (1 - dying) * (1 - sky)
    sweeps.forEach((b, i) => {
      const out = sky > 0.5, // once the roof is gone they stand outside and point at the sky
        sway = Math.sin(u.uTime.value * u.uMotion.value * (0.3 + i * 0.05) + i * 1.7) * 0.5
      b.material.uniforms.uOn.value =
        THREE.MathUtils.smoothstep(warm, out ? 0.2 : 0.4, 1) * 0.55 * Math.abs(1 - sky * 2) + flash * (out ? 0 : 1)
      b.position.set((i - 2.5) * (out ? 26 : 13), out ? 6 : 42, out ? -90 : -46)
      b.rotation.set(out ? 0.15 : 0.5, 0, out ? Math.PI + sway : sway)
    })
    smoke.uniforms.uTime.value = u.uTime.value
    smoke.uniforms.uOn.value = encore.show ? 0 : 0.25 + warm * 0.75
    film.uniforms.uSeed.value = calm.matches ? 0 : (u.uTime.value * 61) % 97
    u.uCopy.value += (target.copy - u.uCopy.value) * ease
    armsClock += dt
    if (armsClock > ARMS_EVERY) {
      armsClock = 0
      const past = u.uArms.value
      for (let i = past.length - 1; i > 0; i--) past[i].copy(past[i - 1])
    }
    u.uArms.value[0].copy(arms)
    cannon.material.uniforms.uAge.value += step
    flash *= Math.exp(-dt * 5)
    glow.strength = GLOW + flash * 0.9
    u.uTime.value += step
    if (encore.show)
      encore.update({
        time: u.uTime.value,
        dt,
        voice: u.uVoice.value,
        warm,
        still: calm.matches,
        px: bulbs.material.uniforms.uPx.value,
      })
    u.uFront.value += ((s.front > 0 ? s.front + 0.015 : 0) - u.uFront.value) * Math.min(1, step * 6)
    u.uVoice.value += (target.voice - u.uVoice.value) * Math.min(1, step * 14)
    u.uPointerOn.value += (target.pointer - u.uPointerOn.value) * Math.min(1, dt * 5)
    if (u.uWave.value > -99)
      u.uWave.value = u.uWave.value > 90 || calm.matches ? -99 : u.uWave.value + step * 38
    spring(yaw, yawTo, 60, 11, dt)
    spring(tiltZ, tzTo, 130, 6, dt)
    spring(tiltX, txTo, 130, 6, dt)
    camera.rotateY(yaw.x)
    rig.rotation.set(tiltX.x, 0, tiltZ.x)
    mic.scale.setScalar(1 + u.uVoice.value * 0.12)
    composer.render()
  }
  // Nothing is drawn while the stage is scrolled out of view.
  const seen = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null))
  compileAll(composer, glow, scene, camera).then(() => seen.observe(canvas))

  return {
    thump,
    setStory: p => {
      story.to = p
    },
    setBooth: on => {
      story.on = !on
      if (on) target.front = 0
      else flight.t = 1
    },
    // 'replay' films you from the last row, 'kind' puts you in the audience, null goes back on stage.
    setShow(name) {
      if (name === encore.show) return
      takeOff()
      target.pointer = 0
      encore.open(name)
    },
    // Which part of the booth is open. Only a talk brings the shadow and the small room.
    setTalk(view) {
      const during = ['ready', 'live', 'blocked', 'done', 'replay'].includes(view)
      if (view === 'ready' || view === 'live' || !during) resetTalk()
      talk.on = during
      if (view === 'live') shadow.rise()
      if (view === 'done') shadow.leave()
    },
    setCourage(v) {
      talk.courage = v
      talk.best = Math.max(talk.best, v)
      if (v >= BREAKS && !talk.broken) {
        talk.broken = true
        shadow.shatter(calm.matches)
        u.uWave.value = 4
        if (!calm.matches) flash = 1
        onShatter()
      }
      if (v >= 1 && !talk.full) {
        talk.full = true
        stadium.celebrate(!calm.matches)
        this.burst()
      }
    },
    setFrozen(on) {
      if (on === talk.frozen) return
      talk.frozen = on
      if (on) this.burst()
      else thump()
    },
    setThrough: encore.setThrough,
    setAct: encore.setAct,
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
