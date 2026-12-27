import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bulbs, V } from './glow.js'
import { guests, KNUCKLES, riderArm } from './people.js'

const { lerp } = THREE.MathUtils
export const SWING = 2.15 // how far the needle swings each way

// Carriage paint, seen from above: deep red lacquer, gold lines, and a spray of leaves round the middle.
function lacquer() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }),
    x = c.getContext('2d', { willReadFrequently: true }),
    deep = x.createRadialGradient(512, 560, 60, 512, 520, 640)
  deep.addColorStop(0, '#8d1a30')
  deep.addColorStop(0.6, '#5c0d1e')
  deep.addColorStop(1, '#2c050e')
  x.fillStyle = deep
  x.fillRect(0, 0, 1024, 1024)
  const gold = x.createLinearGradient(0, 0, 1024, 1024)
  for (const [t, color] of [[0, '#8f6126'], [0.3, '#f1cf86'], [0.5, '#a8752f'], [0.72, '#ffe2a0'], [1, '#8a5a22']]) gold.addColorStop(t, color)
  x.strokeStyle = x.fillStyle = gold
  x.lineCap = 'round'
  for (const s of [-1, 1]) {
    const at = (a, b) => [512 + s * a, b]
    const line = (w, from, ...curve) => {
      x.lineWidth = w
      x.beginPath()
      x.moveTo(...from)
      x.bezierCurveTo(...curve.flat())
      x.stroke()
    }
    line(13, at(400, 1024), at(420, 640), at(300, 220), at(0, 90))
    line(4, at(368, 1024), at(386, 660), at(270, 262), at(0, 138))
    line(5, at(70, 1010), at(90, 760), at(66, 520), at(0, 380))
    // Curling stems with leaves on both sides.
    for (const [from, a, b, end, turn] of [
      [at(100, 930), at(250, 900), at(330, 760), at(262, 640), 1],
      [at(96, 740), at(210, 690), at(262, 560), at(196, 460), 1],
      [at(74, 560), at(150, 520), at(180, 400), at(122, 320), 1],
    ]) {
      line(5, from, a, b, end)
      x.beginPath()
      x.arc(end[0] - s * 20 * turn, end[1] + 6, 20, 0, 5)
      x.stroke()
      for (let k = 1; k < 8; k++) {
        const t = k / 8,
          u = 1 - t,
          p = [0, 1].map(i => u ** 3 * from[i] + 3 * u * u * t * a[i] + 3 * u * t * t * b[i] + t ** 3 * end[i]),
          d = [0, 1].map(i => 3 * u * u * (a[i] - from[i]) + 6 * u * t * (b[i] - a[i]) + 3 * t * t * (end[i] - b[i]))
        for (const lean of [-1, 1]) {
          x.save()
          x.translate(...p)
          x.rotate(Math.atan2(d[1], d[0]) + lean * 0.8)
          x.beginPath()
          x.ellipse(19, 0, 19, 6.5, 0, 0, 7)
          x.fill()
          x.restore()
        }
      }
    }
    for (let k = 0; k < 13; k++) {
      const t = k / 12,
        u = 1 - t
      x.beginPath()
      x.arc(...at(u ** 3 * 446 + 3 * u * u * t * 470 + 3 * u * t * t * 340, u ** 3 * 1024 + 3 * u * u * t * 610 + 3 * u * t * t * 170 + t ** 3 * 44), 7, 0, 7)
      x.fill()
    }
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

// The bonnet: half an egg with a soft ridge, and its paint laid on from above.
function bonnet() {
  const geo = new THREE.SphereGeometry(1, 56, 36),
    { position: p, uv } = geo.attributes
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    uv.setXY(i, 0.5 + x * 0.47, 0.5 - z * 0.47)
    const ridge = Math.exp(-((x / 0.11) ** 2)) * 0.1 + Math.exp(-(((Math.abs(x) - 0.62) / 0.12) ** 2)) * 0.07
    y += y > 0 ? ridge * Math.min(1, y * 3) : 0
    // It narrows towards the front.
    x *= 1 - Math.max(0, -z) ** 2 * 0.3
    p.setXYZ(i, x * 0.79, y * 0.4, z * 0.94)
  }
  geo.computeVertexNormals()
  return geo
}

