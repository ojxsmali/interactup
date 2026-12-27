import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { gathering } from '../crowd.js'
import { V } from './glow.js'

const { lerp, smoothstep } = THREE.MathUtils

// A tube through a list of points, each with its own thickness. `skin` colours every ring.
function tube(rings, around, color) {
  const at = [],
    paint = [],
    index = [],
    c = new THREE.Color()
  rings.forEach(([x, y, z, rx, rz = rx, fold = 0], j) => {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2,
        crease = 1 + fold * (Math.sin(a * 2 + y * 55) * 0.6 + Math.sin(a * 3 - y * 90 + 1) * 0.4)
      at.push(x + Math.cos(a) * rx * crease, y, z + Math.sin(a) * rz * crease)
      c.set(color(y, a, j / (rings.length - 1)))
      c.multiplyScalar(fold ? 0.72 + 0.28 * smoothstep(crease, 1 - fold, 1 + fold) : 1)
      paint.push(c.r, c.g, c.b)
      if (i && j) {
        const k = j * (around + 1) + i
        index.push(k - around - 2, k, k - 1, k - around - 2, k - around - 1, k)
      }
    }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

const SKIN = '#a4683f',
  KNUCKLE = '#8a5232',
  PALM = '#c48a60',
  NAIL = '#e0b59a',
  CLOTH = '#d8c6a2',
  GOLD = '#b98436',
  WINE = '#6a1022'

// Your own arm, hanging down from the shoulder. The back of the hand faces you and the thumb is on the inside.
// side is 1 for the right arm. Fingers are separate, because they let go of the bar.
export function riderArm(side) {
  const rings = []
  for (let k = 0; k <= 46; k++) {
    const t = k / 46,
      y = -t * 0.64,
      // Cloth bunches up behind the elbow and above the cuff.
      bunch = 0.05 * Math.exp(-(((t - 0.42) / 0.16) ** 2)) + 0.075 * Math.exp(-(((t - 0.86) / 0.1) ** 2)) + 0.012
    rings.push([0, y, 0, lerp(0.088, 0.054, t ** 0.8), lerp(0.09, 0.05, t ** 0.8), t > 0.955 ? 0 : bunch])
  }
  rings.push([0, -0.642, 0, 0.049, 0.045], [0, -0.63, 0, 0.038, 0.034])
  const cuff = (y, a) => {
    const d = -y
    if (d < 0.572) return CLOTH
    if (d < 0.58 || (d > 0.626 && d < 0.636)) return GOLD
    // A row of small stitched leaves round the cuff.
    return Math.sin(a * 11) * Math.cos((d - 0.603) * 130) > 0.25 ? GOLD : WINE
  }
  const flesh = (y, a) => (Math.sin(a) > 0.35 ? PALM : SKIN)
  const parts = [
    tube(rings, 30, cuff),
    tube([[0, -0.6, 0, 0.034, 0.031], [0, -0.68, 0, 0.031, 0.026], [0, -0.735, 0, 0.0285, 0.0215], [0, -0.76, 0, 0.031, 0.02]], 18, flesh),
    tube([[0, -0.75, 0, 0.0295, 0.0205], [0, -0.785, 0.001, 0.04, 0.021], [0, -0.82, 0.002, 0.0455, 0.0205], [0, -0.848, 0.001, 0.0465, 0.0175], [0, -0.862, 0, 0.043, 0.0125], [0, -0.866, 0, 0.034, 0.004]], 20, flesh),
  ]
  // A gold kada on one wrist, a red thread on the other.
  const ring = (y, r, thick, color) => {
    const geo = new THREE.TorusGeometry(r, thick, 8, 30).rotateX(Math.PI / 2).scale(1, 1, 0.82).translate(0, y, 0)
    return paint(geo, color)
  }
  if (side > 0) parts.push(ring(-0.7, 0.039, 0.0055, '#e0a94e'))
  else for (const [k, y] of [-0.697, -0.702, -0.707].entries()) parts.push(ring(y, 0.0325, 0.0028, k === 1 ? '#c98a2e' : '#a3122a'))
  const thumb = finger([-side * 0.034, -0.783, 0.006], [-side * 0.62, -0.75, 0.16], [0.042, 0.032, 0.026], 0.0125)
  // The mound the thumb grows out of.
  parts.push(thumb, paint(new THREE.SphereGeometry(1, 14, 10).scale(0.021, 0.036, 0.0175).rotateZ(-side * 0.42).translate(-side * 0.028, -0.79, 0.004), SKIN))
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((k, i) => {
    const long = [0.86, 0.98, 0.93, 0.74][side > 0 ? i : 3 - i]
    return finger([k * 0.0218, -0.857 + Math.abs(k) * 0.003, 0], [k * 0.05, -1, 0.05], [0.044 * long, 0.031 * long, 0.025 * long], 0.0104)
  })
  return { arm: mergeGeometries(parts), fingers: mergeGeometries(fingers).translate(0, 0.857, 0) }
}
export const KNUCKLES = -0.857 // where the fingers join the hand

function paint(geo, color) {
  const c = new THREE.Color(color),
    n = geo.attributes.position.count
  geo.deleteAttribute('uv')
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3))
  return geo
}
// Three bones that bend a little towards the palm, with a nail on the last one.
function finger(from, way, bones, r) {
  const parts = [],
    at = V(...from),
    dir = V(...way).normalize(),
    up = V(0, 1, 0),
    across = dir.clone().cross(V(0, 0, 1)).normalize(),
    q = new THREE.Quaternion()
  bones.forEach((long, k) => {
    const thick = r * (1 - k * 0.12)
    q.setFromUnitVectors(up, dir)
    const bone = new THREE.CapsuleGeometry(thick, long, 5, 10).scale(1, 1, 0.92).applyQuaternion(q).translate(...at.clone().addScaledVector(dir, long / 2))
    parts.push(paint(bone, SKIN))
    parts.push(paint(new THREE.SphereGeometry(thick * 1.07, 9, 7).scale(1, 0.8, 0.96).translate(at.x, at.y, at.z - 0.0008), KNUCKLE))
    if (k === 2) {
      const nail = new THREE.SphereGeometry(1, 10, 6).scale(thick * 0.72, thick * 1.05, 0.0024).applyQuaternion(q)
      parts.push(paint(nail.translate(...at.clone().addScaledVector(dir, long * 0.86).add(V(0, 0, -thick * 0.86))), NAIL))
    }
    at.addScaledVector(dir, long)
    dir.applyAxisAngle(across, -0.1)
  })
  return mergeGeometries(parts)
}

// People standing at the given spots, each facing `towards`.
export function guests(spots, uTime, options) {
  const o = new THREE.Object3D()
  return gathering(
    spots.map(({ at, towards, size = 1 }) => {
      o.position.copy(at)
      o.lookAt(towards.x, at.y, towards.z)
      o.scale.setScalar(size * lerp(0.94, 1.16, Math.random()))
      o.updateMatrix()
      return o.matrix.clone()
    }),
    uTime,
    options,
  )
}
