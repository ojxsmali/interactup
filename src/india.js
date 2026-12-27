import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { beam } from './hall.js'
import { STATES } from './india-outline.js'
import { calm } from './motion.js'
import { compileAll } from './shaders.js'

const SCALE = 1 / 60,
  CENTRE = [300, 350],
  THICK = 0.32
const { clamp, smoothstep } = THREE.MathUtils

// The outline uses the Mercator projection. This puts a longitude and latitude on it.
const project = (lon, lat) => [
  (lon - 68.15) * 20.85,
  667 - 1194.7 * (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) - 0.1413),
]
const flat = (x, y) => [(x - CENTRE[0]) * SCALE, (y - CENTRE[1]) * SCALE]

function land(glow) {
  const tiles = [],
    edges = []
  for (const state of STATES) {
    const lift = Math.random(),
      wait = Math.random()
    for (const ring of state) {
      const points = []
      for (let i = 0; i < ring.length; i += 2) {
        const [x, z] = flat(ring[i], ring[i + 1])
        points.push(new THREE.Vector2(x, -z))
      }
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
        depth: THICK,
        bevelEnabled: points.length > 8,
        bevelThickness: 0.018,
        bevelSize: 0.012,
        bevelSegments: 1,
      }).rotateX(-Math.PI / 2)
      const n = geo.attributes.position.count
      geo.setAttribute('state', new THREE.Float32BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? wait : lift)), 2))
      tiles.push(geo)
      points.forEach((p, i) => {
        const q = points[(i + 1) % points.length]
        edges.push([p.x, THICK + 0.024, -p.y, wait], [q.x, THICK + 0.024, -q.y, wait])
      })
    }
  }
  const rise = `uniform float uRise; float climb(float wait) { float k = clamp(uRise * 1.7 - wait * .7, 0., 1.); return 1. - pow(1. - k, 3.); }`
  const material = new THREE.MeshStandardMaterial({ color: '#4e0c1b', roughness: 0.42, metalness: 0.35 })
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, glow)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 state; varying vec3 vOn; varying float vLift; ${rise}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y -= (1. - climb(state.y)) * 2.4;
        vOn = position; vLift = state.x;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOn; varying float vLift; uniform vec3 uSpots[5]; uniform float uSweep, uAll, uRise;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .55 + vLift * .75;')
      .replace(
        '#include <opaque_fragment>',
        `float top = smoothstep(.2, .32, vOn.y);
        for (int i = 0; i < 5; i++) outgoingLight += vec3(1., .5, .16) * uSpots[i].z * exp(-distance(vOn.xz, uSpots[i].xy) * 2.6) * .75 * top;
        // A ring of light runs out over the whole country.
        float ring = distance(vOn.xz, vec2(-.8, -1.)) - uSweep * 9.;
        outgoingLight += vec3(1., .55, .2) * exp(-ring * ring * 5.) * .55 * uAll * top;
        outgoingLight += vec3(.34, .13, .045) * uAll * top * (.55 + vLift * .6);
        #include <opaque_fragment>`,
      )
  }
  const line = new THREE.BufferGeometry()
  line.setAttribute('position', new THREE.Float32BufferAttribute(edges.flatMap(e => e.slice(0, 3)), 3))
  line.setAttribute('wait', new THREE.Float32BufferAttribute(edges.map(e => e[3]), 1))
  const border = new THREE.LineSegments(
    line,
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: glow,
      vertexShader: `attribute float wait; varying float vY; ${rise} void main() { vec3 p = position; float k = climb(wait); p.y -= (1. - k) * 2.4; vY = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float vY; uniform float uAll; void main() { gl_FragColor = vec4(vec3(.62, .37, .13) * (1. + uAll * .8), vY); }',
    }),
  )
  border.frustumCulled = false
  const ground = new THREE.Mesh(mergeGeometries(tiles), material)
  ground.frustumCulled = false
  return [ground, border]
}

// A gold pin with a light on top and a ring that spreads on the ground.
function marker() {
  const group = new THREE.Group(),
    gold = new THREE.MeshStandardMaterial({ color: '#d8ac62', roughness: 0.22, metalness: 1 }),
    bulb = new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2).translate(0, 0.03, 0),
      new THREE.MeshBasicMaterial({ color: '#f3c776', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    ),
    pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.62, 10).translate(0, 0.31, 0), gold),
    lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14).translate(0, 0.68, 0), bulb),
    light = beam('#ffd594', 5.4, 0.55)
  light.position.y = 5.4
  group.add(ring, pole, lamp, light)
  return { group, ring, bulb, lamp, light, on: 0 }
}

export async function createIndia(canvas, cities, { onPick, onFrame }) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80),
    table = new THREE.Group()
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  scene.background = new THREE.Color('#12050a')
  scene.fog = new THREE.Fog('#12050a', 17, 34)
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture
  scene.environmentIntensity = 0.5
  const key = new THREE.DirectionalLight('#ffdca6', 3.2)
  key.position.set(-7, 6, -5)
  scene.add(key, table)

  const glow = {
    uSpots: { value: cities.map(() => new THREE.Vector3()) },
    uSweep: { value: 0 },
    uAll: { value: 0 },
    uRise: { value: calm.matches ? 1 : 0 },
  }
  await new Promise(done => setTimeout(done)) // a breath between the two slow steps
  table.add(...land(glow))
  // A dark polished floor under the map.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(26, 60).rotateX(-Math.PI / 2).translate(0, -0.35, 0),
    new THREE.MeshLambertMaterial({ color: '#2a0710' }),
  )
  scene.add(floor)

  const pins = cities.map(({ at }, i) => {
    const pin = marker(),
      [x, z] = flat(...project(...at))
    pin.group.position.set(x, THICK, z)
    glow.uSpots.value[i].set(x, z, 0)
    table.add(pin.group)
    return pin
  })

  const composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
    ),
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.55, 0.85)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  let tall = false,
    px = Math.min(devicePixelRatio, 2),
    slow = 0.016
  const fit = () => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(px)
    renderer.setSize(w, h, false)
    composer.setPixelRatio(px)
    composer.setSize(w, h)
    camera.aspect = w / h
    tall = w / h < 0.9
    camera.updateProjectionMatrix()
  }
  const sizes = new ResizeObserver(fit)
  sizes.observe(canvas)

  const turn = { x: 0, v: 0, to: 0 },
    tip = { x: 0, v: 0, to: 0 },
    near = { x: 0 },
    aim = new THREE.Vector3(),
    spot = new THREE.Vector3()
  let picked = 0,
    all = false,
    awake = false,
    drag = null
  const stop = new AbortController(),
    on = (type, fn) => canvas.addEventListener(type, fn, { signal: stop.signal })

  const closest = e => {
    const box = canvas.getBoundingClientRect()
    let best = -1,
      far = 46
    pins.forEach((pin, i) => {
      pin.lamp.getWorldPosition(spot)
      spot.y += 0.5
      spot.project(camera)
      const d = Math.hypot(((spot.x + 1) / 2) * box.width + box.left - e.clientX, ((1 - spot.y) / 2) * box.height + box.top - e.clientY)
      if (d < far) [best, far] = [i, d]
    })
    return best
  }
  on('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, turn: turn.x, tip: tip.x, moved: false }
    canvas.setPointerCapture(e.pointerId)
  })
  on('pointermove', e => {
    if (!drag) {
      canvas.style.cursor = closest(e) < 0 ? 'grab' : 'pointer'
      return
    }
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 6) drag.moved = true
    turn.to = clamp(drag.turn + dx / 260, -1.1, 1.1)
    if (e.pointerType === 'mouse') tip.to = clamp(drag.tip + dy / 420, -0.35, 0.3)
  })
  const release = e => {
    if (drag && !drag.moved && e.type === 'pointerup') {
      const i = closest(e)
      if (i >= 0) onPick(i)
    }
    drag = null
    turn.to = tip.to = 0
  }
  on('pointerup', release)
  on('pointercancel', release)

  const spring = (s, dt) => {
    s.v += ((s.to - s.x) * 34 - s.v * 6.2) * dt
    s.x += s.v * dt
  }
  const clock = new THREE.Timer()
  let time = 0
  function frame() {
    clock.update()
    const real = clock.getDelta(),
      dt = Math.min(real, 0.033)
    slow = slow * 0.95 + Math.min(real, 0.05) * 0.05 // one long stop is not a slow computer
    if (slow > 0.026 && px > 0.8) {
      px = Math.max(0.75, px * 0.75)
      slow = 0.016
      fit()
    }
    time += dt
    if (awake && glow.uRise.value < 1) glow.uRise.value = Math.min(1, glow.uRise.value + dt / 2.2)
    const ease = Math.min(1, dt * 3.2),
      up = smoothstep(glow.uRise.value, 0.75, 1)
    glow.uAll.value += (+all - glow.uAll.value) * ease
    glow.uSweep.value = calm.matches ? 1 : (time * 0.32) % 1.35
    spring(turn, dt)
    spring(tip, dt)
    table.rotation.y = turn.x + (calm.matches ? 0 : Math.sin(time * 0.24) * 0.05)

    pins.forEach((pin, i) => {
      const chosen = !all && i === picked
      pin.on += ((all ? 0.55 : chosen ? 1 : 0.28) - pin.on) * ease
      glow.uSpots.value[i].z = pin.on * up * (chosen ? 1.25 : 0.7)
      const pulse = calm.matches ? 0.5 : (time * 0.55 + i * 0.21) % 1
      pin.ring.scale.setScalar(0.12 + pulse * (chosen ? 0.75 : 0.35))
      pin.ring.material.opacity = (1 - pulse) * pin.on * up
      pin.group.scale.setScalar(Math.max(0.001, up * (0.72 + pin.on * 0.4)))
      pin.bulb.color.setRGB(1, 0.72, 0.36).multiplyScalar(0.5 + pin.on * 2.4)
      pin.light.material.uniforms.uOn.value = chosen ? up * pin.on * 1.3 : 0
    })

    // The camera leans towards the city you picked.
    near.x += (+(!all && awake) - near.x) * Math.min(1, dt * 1.6)
    spot.copy(pins[picked].group.position).applyAxisAngle(table.up, table.rotation.y)
    aim.lerp(spot.multiplyScalar(near.x * 0.2), Math.min(1, dt * 2.4))
    const away = tall ? 24 : (21.5 - near.x * 1.2) * Math.max(1, 1.58 / camera.aspect),
      height = tall ? 1.02 : 0.86
    camera.position.set(aim.x, Math.sin(height + tip.x) * away, aim.z + Math.cos(height + tip.x) * away)
    camera.lookAt(aim.x + (tall ? 0.5 : -3.3), 0, aim.z + (tall ? 1.4 : 0.3))
    composer.render()
    // Tells the page where each city is, so the names can follow.
    onFrame(
      pins.map(pin => {
        pin.lamp.getWorldPosition(spot)
        spot.y += 0.72 * pin.group.scale.x + 0.24
        spot.project(camera)
        return [((spot.x + 1) / 2) * canvas.clientWidth, ((1 - spot.y) / 2) * canvas.clientHeight, up]
      }),
    )
  }
  const seen = new IntersectionObserver(([e]) => {
    renderer.setAnimationLoop(e.isIntersecting ? frame : null)
    if (e.intersectionRatio > 0.35) awake = true
  }, { threshold: [0, 0.4] })
  fit()

  compileAll(composer, bloom, scene, camera).then(() => stop.signal.aborted || seen.observe(canvas))

  return {
    // null lights the whole country instead of one city.
    show(i) {
      all = i === null
      if (!all) picked = i
    },
    stop() {
      stop.abort()
      seen.disconnect()
      sizes.disconnect()
      renderer.setAnimationLoop(null)
      renderer.dispose()
    },
  }
}