const gilt = () => new THREE.MeshStandardMaterial({ color: '#d8a956', roughness: 0.24, metalness: 1 })

// A golden microphone where a ship would have its figurehead.
export function mascot() {
  const ball = new THREE.SphereGeometry(0.082, 40, 26),
    p = ball.attributes.position,
    v = V(0, 0, 0)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const a = Math.atan2(v.z, v.x) * 14,
      b = v.y * 170
    v.multiplyScalar(1 + 0.045 * Math.sin(a + b) * Math.sin(a - b))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  ball.computeVertexNormals()
  return mergeGeometries([
    ball.translate(0, 0.36, 0),
    new THREE.TorusGeometry(0.083, 0.011, 10, 36).rotateX(Math.PI / 2).translate(0, 0.345, 0),
    new THREE.CylinderGeometry(0.06, 0.036, 0.14, 24).translate(0, 0.235, 0),
    new THREE.CylinderGeometry(0.036, 0.05, 0.13, 24).translate(0, 0.1, 0),
    new THREE.TorusGeometry(0.052, 0.012, 8, 28).rotateX(Math.PI / 2).translate(0, 0.04, 0),
    // Two open wings. The long feathers are on top.
    ...[-1, 1].flatMap(s =>
      [0, 1, 2, 3, 4].map(k => {
        const long = 0.15 - k * 0.021
        return new THREE.SphereGeometry(1, 16, 10).scale(long, 0.021, 0.013).translate(long * 0.9, 0, 0).rotateZ(0.62 - k * 0.24).rotateY(0.42).scale(s, 1, 1).translate(s * 0.035, 0.235 - k * 0.026, 0.012)
      }),
    ),
  ])
}

function lampOn(x, y, z, r) {
  return {
    shell: mergeGeometries([
      new THREE.CylinderGeometry(r * 1.12, r * 0.55, r * 2, 26, 1, true).rotateX(-Math.PI / 2).translate(x, y, z),
      new THREE.TorusGeometry(r * 1.1, r * 0.13, 10, 30).translate(x, y, z - r),
      new THREE.SphereGeometry(r * 0.56, 16, 12).translate(x, y, z + r * 0.95),
      new THREE.CylinderGeometry(r * 0.2, r * 0.3, r * 1.6, 10).translate(x, y - r * 1.2, z),
    ]),
    glass: new THREE.CircleGeometry(r * 1.05, 26).rotateY(Math.PI).translate(x, y, z - r * 0.9),
  }
}

// A brass dial in the middle of the bar. The needle shows how scared you are, and it falls when you break a doubt.
function fearDial(gold) {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }),
    x = c.getContext('2d', { willReadFrequently: true })
  x.fillStyle = '#f0e4c9'
  x.fillRect(0, 0, 512, 512)
  x.translate(256, 256)
  x.strokeStyle = x.fillStyle = '#4a0d1a'
  for (let k = 0; k <= 30; k++) {
    const a = lerp(-SWING, SWING, k / 30) - Math.PI / 2,
      long = k % 5 ? 17 : 38
    x.lineWidth = k % 5 ? 4 : 9
    x.beginPath()
    x.moveTo(Math.cos(a) * 212, Math.sin(a) * 212)
    x.lineTo(Math.cos(a) * (212 - long), Math.sin(a) * (212 - long))
    x.stroke()
  }
  // The last stretch is where your knees shake.
  x.strokeStyle = '#a3122a'
  x.lineWidth = 15
  x.beginPath()
  x.arc(0, 0, 229, SWING * 0.45 - Math.PI / 2, SWING - Math.PI / 2)
  x.stroke()
  x.textAlign = 'center'
  x.font = '700 62px "Bodoni Moda Variable"'
  x.fillText('Stage', 0, 122)
  x.fillText('fear', 0, 180)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const dial = new THREE.Group(),
    needle = new THREE.Mesh(
      mergeGeometries([new THREE.ConeGeometry(0.0085, 0.092, 8).translate(0, 0.036, 0), new THREE.ConeGeometry(0.0085, 0.03, 8).rotateZ(Math.PI).translate(0, -0.022, 0)]).scale(1, 1, 0.4),
      new THREE.MeshStandardMaterial({ color: '#a3122a', roughness: 0.4 }),
    )
  needle.position.z = 0.012
  dial.add(
    new THREE.Mesh(new THREE.CircleGeometry(0.106, 48).translate(0, 0, 0.004), new THREE.MeshStandardMaterial({ map, roughness: 0.75, envMapIntensity: 0.5 })),
    needle,
    new THREE.Mesh(
      mergeGeometries([
        new THREE.TorusGeometry(0.111, 0.013, 14, 56).translate(0, 0, 0.004),
        new THREE.CylinderGeometry(0.112, 0.07, 0.07, 40).rotateX(Math.PI / 2).translate(0, 0, -0.036),
        new THREE.SphereGeometry(0.013, 16, 10).translate(0, 0, 0.012),
      ]),
      gold,
    ),
  )
  return { dial, needle }
}

