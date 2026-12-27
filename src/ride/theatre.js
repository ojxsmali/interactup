import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { beam } from '../hall.js'
import { mascot } from './cart.js'
import { bulbs, lettering, liveBulbs, V } from './glow.js'
import { guests } from './people.js'
import { track, where } from './track.js'
import { rooms } from './village.js'

const { lerp } = THREE.MathUtils
const DOOR = { w: 13, h: 10.5 }
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const both = make => [-1, 1].flatMap(make)

// Wall silk: a leaf pattern in two shades of the same red.
function damask() {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }),
    x = c.getContext('2d', { willReadFrequently: true })
  x.fillStyle = '#5c1020'
  x.fillRect(0, 0, 256, 256)
  const motif = (cx, cy) => {
    for (const s of [-1, 1]) {
      x.save()
      x.translate(cx, cy)
      x.scale(s, 1)
      for (const [w, h, y, lean] of [[13, 46, -34, 0.35], [11, 36, 6, 0.75], [9, 28, 38, 1.1]]) {
        x.save()
        x.translate(3, y)
        x.rotate(lean)
        x.beginPath()
        x.moveTo(0, 0)
        x.bezierCurveTo(w * 1.6, -h * 0.3, w, -h * 0.9, 0, -h)
        x.bezierCurveTo(-w * 0.4, -h * 0.6, -w * 0.4, -h * 0.3, 0, 0)
        x.fill()
        x.restore()
      }
      x.restore()
    }
    x.beginPath()
    x.ellipse(cx, cy - 62, 7, 15, 0, 0, 7)
    x.fill()
  }
  x.fillStyle = '#77182b'
  for (const [cx, cy] of [[64, 96], [192, 224], [192, -32]]) motif(cx, cy)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(0.22, 0.22)
  map.anisotropy = 8
  return map
}

function planks() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }),
    x = c.getContext('2d', { willReadFrequently: true })
  for (let k = 0; k < 8; k++)
    for (let at = -((k * 197) % 300); at < 512; at += 300) {
      const v = 60 + ((k * 53 + at) % 34)
      x.fillStyle = `rgb(${v + 28} ${v * 0.52} ${v * 0.3})`
      x.fillRect(k * 64, at, 63, 298)
      for (let g = 0; g < 14; g++) {
        x.fillStyle = '#0000001f'
        x.fillRect(k * 64 + Math.random() * 62, at, 1 + Math.random() * 2, 298)
      }
      x.fillStyle = '#0007'
      for (const y of [8, 288]) for (const s of [12, 50]) x.fillRect(k * 64 + s, at + y, 3, 3)
    }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(7, 6)
  map.anisotropy = 8
  return map
}

// A playbill in a gilt frame.
function playbill(small, big) {
  const c = Object.assign(document.createElement('canvas'), { width: 320, height: 512 }),
    x = c.getContext('2d', { willReadFrequently: true })
  x.fillStyle = '#efe2c6'
  x.fillRect(0, 0, 320, 512)
  x.strokeStyle = '#6a1024'
  x.lineWidth = 5
  x.strokeRect(16, 16, 288, 480)
  x.lineWidth = 1.5
  x.strokeRect(25, 25, 270, 462)
  x.fillStyle = '#6a1024'
  x.textAlign = 'center'
  x.font = '600 44px "Bodoni Moda Variable"'
  x.fillText(small, 160, 100)
  x.font = '800 120px "Bodoni Moda Variable"'
  x.font = `800 ${Math.min(150, (120 * 236) / x.measureText(big).width)}px "Bodoni Moda Variable"`
  x.fillText(big, 160, 330)
  x.fillRect(60, 130, 200, 3)
  x.fillRect(60, 420, 200, 3)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

// A column with flutes, a base and a leafy capital.
export function column(h, r) {
  const shaft = new THREE.CylinderGeometry(r * 0.86, r, h, 60, 8, true),
    p = shaft.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      cut = 1 - 0.085 * Math.max(0, Math.cos(a * 20)) ** 0.6
    p.setX(i, p.getX(i) * cut).setZ(i, p.getZ(i) * cut)
  }
  shaft.computeVertexNormals()
  const ring = (y, size, thick) => new THREE.TorusGeometry(size, thick, 8, 30).rotateX(Math.PI / 2).translate(0, y, 0)
  const leaves = []
  for (let row = 0; row < 2; row++)
    for (let k = 0; k < 10; k++)
      leaves.push(new THREE.SphereGeometry(1, 8, 8).scale(0.13, 0.34, 0.07).rotateX(0.42).translate(0, h / 2 + 0.3 + row * 0.34, r * (0.95 + row * 0.12)).rotateY(((k + row * 0.5) / 10) * Math.PI * 2))
  return mergeGeometries([
    shaft,
    ring(-h / 2 + 0.1, r * 1.12, 0.13),
    ring(-h / 2 + 0.36, r * 1.02, 0.08),
    ring(h / 2 - 0.05, r * 0.92, 0.07),
    ...leaves,
    ...both(s => both(z => new THREE.TorusGeometry(0.17, 0.065, 8, 16, 5).translate(s * r * 1.15, h / 2 + 0.92, z * r * 0.72))),
    box(r * 3, 0.24, r * 3, 0, h / 2 + 1.14, 0),
    box(r * 2.9, 0.5, r * 2.9, 0, -h / 2 - 0.22, 0),
  ])
}

