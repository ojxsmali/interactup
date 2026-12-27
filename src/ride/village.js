import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bulbs, liveBulbs, V } from './glow.js'
import { hash, nearestRail } from './land.js'
import { masonry } from './paint.js'

const { lerp } = THREE.MathUtils
const TILES = 0,
  PLASTER = 1,
  STONE = 2,
  PLANKS = 3
const COLOR = { roof: '#8e1c2c', wall: '#d9b98a', beam: '#3c1412', stone: '#8c7462', door: '#6a1526', frame: '#c79a58' }

// Points a shape at one part of the masonry sheet and paints it. `size` is how many metres one part covers.
// The part travels in the hundreds of u, so a wall can repeat its bricks without running into the next part.
function dress(geo, cell, color, size = 3.2) {
  const out = geo.index ? geo.toNonIndexed() : geo,
    { position: p, normal: n } = out.attributes,
    uv = new Float32Array(p.count * 2),
    c = new THREE.Color(color)
  for (let i = 0; i < p.count; i += 3) {
    // Read each face from its own side, so tiles run down a roof and stone courses stay level.
    const flat = Math.abs(n.getY(i)) > 0.92,
      wide = Math.abs(n.getX(i)) > Math.abs(n.getZ(i))
    const at = [0, 1, 2].map(k => [(wide ? p.getZ(i + k) : p.getX(i + k)) / size, (flat ? (wide ? p.getX(i + k) : p.getZ(i + k)) : p.getY(i + k) / Math.max(0.35, Math.sqrt(1 - n.getY(i) ** 2))) / size])
    at.forEach(([u, v], k) => uv.set([cell * 100 + 50 + u, v], (i + k) * 2))
  }
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  out.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3))
  return out
}
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

// Half a gable roof is a slab leaning on the ridge.
function gable(w, d, y, rise, over) {
  const run = d / 2 + over,
    a = Math.atan2(rise, d / 2),
    long = run / Math.cos(a) + 0.08
  const slabs = [-1, 1].flatMap(s => {
    const slab = (thick, up, grow) =>
      new THREE.BoxGeometry(w + over * 2 + grow, thick, long).translate(0, up, long / 2 - 0.05).rotateX(a).scale(1, 1, s).translate(0, y + rise + 0.06, 0)
    const tiles = slab(0.13, 0.05, 0)
    const under = slab(0.08, -0.06, -0.1)
    if (s < 0) for (const g of [tiles, under]) flip(g)
    return [dress(tiles, TILES, COLOR.roof, 1.9), dress(under, PLANKS, COLOR.beam, 1.6)]
  })
  const ridge = dress(new THREE.CylinderGeometry(0.11, 0.11, w + over * 2 + 0.06, 7).rotateZ(Math.PI / 2).translate(0, y + rise + 0.16, 0), STONE, '#701522')
  // The wall goes on up to the ridge at both ends.
  const end = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)])
  const wall = new THREE.ExtrudeGeometry(end, { depth: w, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-w / 2, y, 0)
  return [...slabs, ridge, dress(wall, PLASTER, COLOR.wall)]
}
function flip(geo) {
  const { array } = geo.index
  for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]]
  geo.computeVertexNormals()
}