// The front of the cart as you see it from your seat: bonnet, mascot, two headlamps, padded edge, bar and your hands.
export function cockpit() {
  const group = new THREE.Group(),
    gold = gilt(),
    paint = new THREE.MeshStandardMaterial({ map: lacquer(), roughness: 0.2, metalness: 0.35 }),
    velvet = new THREE.MeshStandardMaterial({ color: '#5b0c1c', roughness: 0.82 }),
    leather = new THREE.MeshStandardMaterial({ color: '#2a0d0c', roughness: 0.6 }),
    put = (geo, material) => {
      const mesh = new THREE.Mesh(geo, material)
      group.add(mesh)
      return mesh
    }
  put(bonnet().translate(0, -1.12, -1.78), paint)
  put(mascot().translate(0, -0.79, -2.42), gold)
  const lamps = [-1, 1].map(s => lampOn(s * 0.5, -0.86, -2.02, 0.088))
  put(mergeGeometries(lamps.map(l => l.shell)), gold)
  put(mergeGeometries(lamps.map(l => l.glass)), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2a8').multiplyScalar(1.6) }))
  group.add(bulbs([V(-0.5, -0.86, -2.16), V(0.5, -0.86, -2.16)], 0.62, '#e09a4c'))
  // A roll of buttoned velvet along the edge in front of your knees.
  const roll = []
  for (let k = 0; k < 9; k++) roll.push(new THREE.SphereGeometry(1, 20, 14).scale(0.113, 0.085, 0.09).translate((k - 4) * 0.178, -0.995 + Math.cos((k - 4) * 0.28) * 0.035, -1.06 - Math.cos((k - 4) * 0.3) * 0.05))
  put(mergeGeometries(roll), velvet)
  put(mergeGeometries(Array.from({ length: 8 }, (_, k) => new THREE.SphereGeometry(0.017, 12, 8).translate((k - 3.5) * 0.178, -0.925, -1.1))), gold)
  // The bar you hold: a bent tube with leather grips, gold rings and a plate in the middle.
  const bend = new THREE.CatmullRomCurve3([V(-0.86, -1.1, -0.95), V(-0.8, -0.77, -1.1), V(-0.6, -0.665, -1.2), V(0, -0.645, -1.26), V(0.6, -0.665, -1.2), V(0.8, -0.77, -1.1), V(0.86, -1.1, -0.95)])
  put(new THREE.TubeGeometry(bend, 90, 0.034, 16), gold)
  const grips = [],
    rings = []
  for (const s of [-1, 1]) {
    const from = 0.5 + s * 0.09,
      to = 0.5 + s * 0.27,
      part = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => bend.getPointAt(from + ((to - from) * k) / 8))),
      wrap = new THREE.TubeGeometry(part, 70, 0.042, 16),
      p = wrap.attributes.position,
      n = wrap.attributes.normal
    // Leather wound round and round.
    for (let i = 0; i < p.count; i++) {
      const w = Math.sin((p.getX(i) + (i % 17) * 0.0016) * 260) * 0.0022
      p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w)
    }
    grips.push(wrap)
    for (const t of [0, 1]) {
      const at = part.getPointAt(t)
      rings.push(new THREE.TorusGeometry(0.043, 0.0095, 10, 24).rotateY(Math.PI / 2).translate(at.x, at.y, at.z))
    }
  }
  put(mergeGeometries(grips), leather)
  put(mergeGeometries(rings), gold)
  const { dial, needle } = fearDial(gold)
  dial.position.set(0, -0.565, -1.2)
  dial.rotation.x = -0.46
  group.add(dial)

  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, envMapIntensity: 0.35, side: THREE.DoubleSide })
  const hands = [1, -1].map(side => {
    const { arm, fingers } = riderArm(side),
      mesh = new THREE.Mesh(arm, skin),
      grip = new THREE.Mesh(fingers, skin)
    grip.position.y = KNUCKLES
    mesh.add(grip)
    mesh.position.set(side * 0.5, -0.56, -0.22)
    group.add(mesh)
    return { mesh, grip }
  })
  return { group, hands, needle }
}