function front(silk, gilt, glow) {
  const g = new THREE.Group(),
    put = (geo, material) => {
      const mesh = new THREE.Mesh(geo, material)
      mesh.castShadow = mesh.receiveShadow = true
      g.add(mesh)
      return mesh
    }
  const roof = [[-26, 15], [-15, 17], [0, 23], [15, 17], [26, 15]]
  const wall = new THREE.Shape([[-26, -4], [26, -4], ...[...roof].reverse()].map(([x, y]) => new THREE.Vector2(x, y)))
  const hole = new THREE.Path().moveTo(-DOOR.w / 2, -1)
  hole.lineTo(-DOOR.w / 2, DOOR.h - 3)
  hole.quadraticCurveTo(0, DOOR.h + 4, DOOR.w / 2, DOOR.h - 3)
  hole.lineTo(DOOR.w / 2, -1)
  wall.holes.push(hole)
  put(new THREE.ExtrudeGeometry(wall, { depth: 1.2, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 2 }), silk)

  const gold = []
  for (const x of [-24.4, -17, -9.6, 9.6, 17, 24.4]) gold.push(column(12, 0.62).translate(x, 6.2, 2.2))
  // Ledges: a heavy one over the columns with a row of teeth below it, then the sloping ones.
  gold.push(box(54, 0.5, 3.4, 0, 14.05, 1.9), box(53, 0.36, 2.9, 0, 13.6, 1.8), box(53, 0.3, 2.2, 0, 14.5, 1.6))
  for (let x = -26; x <= 26; x += 0.72) gold.push(box(0.34, 0.34, 0.5, x, 13.28, 3))
  for (let k = 1; k < roof.length; k++) {
    const [[ax, ay], [bx, by]] = [roof[k - 1], roof[k]],
      long = Math.hypot(bx - ax, by - ay)
    for (const [thick, deep, up] of [[0.42, 2.6, 0.15], [0.24, 1.9, -0.3]])
      gold.push(box(long + 0.3, thick, deep, 0, up, 0.9).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, 0))
  }
  // A sunburst that rises over the name.
  for (let k = 0; k <= 14; k++) {
    const a = lerp(0.62, Math.PI - 0.62, k / 14)
    gold.push(box(k % 2 ? 1 : 1.7, 0.14, 0.12, 6.1 + (k % 2 ? 0 : 0.35), 0, 0).rotateZ(a).scale(1.35, 0.5, 1).translate(0, 16.3, 1.45))
  }
  // A railing with urns along both shoulders.
  const post = new THREE.LatheGeometry([[0.05, 0], [0.13, 0.02], [0.08, 0.14], [0.15, 0.36], [0.07, 0.62], [0.12, 0.76], [0.05, 0.8]].map(p => new THREE.Vector2(...p)), 9)
  for (const s of [-1, 1]) {
    for (let x = 15.8; x < 26; x += 0.5) gold.push(post.clone().translate(s * x, 14.7 + (26 - x) * 0.18, 2.6))
    gold.push(box(10.8, 0.2, 0.5, 0, 0, 0).rotateZ(-s * 0.178).translate(s * 20.8, 16.5, 2.6))
    for (const x of [15.4, 26]) gold.push(new THREE.LatheGeometry([[0, 0], [0.42, 0.02], [0.2, 0.3], [0.5, 0.95], [0.62, 1.25], [0.4, 1.4], [0.16, 1.62], [0, 1.95]].map(p => new THREE.Vector2(...p)), 20).translate(s * x, 14.7 + (26 - x) * 0.18, 2.6))
  }
  gold.push(mascot().scale(10, 10, 10).translate(0, 23, 1))
  // A moulded frame round the door.
  const arch = hole.getPoints(40)
  for (const [grow, thick, z] of [[0.5, 0.26, 1.55], [1.15, 0.15, 1.5]]) {
    const path = new THREE.CatmullRomCurve3(arch.map(p => V(p.x * (1 + grow / (DOOR.w / 2)), p.y + (p.y > 0 ? grow * 0.85 * (p.y / DOOR.h) : 0), z)))
    gold.push(new THREE.TubeGeometry(path, 160, thick, 8))
  }
  // Upper windows with their own frames, and playbills below them.
  const glass = [],
    bills = [['Tonight', 'You'], ['Free entry', 'Speak']]
  for (const x of [-20.7, -13.3, 13.3, 20.7]) {
    const pane = new THREE.PlaneGeometry(2.6, 3.7),
      { uv } = pane.attributes,
      k = Math.round(x + 30) % 8
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + k) / 8)
    glass.push(pane.translate(x, 9.4, 1.46))
    gold.push(box(3.5, 0.28, 0.6, x, 7.35, 1.7), box(3.2, 0.2, 0.4, x, 11.35, 1.6), box(0.24, 4, 0.4, x - 1.45, 9.4, 1.6), box(0.24, 4, 0.4, x + 1.45, 9.4, 1.6))
    gold.push(...both(s => box(1.9, 0.2, 0.46, 0, 0, 0).rotateZ(-s * 0.42).translate(x + s * 0.86, 11.83, 1.62)))
    for (let b = -3; b <= 3; b++) gold.push(post.clone().scale(1, 0.9, 1).translate(x + b * 0.42, 7.45, 1.95))
    gold.push(box(3.1, 0.12, 0.3, x, 8.2, 1.95))
    const bill = put(new THREE.PlaneGeometry(2.3, 3.7).translate(x, 3.5, 1.47), new THREE.MeshLambertMaterial({ map: playbill(...bills[Math.abs(x) > 15 ? 0 : 1]) }))
    bill.castShadow = false
    gold.push(box(2.8, 0.22, 0.3, x, 5.45, 1.55), box(2.8, 0.22, 0.3, x, 1.55, 1.55), box(0.22, 4.1, 0.3, x - 1.28, 3.5, 1.55), box(0.22, 4.1, 0.3, x + 1.28, 3.5, 1.55))
  }
  put(mergeGeometries(glass), glow).castShadow = false
  put(mergeGeometries(gold.map(o => (o.index ? o.toNonIndexed() : o))), gilt)
  // Steps up to the door, left and right of the rails.
  put(mergeGeometries([0, 1, 2].map(k => box(54 - k * 1.2, 0.34, 2.2, 0, -0.95 + k * 0.3, 5 - k * 1))), new THREE.MeshLambertMaterial({ color: '#7d5a45' }))

  // The building behind: side walls, a ribbed roof and a dome.
  const skin = new THREE.MeshLambertMaterial({ color: '#4a0e1a', side: THREE.DoubleSide })
  put(mergeGeometries(both(s => new THREE.PlaneGeometry(56, 20).rotateY((s * Math.PI) / 2).translate(s * 25.8, 5, -28)).concat(new THREE.PlaneGeometry(52, 20).rotateY(Math.PI).translate(0, 5, -56))), skin)
  const slope = both(s => new THREE.PlaneGeometry(26.8, 56).rotateX(-Math.PI / 2).rotateZ(-s * 0.255).translate(s * 12.95, 18.4, -28))
  put(mergeGeometries(slope), new THREE.MeshLambertMaterial({ color: '#330812', side: THREE.DoubleSide }))
  const ribs = []
  for (let z = -54; z < 0; z += 3) ribs.push(...both(s => box(26.8, 0.22, 0.22, 0, 0, 0).rotateZ(-s * 0.255).translate(s * 12.95, 18.5, z)))
  const cy = 19,
    cz = -30
  put(new THREE.SphereGeometry(13, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.86, 1).translate(0, cy, cz), new THREE.MeshLambertMaterial({ color: '#5a1020' }))
  for (let k = 0; k < 16; k++) ribs.push(new THREE.TorusGeometry(13.06, 0.17, 6, 26, Math.PI / 2).scale(1, 0.86, 1).rotateY((k / 16) * Math.PI * 2).translate(0, cy, cz))
  ribs.push(new THREE.CylinderGeometry(2, 2.3, 2.4, 16).translate(0, cy + 12, cz), new THREE.SphereGeometry(2, 18, 10, 0, 6.3, 0, 1.57).translate(0, cy + 13.2, cz), new THREE.ConeGeometry(0.22, 3.4, 8).translate(0, cy + 16.6, cz))
  put(mergeGeometries(ribs.map(o => o.toNonIndexed())), gilt)

  const trim = []
  for (let k = 0; k < arch.length; k++) {
    const a = arch[k],
      b = arch[Math.min(arch.length - 1, k + 1)],
      n = Math.max(1, Math.round(a.distanceTo(b) / 0.6))
    for (let j = 0; j < n; j++) trim.push(V((a.x + ((b.x - a.x) * j) / n) * 1.13, (a.y + ((b.y - a.y) * j) / n) * 1.05, 1.95))
  }
  for (let k = 1; k < roof.length; k++)
    for (let t = 0; t < 1; t += 0.05) trim.push(V(lerp(roof[k - 1][0], roof[k][0], t), lerp(roof[k - 1][1], roof[k][1], t) + 0.1, 2.35))
  g.add(bulbs(trim, 0.9))
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(17, 4.25), new THREE.MeshBasicMaterial({ map: lettering('InteractUp', { size: 170 }), transparent: true }))
  sign.position.set(0, 16.6, 1.75)
  g.add(sign)
  return g
}