// One house with everything on it. Windows are kept apart, because they shine.
function house({ w, d, high, rise, floors, chimney, porch }) {
  const parts = [],
    glass = [],
    add = (geo, cell, color, size) => parts.push(dress(geo, cell, color, size)),
    beam = (bw, bh, bd, x, y, z) => add(box(bw, bh, bd, x, y, z), PLANKS, COLOR.beam, 1.2),
    base = 0.45,
    top = base + high
  add(box(w + 0.16, base + 1.6, d + 0.16, 0, base / 2 - 0.8, 0), STONE, COLOR.stone, 2.2)
  add(box(w, high, d, 0, base + high / 2, 0), PLASTER, COLOR.wall)
  parts.push(...gable(w, d, top, rise, 0.38))
  // The timber frame stands a little proud of the plaster.
  const t = 0.15
  for (const x of [-1, 1]) for (const z of [-1, 1]) beam(t, high, t, x * (w / 2), base + high / 2, z * (d / 2))
  for (let f = 0; f <= floors; f++) {
    const y = base + (high * f) / floors
    for (const z of [-1, 1]) beam(w + t, t, t, 0, y, z * (d / 2))
    for (const x of [-1, 1]) beam(t, t, d + t, x * (w / 2), y, 0)
  }
  const storey = high / floors
  for (let f = 0; f < floors; f++)
    for (const z of [-1, 1])
      for (const s of [-1, 1]) {
        const long = Math.hypot(storey, w * 0.2)
        parts.push(dress(box(0.1, long, 0.07, 0, 0, 0).rotateZ(-s * Math.atan2(w * 0.2, storey)).translate(s * (w / 2 - w * 0.1), base + storey * (f + 0.5), z * (d / 2 + 0.03)), PLANKS, COLOR.beam, 1.2))
      }
  for (const s of [-1, 1]) beam(0.1, rise * 0.86, 0.1, s * (w / 2 + 0.03), top + rise * 0.43, 0)
  // Barge boards along the edge of the roof at both ends.
  const lean = Math.atan2(rise, d / 2)
  for (const s of [-1, 1])
    for (const z of [-1, 1])
      parts.push(dress(box(0.08, 0.2, (d / 2 + 0.38) / Math.cos(lean), 0, 0, 0).rotateX(z * lean).translate(s * (w / 2 + 0.4), top + rise / 2 - 0.1, z * (d / 4 + 0.13)), PLANKS, '#b88a4c', 1.2))
  const pane = (x, y, z, turn, pw = 0.62, ph = 0.86) => {
    const place = g => g.rotateY(turn).translate(x, y, z)
    const view = new THREE.PlaneGeometry(pw, ph).translate(0, 0, 0.035),
      { uv } = view.attributes
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + glass.length * 3) / 8)
    glass.push(place(view))
    for (const [bw, bh, bx, by] of [[pw + 0.2, 0.1, 0, ph / 2 + 0.05], [pw + 0.3, 0.12, 0, -ph / 2 - 0.05], [0.1, ph, -pw / 2 - 0.05, 0], [0.1, ph, pw / 2 + 0.05, 0]])
      parts.push(dress(place(box(bw, bh, 0.14, bx, by, 0.05)), PLANKS, COLOR.frame, 1.2))
    for (const s of [-1, 1]) parts.push(dress(place(box(pw / 2, ph + 0.06, 0.05, 0, 0, 0).rotateY(-s * 0.35).translate(s * (pw * 0.75 + 0.12), 0, 0.11)), PLANKS, COLOR.door, 0.9))
  }
  for (let f = 0; f < floors; f++) {
    const y = base + storey * (f + 0.54)
    for (const s of [-1, 1]) {
      pane(s * w * 0.27, y, d / 2, 0)
      pane(s * w * 0.2, y, -d / 2, Math.PI)
      if (f || s > 0) pane(s * (w / 2), y, 0, (s * Math.PI) / 2)
    }
  }
  pane(w / 2, top + rise * 0.3, 0.34, Math.PI / 2, 0.34, 0.42)
  add(box(0.72, 1.35, 0.1, 0, base + 0.62, d / 2 + 0.03), PLANKS, COLOR.door, 1.1)
  for (const s of [-1, 1]) beam(0.1, 1.45, 0.16, s * 0.41, base + 0.68, d / 2 + 0.04)
  beam(0.92, 0.12, 0.2, 0, base + 1.42, d / 2 + 0.05)
  for (let k = 0; k < 3; k++) add(box(1.1, 0.16, 0.3, 0, base - 0.1 - k * 0.16, d / 2 + 0.24 + k * 0.28), STONE, '#a08974', 2)
  if (porch) {
    for (const s of [-1, 1]) beam(0.11, 1.75, 0.11, s * 0.72, base + 0.75, d / 2 + 0.95)
    parts.push(dress(box(1.9, 0.09, 1.25, 0, 0, 0).rotateX(0.42).translate(0, base + 1.82, d / 2 + 0.55), TILES, COLOR.roof, 1.9))
  }
  const stack = V(w * chimney, top + rise + 0.75, -d * 0.18)
  add(box(0.46, 2.3, 0.46, stack.x, stack.y - 1.1, stack.z), STONE, COLOR.stone, 1.6)
  add(box(0.6, 0.12, 0.6, stack.x, stack.y + 0.04, stack.z), STONE, '#a08974', 1.6)
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 7).translate(stack.x + s * 0.11, stack.y + 0.22, stack.z), PLASTER, '#7d2a22')
  return { body: mergeGeometries(parts.map(plain)), glass: mergeGeometries(glass), stack, lamp: V(0.56, base + 1.25, d / 2 + 0.2) }
}
// Extruded shapes carry groups, and merging wants every part to be the same.
const plain = geo => {
  geo.clearGroups()
  return geo.index ? geo.toNonIndexed() : geo
}

// Eight lit windows, each with someone else's evening behind it.
export function rooms() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 192 }),
    x = c.getContext('2d', { willReadFrequently: true })
  for (let k = 0; k < 8; k++) {
    x.save()
    x.translate(k * 128, 0)
    const lamp = x.createRadialGradient(40 + ((k * 37) % 60), 70, 4, 64, 100, 130)
    lamp.addColorStop(0, '#fff0c4')
    lamp.addColorStop(0.4, '#ffb95e')
    lamp.addColorStop(1, '#8c3a16')
    x.fillStyle = lamp
    x.fillRect(0, 0, 128, 192)
    x.fillStyle = '#2a0c0c'
    if (k % 3 === 0) {
      x.beginPath()
      x.arc(70, 96, 17, 0, 7)
      x.fill()
      x.beginPath()
      x.roundRect(42, 116, 56, 90, 20)
      x.fill()
    } else if (k % 3 === 1) {
      x.fillRect(16, 128, 60, 6)
      for (let b = 0; b < 7; b++) x.fillRect(18 + b * 8, 104 + (b % 3) * 4, 6, 24)
    } else {
      x.beginPath()
      x.moveTo(84, 40)
      x.lineTo(108, 74)
      x.lineTo(60, 74)
      x.fill()
      x.fillRect(82, 0, 4, 42)
    }
    // Drawn-back curtains and the bars of the window.
    x.fillStyle = '#7a1a26cc'
    for (const s of [0, 1]) {
      x.beginPath()
      x.moveTo(s * 128, 0)
      x.lineTo(s ? 74 : 54, 0)
      x.quadraticCurveTo(s ? 112 : 16, 90, s ? 116 : 12, 192)
      x.lineTo(s * 128, 192)
      x.fill()
    }
    x.fillStyle = '#3c1612'
    x.fillRect(60, 0, 8, 192)
    x.fillRect(0, 62, 128, 7)
    x.fillRect(0, 128, 128, 7)
    x.restore()
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = THREE.RepeatWrapping
  map.anisotropy = 8
  return map
}