// The whole train with its riders, only ever seen in the ride photo.
export function train(uTime) {
  const group = new THREE.Group(),
    gold = gilt(),
    paint = new THREE.MeshStandardMaterial({ map: lacquer(), roughness: 0.2, metalness: 0.35 }),
    red = new THREE.MeshStandardMaterial({ color: '#6d1226', roughness: 0.24, metalness: 0.35 }),
    velvet = new THREE.MeshStandardMaterial({ color: '#4a0a18', roughness: 0.85 }),
    dark = new THREE.MeshStandardMaterial({ color: '#1c1010', roughness: 0.5, metalness: 0.6 })
  // The side of the tub: low at the door, high behind the shoulders.
  const side = new THREE.Shape()
  side.moveTo(-1.05, 0)
  side.lineTo(1.02, 0)
  side.quadraticCurveTo(1.2, 0.5, 1.08, 1.15)
  side.quadraticCurveTo(0.86, 1.22, 0.78, 0.98)
  side.quadraticCurveTo(0.5, 0.52, -0.1, 0.58)
  side.quadraticCurveTo(-0.7, 0.66, -1.12, 0.5)
  side.closePath()
  const panel = s => new THREE.ExtrudeGeometry(side, { depth: 0.07, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 14 }).rotateY(-Math.PI / 2).translate(s * 0.86 + 0.035, 0, 0)
  const rim = new THREE.CatmullRomCurve3(side.getPoints(14).slice(1, -1).filter(p => p.y > 0.45).map(p => V(0, p.y + 0.02, p.x)))
  for (let c = 0; c < 3; c++) {
    const cart = new THREE.Group(),
      put = (geo, material) => cart.add(new THREE.Mesh(geo, material))
    put(mergeGeometries([panel(-1), panel(1)]), red)
    put(bonnet().scale(1.06, 0.95, 0.72).translate(0, 0.4, -0.98), paint)
    put(mergeGeometries([new THREE.BoxGeometry(1.7, 0.12, 2).translate(0, 0.04, 0), new THREE.BoxGeometry(1.6, 0.5, 0.6).translate(0, 0.3, 0.45)]), velvet)
    const back = []
    for (let k = 0; k < 6; k++) for (let r = 0; r < 3; r++) back.push(new THREE.SphereGeometry(1, 14, 10).scale(0.15, 0.15, 0.07).translate((k - 2.5) * 0.27, 0.62 + r * 0.24, 0.82))
    put(mergeGeometries(back), velvet)
    put(
      mergeGeometries([
        ...[-1, 1].map(s => new THREE.TubeGeometry(rim, 60, 0.032, 10).translate(s * 0.88, 0, 0)),
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.8, 0.55, -0.5), V(-0.72, 0.9, -0.62), V(0, 0.95, -0.66), V(0.72, 0.9, -0.62), V(0.8, 0.55, -0.5)]), 50, 0.036, 12),
      ]),
      gold,
    )
    if (!c) put(mascot().scale(1.15, 1.15, 1.15).translate(0, 0.68, -1.42), gold)
    const wheels = []
    for (const s of [-1, 1]) for (const z of [-0.7, 0.7]) wheels.push(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 22).rotateZ(Math.PI / 2).translate(s * 0.7, -0.02, z))
    put(mergeGeometries(wheels), dark)
    cart.add(
      guests(
        [-0.41, 0.41].map(x => ({ at: V(x, 0.02, 0.16), towards: V(x, 0, -9), size: 0.94 })),
        uTime,
        { handsUp: true },
      ),
    )
    group.add(cart)
  }
  group.visible = false
  return group
}