function drapes(light) {
  const half = (DOOR.w / 2).toFixed(2)
  const velvet = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...light, uOpen: { value: 0 } },
    vertexShader: `uniform float uOpen, uTime; varying vec2 vAt; varying float vFold;
      void main() { vec3 p = position; float s = sign(p.x), x = abs(p.x);
        // Drawn up and back, so the cloth hangs in a curve from the top corners.
        float pull = uOpen * (.62 + .38 * smoothstep(${DOOR.h.toFixed(1)}, 1., p.y));
        p.x = s * mix(x, ${half} - (${half} - x) * .07, pull);
        vFold = sin(x * 6.8 + sin(x * 2.3) * 1.2) * .5 + .5;
        p.z += (vFold - .5) * .5 * (1. + uOpen) + sin(uTime * 1.3 + p.y * .6 + x) * .07;
        vAt = vec2(x, position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec2 vAt; varying float vFold;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float nap = .9 + .1 * h(floor(vAt * vec2(90., 40.))), crease = .5 + .5 * sin(vAt.x * 23. + sin(vAt.y * .9) * 1.5);
        vec3 c = mix(vec3(.045, .003, .009), vec3(.36, .018, .042), pow(vFold, 1.6) * (.72 + .28 * crease)) * nap;
        c += vec3(.32, .07, .06) * pow(vFold, 9.) * .35;
        c *= .5 + .5 * smoothstep(12., 3., vAt.y);
        // Gold fringe and two bands of braid along the hem.
        float hem = step(vAt.y, .5) + step(abs(vAt.y - .72), .05) + step(abs(vAt.y - .95), .03);
        c = mix(c, vec3(.72, .43, .14) * (.45 + .55 * vFold) * (vAt.y < .5 ? .6 + .4 * step(.4, fract(vAt.x * 16.)) : 1.), min(1., hem));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const meshes = both(s => new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w / 2 - 0.02, DOOR.h + 2, 90, 10).translate(s * (DOOR.w / 4 + 0.01), DOOR.h / 2 + 0.2, -0.5), velvet))
  // Swags along the top that never open.
  const swags = [],
    paint = new THREE.MeshLambertMaterial({ color: '#8a1428', side: THREE.DoubleSide }),
    fringe = []
  for (let k = 0; k < 5; k++) {
    const wide = DOOR.w / 5,
      geo = new THREE.PlaneGeometry(wide, 1.7, 22, 12),
      p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) / wide) * 2,
        v = 0.5 - p.getY(i) / 1.7,
        y = -v * (0.55 + 1.15 * (1 - u * u))
      p.setXYZ(i, p.getX(i), y, 0.35 * Math.sin(v * 17) * (1 - u * u) * 0.4 + 0.3 * (1 - u * u))
      if (v > 0.99) fringe.push(new THREE.CylinderGeometry(0.035, 0.05, 0.24, 5).translate((k - 2) * wide + p.getX(i), DOOR.h + 0.6 + y - 0.1, 0.1 + 0.3 * (1 - u * u)))
    }
    geo.computeVertexNormals()
    swags.push(geo.translate((k - 2) * wide, DOOR.h + 0.6, 0.1))
  }
  return { velvet, meshes: [...meshes, new THREE.Mesh(mergeGeometries(swags), paint)], fringe: mergeGeometries(fringe) }
}

// The end of the line: a curtain that opens, and a full house on its feet behind it.
export async function theatre(light, breathe) {
  const g = new THREE.Group(),
    { p } = track[where.curtain],
    silk = new THREE.MeshLambertMaterial({ map: damask() }),
    gilt = new THREE.MeshStandardMaterial({ color: '#c79348', roughness: 0.33, metalness: 0.82, side: THREE.DoubleSide }),
    glow = new THREE.MeshBasicMaterial({ map: rooms(), color: new THREE.Color(1.2, 1.2, 1.2) })
  g.position.set(p.x, p.y - 0.75, p.z)
  g.add(front(silk, gilt, glow))
  await breathe()
  const { velvet, meshes, fringe } = drapes(light)
  g.add(...meshes, new THREE.Mesh(fringe, gilt))

  // Inside. The seats are laid out on arcs round a point just behind the footlights.
  const inside = [],
    C = V(0, 0, -23),
    on = (r, a, y) => V(C.x + Math.sin(a) * r, y, C.z - Math.cos(a) * r),
    lit = material => Object.assign(material, { fog: false })
  const boards = new THREE.Mesh(box(34, 0.6, 34, 0, -0.42, -16.4), lit(new THREE.MeshLambertMaterial({ map: planks(), color: '#a88a80' })))
  g.add(boards)
  const hall = lit(new THREE.MeshLambertMaterial({ map: damask(), side: THREE.BackSide, color: '#b9808a' }))
  hall.map.repeat.set(26, 5)
  inside.push(new THREE.Mesh(new THREE.CylinderGeometry(25.5, 25.5, 24, 90, 1, true).translate(C.x, 9, C.z), hall))
  inside.push(new THREE.Mesh(new THREE.SphereGeometry(25.6, 48, 14, 0, 6.3, 0, 1.57).scale(1, 0.32, 1).translate(C.x, 18.5, C.z), lit(new THREE.MeshLambertMaterial({ color: '#7a2030', side: THREE.BackSide }))))
  const arc = (r, y, w, h, wide = 1.9) => {
    // A curved ledge: what the front of a balcony is made of.
    const pts = [[r, y], [r - w, y], [r - w - 0.12, y + h * 0.4], [r - w, y + h], [r, y + h]].map(q => new THREE.Vector2(...q))
    return new THREE.LatheGeometry(pts, 70, Math.PI - wide, wide * 2).translate(C.x, 0, C.z)
  }
  const ivory = lit(new THREE.MeshLambertMaterial({ color: '#8f1d31', side: THREE.DoubleSide })),
    gold = [],
    fronts = [],
    lamps = [],
    seats = [],
    far = []
  for (const y of [7.4, 12.2]) {
    fronts.push(arc(25.4, y, 4, 1.15))
    for (const h of [0.02, 1.15]) gold.push(new THREE.TorusGeometry(21.45, 0.12, 8, 110, 3.8).rotateX(-Math.PI / 2).rotateY(Math.PI / 2 - 1.9 + 0).translate(C.x, y + h, C.z))
    for (let k = 0; k <= 46; k++) {
      const a = lerp(-1.85, 1.85, k / 46),
        at = on(21.3, a, y + 0.58)
      if (k % 2) gold.push(new THREE.SphereGeometry(0.24, 10, 8).scale(1, 1.2, 0.5).rotateY(-a).translate(at.x, at.y, at.z))
      else lamps.push(on(21.1, a, y + 1.42))
    }
    for (let r = 22.3; r < 25; r += 1.15) for (let a = -1.75; a < 1.75; a += 0.98 / r) far.push({ at: on(r, a + Math.random() * 0.012, y + (r - 22.3) * 0.5 + 0.35), towards: V(0, 0, -26), size: 1.05 })
    for (let k = 0; k <= 12; k++) {
      const at = on(23.6, lerp(-1.8, 1.8, k / 12), y - 2.4)
      gold.push(new THREE.CylinderGeometry(0.13, 0.17, 4.9, 12).translate(at.x, at.y, at.z))
    }
  }
  const rows = []
  for (let row = 0; row < 9; row++) {
    const r = 11.6 + row * 1.22,
      y = row * 0.5 - 0.5
    rows.push(new THREE.RingGeometry(r - 0.62, r + 0.62, 60, 1, Math.PI / 2 - 1.2, 2.4).rotateX(-Math.PI / 2).translate(C.x, y, C.z))
    rows.push(new THREE.CylinderGeometry(r - 0.62, r - 0.62, 0.5, 60, 1, true, Math.PI - 1.2, 2.4).translate(C.x, y - 0.25, C.z))
    for (let a = -1.17; a < 1.17; a += 0.94 / r) {
      if (Math.abs(Math.abs(a) - 0.5) * r < 0.55) continue
      ;(row < 4 ? seats : far).push({ at: on(r, a + (Math.random() - 0.5) * 0.012, y), towards: V(0, 0, -26) })
    }
  }
  inside.push(new THREE.Mesh(mergeGeometries(rows), lit(new THREE.MeshLambertMaterial({ color: '#4c0f1b', side: THREE.DoubleSide }))))
  inside.push(new THREE.Mesh(mergeGeometries(fronts), ivory), guests(seats, light.uTime, { fog: false }), guests(far, light.uTime, { fog: false, near: false }))
  // The chandelier: rings of candles, and strings of glass that run up to the chain.
  const drops = [],
    CH = V(0, 11.6, -33.5)
  for (const [r, y, n] of [[3.6, 0, 30], [2.7, 1.1, 24], [1.7, 2.1, 16], [0.8, 3, 9]]) {
    gold.push(new THREE.TorusGeometry(r, 0.07, 8, 60).rotateX(Math.PI / 2).translate(CH.x, CH.y + y, CH.z))
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2,
        at = V(CH.x + Math.cos(a) * r, CH.y + y, CH.z + Math.sin(a) * r)
      lamps.push(at.clone().add(V(0, 0.34, 0)))
      gold.push(new THREE.CylinderGeometry(0.035, 0.05, 0.26, 6).translate(at.x, at.y + 0.14, at.z))
      for (let j = 1; j < 7; j++) drops.push(V(CH.x + Math.cos(a) * r * (1 - j * 0.12), CH.y + y - Math.sin((j / 7) * 3.1) * 0.85, CH.z + Math.sin(a) * r * (1 - j * 0.12)))
    }
  }
  gold.push(new THREE.CylinderGeometry(0.06, 0.06, 10, 8).translate(CH.x, CH.y + 8, CH.z))
  // Footlights along the edge of the stage, each behind a little shell.
  for (let k = -10; k <= 10; k++) {
    if (Math.abs(k) < 1) continue
    gold.push(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI).scale(1, 0.9, 0.7).translate(k * 1.5, -0.05, -33.1))
    lamps.push(V(k * 1.5, 0.08, -32.9))
  }
  inside.push(new THREE.Mesh(mergeGeometries(gold.map(o => o.toNonIndexed())), lit(gilt.clone())), bulbs(lamps, 0.95), bulbs(drops, 0.26, '#ffe6bd'))
  for (const [x, tilt] of [[-9, 0.4], [9, -0.4], [-3.4, 0.16], [3.4, -0.16]]) {
    const ray = beam('#f0cf8c', 19, 1.9)
    ray.material.uniforms.uOn.value = 1
    ray.position.set(x, 9.5, -30)
    ray.rotation.z = tilt
    inside.push(ray)
  }
  inside.push(
    liveBulbs(
      Array.from({ length: 420 }, () => V((Math.random() - 0.5) * 34, Math.random() * 18, -12 - Math.random() * 34)),
      0.34,
      '#ffd48a',
      light,
      'at.y = mod(at.y - uTime * (1. + rnd), 18.); at.x += sin(uTime * 1.5 + rnd * 40.) * .7;',
    ),
  )
  g.add(...inside)
  return {
    group: g,
    open(k) {
      velvet.uniforms.uOpen.value = k
      for (const o of inside) o.visible = k > 0
    },
  }
}