const KINDS = [
  { w: 3.6, d: 2.7, high: 2, rise: 1.45, floors: 1, chimney: 0.28, porch: true },
  { w: 3.3, d: 2.9, high: 3.7, rise: 1.6, floors: 2, chimney: -0.3, porch: false },
  { w: 5, d: 2.8, high: 3.5, rise: 1.35, floors: 2, chimney: 0.34, porch: true },
]
const DISTANCE = [9, 58] // how far from the rails people live

export async function village(soil, light, plenty, breathe) {
  const homes = []
  for (let i = 0; i < 3400 && homes.length < 120; i++) {
    const x = lerp(-70, 110, hash(i, 11)),
      z = lerp(-215, -545, hash(i, 12)),
      away = nearestRail(x, z)
    if (i % 40 === 0) await breathe()
    if (away < DISTANCE[0] || away > DISTANCE[1]) continue
    const y = soil.height(x, z)
    if (y < 0.9 || y > 22 || Math.abs(soil.height(x + 3, z) - y) + Math.abs(soil.height(x, z + 3) - y) > 1.7) continue
    if (homes.some(h => (h.x - x) ** 2 + (h.z - z) ** 2 < 34)) continue
    soil.settle(x, z, 4.6, 0.55)
    homes.push({ x, y, z, s: 0.95 + hash(i, 13) * 0.3, i, turn: Math.round(hash(i, 14) * 8) * 0.785 + (hash(i, 15) - 0.5) * 0.4 })
  }
  const brick = new THREE.MeshLambertMaterial({ map: masonry(), vertexColors: true }),
    lit = new THREE.MeshBasicMaterial({ map: rooms(), color: new THREE.Color(1.25, 1.25, 1.25) })
  brick.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `float part = floor(vMapUv.x / 100.);
      vec2 spot = fract(vec2(vMapUv.x - part * 100., vMapUv.y));
      diffuseColor *= textureGrad(map, vec2((part + .01 + .98 * spot.x) / 4., spot.y), dFdx(vMapUv) * vec2(.25, 1.), dFdy(vMapUv) * vec2(.25, 1.));`,
    )
  }
  // No two houses have the same people behind the same window.
  lit.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x += floor(mod(instanceMatrix[3].x * 3.7, 8.)) / 8.;')
  }
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = V(0, 1, 0),
    smoke = [],
    lamps = [],
    halos = [],
    made = []
  for (const [k, kind] of KINDS.entries()) {
    const { body, glass, stack, lamp } = house(kind),
      mine = homes.filter(h => h.i % 3 === k),
      walls = new THREE.InstancedMesh(body, brick, mine.length),
      panes = new THREE.InstancedMesh(glass, lit, mine.length)
    mine.forEach(({ x, y, z, s, i, turn }, j) => {
      m.compose(V(x, y + 0.1, z), q.setFromAxisAngle(up, turn), V(s, s, s))
      walls.setMatrixAt(j, m)
      panes.setMatrixAt(j, m)
      walls.setColorAt(j, new THREE.Color().setHSL(0.05 + hash(i, 16) * 0.05, 0.35, lerp(0.62, 0.92, hash(i, 17))))
      if (hash(i, 18) < 0.55) for (let n = 0; n < 7; n++) smoke.push(stack.clone().add(V(0, 0.4, 0)).applyMatrix4(m))
      lamps.push(lamp.clone().applyMatrix4(m))
      halos.push(V(0, kind.high * 0.62, kind.d / 2 + 0.7).applyMatrix4(m))
    })
    walls.castShadow = walls.receiveShadow = plenty
    made.push(walls, panes)
    await breathe()
  }
  return [
    ...made,
    bulbs(lamps, 0.85, '#ffc070'),
    bulbs(halos, 5.5, '#2c1408'),
    liveBulbs(
      smoke,
      2.4,
      '#33211c',
      light,
      'float t = fract(uTime * .07 + rnd); at += vec3(sin(t * 4. + rnd * 6.) * .4 + t * 2.6, t * 6.5, t * .9); size *= .3 + t * 1.5; on = smoothstep(0., .12, t) * (1. - t) * .8;',
    ),
  ]
}
