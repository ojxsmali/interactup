import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { air, arches, LAKE, lake, land, legs, MOON, portals, sky } from './ride/land.js'
import { birds, forest, grass, mist, rocks, waterfall } from './ride/nature.js'
import { surfaces, valleyMist } from './ride/paint.js'
import { cockpit, SWING, train as wholeTrain } from './ride/cart.js'
import { fair, fireworks, flashes, gate, rails, shouts, welcome } from './ride/show.js'
import { theatre } from './ride/theatre.js'
import { V } from './ride/glow.js'
import { N, sampleAt, speed, track, when, where } from './ride/track.js'
import { tunnel } from './ride/tunnel.js'
import { village } from './ride/village.js'

const { smoothstep, lerp } = THREE.MathUtils
const PHOTO = where.drop + 34
const SHADOW = 74 // metres of shadow on each side of the cart
const DAY_LIGHT = V(0.42, 0.3, -0.85).normalize()

// Where the five arches stand, in the order of the stops on the page.
const ARCHES = [where.lift + 60, where.drop - 34, where.lake + 10, portals[0] - 34, where.fair]
export const SECONDS_TO_RIDE = 52
export const stops = ARCHES.map(i => when(i - 110))

// How scared you are along the way, from 0 to 1. It peaks at the top of the drop and is gone by the curtain.
const FEAR = [[0, 0.3], [where.lift, 0.42], [where.crest, 0.94], [where.drop, 1], [where.canyon, 0.66], [where.loop, 0.88], [where.loopEnd, 0.6], [portals[1], 0.34], [where.fair, 0.22], [where.curtain, 0]]
function fearAt(s) {
  const k = FEAR.findIndex(([i]) => s < i)
  if (k < 1) return FEAR.at(k)[1]
  const [[a, x], [b, y]] = FEAR.slice(k - 1, k + 1)
  return lerp(x, y, (s - a) / (b - a))
}

export async function createCoaster(canvas, names, { onPhoto, onMove, onGate, onSmash, onLaunch }) {
  // The world is built in small pieces, so the page never freezes while you scroll.
  let since = performance.now()
  const breathe = async () => {
    if (performance.now() - since < 5) return
    await new Promise(done => setTimeout(done))
    since = performance.now()
  }
  const plenty = !matchMedia('(pointer: coarse)').matches // phones get fewer triangles and no shadows
  valleyMist()
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.debug.checkShaderErrors = import.meta.env.DEV // asking stops the page for up to 0.1 s
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900),
    light = {
      uTime: { value: 0 },
      uDawn: { value: 0 },
      uSun: { value: V(0.3, 0.13, -1).normalize() },
      uPool: { value: new THREE.Vector2(LAKE.x, LAKE.z) },
      uTall: { value: 900 },
    }
  await breathe()
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture
  scene.environmentIntensity = 0.45
  scene.fog = new THREE.FogExp2('#2a0d12', 0.0052)
  await breathe()

  const sun = new THREE.DirectionalLight(),
    glow = new THREE.HemisphereLight(),
    flash = new THREE.PointLight('#fff1d8', 0, 60, 1.2)
  scene.add(sun, sun.target, glow, flash, camera)
  renderer.shadowMap.enabled = sun.castShadow = plenty
  renderer.shadowMap.autoUpdate = false
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -SHADOW, right: SHADOW, top: SHADOW, bottom: -SHADOW, near: 10, far: 420 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.09
  const add = async make => {
    const made = [await make()].flat()
    scene.add(...made)
    await breathe()
    return made
  }
  const maps = await surfaces(renderer, plenty),
    soil = await land(light, maps, plenty, breathe)
  await add(() => soil.mesh)
  await add(() => forest(soil, light, plenty, breathe))
  await add(() => rocks(soil, light, maps, plenty, breathe))
  await add(() => village(soil, light, plenty, breathe))
  await add(() => grass(soil, light, plenty, breathe))
  const track3d = rails()
  await add(() => track3d.parts)
  await add(() => [...legs(), ...arches(light, maps), ...air(light), flashes(light)])
  const falls = waterfall(soil, light)
  await add(() => lake(light, soil.height, breathe))
  await add(() => [...falls.parts, birds(light), mist(soil, light)])
  const [cave] = await add(() => tunnel(renderer, plenty, breathe))
  for (const [k, i] of ARCHES.entries()) await add(() => gate(i, names[k]))
  const [dome] = await add(() => sky(light))
  const words = shouts()
  await breathe()
  const show = fireworks(),
    ground = fair(light)
  await add(() => [...words.signs, ...show.bursts, ground.group])
  const fans = welcome(light, plenty)
  await add(() => fans.parts)
  const house = await theatre(light, breathe)
  await add(() => house.group)
  await breathe()
  // Your own hands are on the bar, and in the air when it drops or when you press.
  const { group: front, hands, needle } = cockpit()
  await breathe()
  const train = wholeTrain(light.uTime)
  scene.add(train)
  camera.add(front)

  let to = 0,
    p = 0,
    pace = 0,
    pressed = false,
    raised = 0,
    kick = 0, // the jolt when a doubt breaks
    lean = 0,
    hot = null, // the doubt under the pointer
    was = 0, // where the cart was a frame ago
    wasDawn = -1,
    snapped = false,
    px = Math.min(devicePixelRatio, 1.75),
    slow = 0.016
  const look = { x: 0, y: 0, tx: 0, ty: 0, from: null },
    seatAt = V(0, 0, 0),
    back = new THREE.Quaternion(),
    leaning = new THREE.Euler(),
    turn = new THREE.Quaternion(),
    nod = new THREE.Quaternion(),
    tilt = new THREE.Euler(),
    night = { fog: new THREE.Color('#2b0d13'), sun: new THREE.Color('#ffb08a'), sky: new THREE.Color('#a0606a'), land: new THREE.Color('#2a0a12') },
    day = { fog: new THREE.Color('#b0582f'), sun: new THREE.Color('#ffc27a'), sky: new THREE.Color('#ffc99a'), land: new THREE.Color('#6a2a20') }

  function setDawn(k) {
    if (Math.abs(k - wasDawn) < 0.002) return
    wasDawn = light.uDawn.value = k
    scene.fog.color.lerpColors(night.fog, day.fog, k)
    scene.fog.density = lerp(0.0052, 0.0034, k)
    sun.color.lerpColors(night.sun, day.sun, k)
    sun.intensity = lerp(2.5, 3.9, k)
    glow.color.lerpColors(night.sky, day.sky, k)
    glow.groundColor.lerpColors(night.land, day.land, k)
    glow.intensity = lerp(0.95, 1.6, k)
  }
  // Shadows are drawn only around the cart, and only again once it has moved on.
  const shone = V(0, 0, 0),
    spot = V(0, 0, 0)
  let drawnAt = ''
  function shine() {
    camera.getWorldDirection(spot).setY(0).normalize().multiplyScalar(SHADOW * 0.62).add(camera.position)
    spot.set(...spot.toArray().map(v => Math.round(v / 6) * 6))
    shone.lerpVectors(MOON, DAY_LIGHT, wasDawn).normalize()
    const now = `${spot.toArray()} ${wasDawn.toFixed(1)}`
    if (now === drawnAt) return
    drawnAt = now
    sun.target.position.copy(spot)
    sun.position.copy(spot).addScaledVector(shone, 200)
    renderer.shadowMap.needsUpdate = true
  }
  const dawnAt = s => smoothstep(s, portals[1] - 150, portals[1] + 10)

  function resize() {
    if (!canvas.clientWidth) return
    renderer.setPixelRatio(px)
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    hands.forEach(({ mesh }, k) => (mesh.position.x = (k ? -1 : 1) * Math.min(0.46, 0.18 + camera.aspect * 0.24)))
    light.uTall.value = (canvas.clientHeight * px) / 1.2
    frameUp()
  }
  // On an upright phone the words lie along the bottom, so the picture moves up until the dial is clear of them.
  function frameUp() {
    const { clientWidth: w, clientHeight: h } = canvas,
      hidden = h - canvas.parentElement.clientHeight
    camera.setViewOffset(w, h, 0, camera.aspect < 0.8 && w <= 700 ? Math.max(0, hidden + 128 - h * 0.13) : 0, w, h)
  }
  const sizes = new ResizeObserver(resize)
  sizes.observe(canvas)
  const bars = new ResizeObserver(frameUp)
  bars.observe(canvas.parentElement)
  resize()

  function seat(s) {
    const i = Math.min(N - 1, Math.floor(s)),
      a = track[i],
      b = track[i + 1],
      mix = s - i
    camera.position.lerpVectors(a.p, b.p, mix).addScaledVector(a.up, 1.55 * (1 - mix)).addScaledVector(b.up, 1.55 * mix)
    turn.slerpQuaternions(a.turn, b.turn, mix)
  }

  // Takes the photo the way a real ride does: from the track, at the top of the drop.
  function takePhoto() {
    const { p: at, ahead, up, right } = track[PHOTO],
      dawn = wasDawn,
      { aspect, fov } = camera
    setDawn(0)
    front.visible = camera.view.enabled = false
    train.visible = true
    train.children.forEach((cart, c) => {
      const f = track[PHOTO - c * 8]
      cart.position.copy(f.p).addScaledVector(f.up, 0.1)
      cart.quaternion.copy(f.turn)
    })
    camera.position.copy(at).addScaledVector(ahead, 3.7).addScaledVector(right, 1.3).addScaledVector(up, 2.5)
    camera.up.set(0, 1, 0)
    camera.lookAt(at.clone().addScaledVector(up, 1.85))
    camera.fov = aspect < 0.8 ? 60 : 46
    camera.updateProjectionMatrix()
    dome.position.copy(camera.position)
    flash.position.copy(camera.position)
    flash.intensity = 26
    camera.updateMatrixWorld()
    shine()
    renderer.render(scene, camera)
    const { width: w, height: h } = canvas,
      side = Math.min(w, h * 0.82),
      photo = Object.assign(document.createElement('canvas'), { width: 900, height: 1100 })
    photo.getContext('2d').drawImage(canvas, (w - side) / 2, (h - side / 0.82) / 2, side, side / 0.82, 0, 0, 900, 1100)
    flash.intensity = 0
    train.visible = false
    front.visible = camera.view.enabled = true
    camera.fov = fov
    setDawn(dawn)
    onPhoto(photo)
  }

  const clock = new THREE.Timer()
  function frame() {
    clock.update()
    const real = clock.getDelta(),
      dt = Math.min(real, 0.033)
    slow = slow * 0.95 + Math.min(real, 0.05) * 0.05 // one long stop is not a slow computer
    if (slow > 0.024 && px > 0.8) {
      px = Math.max(0.75, px * 0.78)
      slow = 0.016
      resize()
    }
    light.uTime.value += dt
    const time = light.uTime.value,
      before = p
    p += (to - p) * (1 - Math.exp(-dt * 5.5))
    const s = sampleAt(p),
      rush = Math.min(1.4, (Math.abs(p - before) / dt) * SECONDS_TO_RIDE) * (speed[Math.round(s)] / 30)
    pace += (rush - pace) * (1 - Math.exp(-dt * 5))
    if (!snapped && s > where.curtain - 60) {
      snapped = true
      takePhoto()
    }
    setDawn(dawnAt(s))
    seat(s)
    const ease = 1 - Math.exp(-dt * 5)
    look.x += (look.tx - look.x) * ease
    look.y += (look.ty - look.y) * ease
    kick *= Math.exp(-dt * 7)
    const shake = pace * 0.0045 + kick * 0.02
    // Your head turns and moves a little. The cart does not, so it is drawn turned back by the same amount.
    tilt.set(-look.y * (look.y < 0 ? 0.36 : 0.14) + Math.sin(time * 47) * shake, -look.x * 0.62, Math.sin(time * 39) * shake)
    camera.quaternion.copy(turn).multiply(nod.setFromEuler(tilt))
    seatAt.set(look.x * 0.2, -look.y * 0.06, 0)
    camera.position.add(spot.copy(seatAt).applyQuaternion(turn))
    back.copy(nod).invert()
    camera.fov = (camera.aspect < 0.8 ? 76 : 62) + Math.min(17, pace * 15) - kick * 5
    camera.updateProjectionMatrix()
    dome.position.copy(camera.position)

    const falling = smoothstep(-track[Math.round(s)].ahead.y, 0.22, 0.5)
    const upNow = Math.max(pressed ? 1 : 0, falling, smoothstep(s, where.curtain - 30, where.curtain + 30))
    raised += (upNow - raised) * (1 - Math.exp(-dt * 7))
    hands.forEach(({ mesh, grip }, k) => {
      const wave = Math.sin(time * 9 + k * 2) * 0.06 * raised
      mesh.rotation.set(lerp(1.475, 2.25, raised) + wave, 0, (k ? 1 : -1) * lerp(0.02, -0.14, raised) + wave)
      grip.rotation.x = lerp(1.25, -0.12, raised) + wave
    })
    // The cart leans against each bend and rattles with the speed.
    const here = track[Math.round(s)],
      bend = track[Math.min(N, Math.round(s) + 14)].ahead.dot(here.right)
    lean += (bend * Math.min(1, pace * 1.6) - lean) * ease
    front.quaternion.setFromEuler(leaning.set(0, lean * 0.1, -lean * 0.3)).premultiply(back)
    front.position.set(lean * 0.1, Math.sin(time * 61) * pace * 0.004, 0).sub(seatAt).applyQuaternion(back)
    const fear = fearAt(s) * (1 - (0.6 * words.broken()) / words.count)
    needle.rotation.z += (lerp(SWING, -SWING, fear) + Math.sin(time * 23) * 0.05 * fear - needle.rotation.z) * ease
    // The headlamps light the track, and the photo flash goes off as you go over the edge.
    const snap = Math.max(0, 1 - Math.abs(s - PHOTO) / 7)
    flash.position.copy(camera.position).addScaledVector(snap ? track[PHOTO].ahead : here.ahead, 7.5)
    flash.intensity = Math.max(34 * snap, 13 * (1 - wasDawn))
    words.tick(s, dt, hot, Math.min(1, 0.45 + camera.aspect * 0.4))
    track3d.chain.visible = s < where.crest + 40
    track3d.pull(time)
    fans.people.visible = s > where.dip
    show.tick(time)
    cave.visible = s > where.loop && s < where.dip
    ground.turn(dt)
    house.open(smoothstep(s, where.curtain - 290, where.curtain - 120))
    shine()
    renderer.render(scene, camera)
    onMove({
      pace,
      climb: s > where.lift - 40 && s < where.crest ? 1 : 0,
      hush: s > where.crest - 30 && s < where.drop,
      cave: smoothstep(s, portals[0] - 25, portals[0]) * (1 - smoothstep(s, portals[1], portals[1] + 25)),
      water: Math.min(1, Math.exp(-camera.position.distanceTo(falls.at) / 26) * 1.6 + 0.4 * Math.exp(-camera.position.distanceTo(shoreline) / 60)),
      dawn: wasDawn,
      crowd: smoothstep(s, where.fair - 60, where.curtain - 30),
      flash: snap > 0,
    })
    const gateNow = ARCHES.findIndex(i => was < i && s >= i && s - was < 200)
    if (gateNow >= 0) onGate(gateNow, pace)
    was = s
  }

  // Compile everything before it is first shown. This was the long freeze.
  seat(0)
  setDawn(0)
  train.visible = true
  house.open(1)
  for (const part of [...scene.children]) {
    if (part.isLight) continue
    await renderer.compileAsync(part, camera, scene)
    await breathe()
  }
  // Then hand it to the graphics card one piece per frame, or the first picture takes ten frames.
  const pieces = []
  scene.traverse(o => o.geometry && pieces.push([o, o.visible, o.frustumCulled]))
  for (const [o] of pieces) o.visible = false
  for (const [o, , culled] of pieces) {
    o.visible = true
    if (o.parent.geometry) o.parent.visible = true
    o.frustumCulled = false
    renderer.render(scene, camera)
    o.frustumCulled = culled
    o.visible = false
    if (o.parent.geometry) o.parent.visible = false
    await new Promise(requestAnimationFrame)
  }
  for (const [o, visible] of pieces) o.visible = visible
  train.visible = false

  const shoreline = V(LAKE.x, 0, LAKE.z),
    stop = new AbortController(),
    on = (target, type, fn) => target.addEventListener(type, fn, { signal: stop.signal, passive: true })
  const spotOn = e => [(e.offsetX / canvas.clientWidth) * 2 - 1, 1 - (e.offsetY / canvas.clientHeight) * 2]
  on(canvas, 'pointermove', e => {
    const [x, y] = spotOn(e)
    // On a phone you look around by sliding a finger sideways.
    if (e.pointerType !== 'mouse') {
      if (look.from !== null) look.tx = THREE.MathUtils.clamp((look.from - x) * 1.6, -1, 1)
      return
    }
    ;[look.tx, look.ty] = [x, -y]
    hot = words.under(x, y, camera)
    canvas.style.cursor = hot ? 'pointer' : ''
  })
  on(canvas, 'pointerleave', () => (look.tx = look.ty = 0))
  // Press a doubt to break it, the sky to send up a firework, or anywhere to throw your hands up.
  on(canvas, 'pointerdown', e => {
    const [x, y] = spotOn(e),
      doubt = words.under(x, y, camera, e.pointerType === 'mouse' ? 0.05 : 0.14)
    if (doubt) {
      words.smash(doubt)
      kick = 1
      onSmash(words.broken(), words.count)
      return
    }
    pressed = true
    if (e.pointerType !== 'mouse') look.from = x
    const s = sampleAt(p),
      way = V(x, y, 0.5).unproject(camera).sub(camera.position).normalize()
    if (way.y < 0.06 || (s > portals[0] - 20 && s < portals[1]) || s > where.curtain - 60) return
    show.launch(camera.position.clone().addScaledVector(way, 105))
    onLaunch()
  })
  for (const type of ['pointerup', 'pointercancel'])
    on(window, type, () => {
      pressed = false
      if (look.from === null) return
      look.from = null
      look.tx = 0
    })
  const seen = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null))
  seen.observe(canvas)
  return {
    ride: v => (to = v),
    stop() {
      stop.abort()
      seen.disconnect()
      sizes.disconnect()
      bars.disconnect()
      renderer.setAnimationLoop(null)
      renderer.dispose()
    },
  }
}
