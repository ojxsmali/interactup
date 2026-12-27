import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// What each vertex belongs to. The shaders below and the speaker on stage both read this.
export const PART = {
  body: 0,
  head: 1,
  armLeft: 2,
  armRight: 3,
  hair: 4,
  eye: 5,
  smile: 6,
  longHair: 7,
  bun: 8,
  beard: 9,
  iris: 10,
  turban: 11,
  glasses: 12,
  seat: 13,
  legs: 14,
  curls: 15,
  ponytail: 16,
  scarf: 17,
  phone: 18,
  moustache: 19,
  earring: 20,
}
export const SHOULDER = { x: 0.2, y: 1.005 }
const { smoothstep } = THREE.MathUtils
const gauss = (x, y, cx, cy, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r))

// The outline of a body, from the hem up to the neck: height, half width, half depth, how far forward, how square.
const OUTLINE = [
  [0, 0.168, 0.118, 0, 2.2],
  [0.3, 0.168, 0.118, 0, 2.2],
  [0.62, 0.168, 0.118, -0.006, 2.3],
  [0.76, 0.16, 0.11, 0, 2.3],
  [0.85, 0.152, 0.104, 0.004, 2.4],
  [0.94, 0.176, 0.12, 0.012, 2.6],
  [1.0, 0.196, 0.114, 0.006, 2.7],
  [1.045, 0.186, 0.098, -0.002, 2.4],
  [1.085, 0.134, 0.078, -0.01, 2.1],
  [1.12, 0.074, 0.062, -0.009, 2],
  [1.165, 0.049, 0.05, -0.002, 2],
  [1.25, 0.048, 0.05, 0.004, 2],
]
function loft(outline, around, steps) {
  const at = [],
    index = [],
    curve = (t, k) => {
      const i = Math.min(outline.length - 2, Math.floor(t)),
        [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(n => outline[Math.max(0, Math.min(outline.length - 1, n))][k]),
        f = t - i
      return THREE.MathUtils.clamp(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3), Math.min(b, c) - 0.004, Math.max(b, c) + 0.004)
    }
  for (let j = 0; j <= steps; j++) {
    const t = (j / steps) * (outline.length - 1),
      [y, w, d, z, n] = [0, 1, 2, 3, 4].map(k => curve(t, k))
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2,
        [c, s] = [Math.cos(a), Math.sin(a)]
      at.push(w * Math.sign(c) * Math.abs(c) ** (2 / n), y, z + d * Math.sign(s) * Math.abs(s) ** (2 / n))
      if (i && j) {
        const k = j * (around + 1) + i
        index.push(k - around - 2, k - 1, k, k - around - 2, k, k - around - 1)
      }
    }
  }
  return solid(at, index)
}
function solid(at, index) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(at.length), 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

const HEAD = { x: 0.112, y: 0.158, z: 0.132, at: 1.358 }
// Turns a point on a ball into a point on a face: brow, eye sockets, cheekbones, nose, lips and chin.
function face(x, y, z) {
  const jaw = smoothstep(-y, 0.05, 1),
    side = Math.abs(x)
  let w = x * (1 - jaw * 0.3) * (1 + 0.05 * smoothstep(y, 0.1, 0.6)),
    d = z * (1 - jaw * 0.08)
  if (z > 0) {
    const nose = smoothstep(0.2 - y, 0, 0.42) * (1 - smoothstep(-y, 0.27, 0.36))
    d -= (1 - side) * 0.03
    d += gauss(side, y, 0.33, 0.27, 0.17) * 0.05 - gauss(side, y, 0.36, 0.08, 0.17) * 0.14 + gauss(side, y, 0.5, -0.12, 0.2) * 0.05
    d += Math.exp(-((x / (0.07 + nose * 0.05)) ** 2)) * nose * 0.25 + gauss(side, y, 0.1, -0.25, 0.06) * 0.08 + gauss(x, y, 0, -0.21, 0.1) * 0.06
    d += (Math.exp(-((x / 0.24) ** 2) - ((y + 0.43) / 0.05) ** 2) + Math.exp(-((x / 0.2) ** 2) - ((y + 0.55) / 0.055) ** 2)) * 0.05
    d += gauss(x, y, 0, -0.86, 0.22) * 0.13 - gauss(x, y, 0, -0.68, 0.12) * 0.04
  }
  return [w * HEAD.x, y * HEAD.y + HEAD.at, d * HEAD.z]
}
const onFace = (x, y, out = 0) => {
  const p = face(x, y, Math.sqrt(1 - x * x - y * y))
  return [p[0], p[1], p[2] + out]
}
function skull(near) {
  const around = near ? 34 : 8,
    down = near ? 30 : 7,
    at = [],
    index = []
  for (let j = 0; j <= down; j++)
    for (let i = 0; i <= around; i++) {
      // Points sit closer together at the front, where the face is.
      const u = (i / around) * 2 - 1,
        a = Math.PI * Math.sign(u) * Math.abs(u) ** (near ? 1.75 : 1),
        b = (j / down) * Math.PI
      at.push(...face(Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)))
      if (i && j) {
        const k = j * (around + 1) + i
        index.push(k - around - 2, k - 1, k, k - around - 2, k, k - around - 1)
      }
    }
  return solid(at, index)
}

// Part of a head-shaped shell. ragged breaks up the edge, so it reads as hair and not as a hat.
function cap(near, grow, tilt, reach, ragged = 0) {
  const around = near ? 34 : 7,
    down = near ? 11 : 4,
    geo = new THREE.SphereGeometry(1, around, down, 0, Math.PI * 2, 0, Math.PI * reach),
    p = geo.attributes.position
  if (near && ragged)
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / (around + 1)) / down,
        k = (i % (around + 1)) % around,
        lock = Math.sin(k * 2.4) * 0.6 + Math.sin(k * 1.1 + 2) * 0.4,
        swell = 1 + lock * 0.05 * t * ragged + (1 - t) * 0.06 - t ** 6 * (0.02 + 0.07 * ragged)
      p.setXYZ(i, p.getX(i) * swell, p.getY(i) + (lock * 0.17 - Math.max(0, p.getX(i)) * 0.12) * t ** 4 * ragged, p.getZ(i) * swell)
    }
  geo.scale(HEAD.x * grow, HEAD.y * grow, HEAD.z * grow).rotateX(tilt)
  geo.computeVertexNormals()
  return geo
}

// An open smile that curves up at the corners and follows the face round.
function grin(near) {
  const geo = new THREE.PlaneGeometry(2, 1, near ? 12 : 4, near ? 4 : 1),
    p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      open = (1 - x * x) * 0.021,
      [fx, , fz] = onFace(x * 0.3, -0.49, 0.0022)
    p.setXYZ(i, fx, onFace(0, -0.49)[1] + x * x * 0.011 - 0.003 + (p.getY(i) - 0.5) * open, fz)
  }
  geo.computeVertexNormals()
  return geo
}

// A full beard. It follows the jaw from ear to ear and dips below the mouth, so the smile still shows.
function beard() {
  const around = 44,
    down = 8,
    at = [],
    index = []
  for (let j = 0; j <= down; j++)
    for (let i = 0; i <= around; i++) {
      const u = (i / around) * 2 - 1,
        turn = Math.abs(u) ** 1.35 * 1.65,
        top = -0.7 + 0.36 * smoothstep(turn, 0.34, 0.5) + 0.4 * smoothstep(turn, 0.8, 1.6),
        t = j / down,
        y = top + (-0.985 - top) * t,
        r = Math.sqrt(1 - y * y),
        thick = 1.012 + 0.1 * smoothstep(t, 0, 0.45) * (1 - 0.6 * smoothstep(turn, 0.9, 1.65)),
        [fx, fy, fz] = face(Math.sign(u) * Math.sin(turn) * r, y, Math.cos(turn) * r)
      at.push(fx * thick, HEAD.at + (fy - HEAD.at) * thick, fz * thick)
      if (i && j) {
        const k = j * (around + 1) + i
        index.push(k - around - 2, k - 1, k, k - around - 2, k, k - around - 1)
      }
    }
  return solid(at, index)
}

// A tube with a different thickness at every point.
function limb(points, around) {
  const at = [],
    index = []
  points.forEach(([x, y, z, rx, rz = rx], j) => {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2
      at.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz)
      if (i && j) {
        const k = j * (around + 1) + i
        index.push(k - around - 2, k, k - 1, k - around - 2, k - around - 1, k)
      }
    }
  })
  return solid(at, index)
}

function arm(near) {
  if (!near) return mergeGeometries([limb([[0, 0.03, 0, 0.05], [0, -0.22, 0, 0.044], [0, -0.45, 0, 0.032]], 4), limb([[0, -0.45, 0, 0.024], [0, -0.53, 0, 0.036, 0.016], [0, -0.61, 0, 0.012]], 4)])
  const sleeve = limb(
    [[0, 0.042, 0, 0.01], [0, 0.036, 0, 0.032], [0, 0.012, 0, 0.053], [0, -0.05, 0, 0.056], [0, -0.13, 0, 0.049], [0, -0.21, 0, 0.044], [0, -0.25, 0, 0.045], [0, -0.32, 0, 0.041], [0, -0.4, 0, 0.034], [0, -0.445, 0, 0.034], [0, -0.45, 0, 0.026], [0, -0.475, 0, 0.0235, 0.02]],
    10,
  )
  const palm = limb([[0, -0.47, 0, 0.022, 0.018], [0, -0.495, 0, 0.032, 0.016], [0, -0.525, 0, 0.037, 0.0145], [0, -0.55, 0, 0.036, 0.012], [0, -0.558, 0, 0.03, 0.006]], 9)
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((k, i) => {
    const long = [0.055, 0.066, 0.062, 0.046][i],
      x = k * 0.0185,
      out = k * 0.0045
    return limb([[x, -0.545, 0, 0.0088], [x + out, -0.55 - long * 0.5, 0.003, 0.0082], [x + out * 1.8, -0.55 - long * 0.92, 0.009, 0.0068], [x + out * 1.9, -0.555 - long, 0.0105, 0.002]], 5)
  })
  const thumb = limb([[-0.026, -0.497, 0.004, 0.0125], [-0.043, -0.52, 0.007, 0.0105], [-0.055, -0.547, 0.01, 0.0085], [-0.058, -0.556, 0.01, 0.002]], 5)
  return mergeGeometries([sleeve, palm, ...fingers, thumb])
}

// One person in pieces. The arms hang from the origin until something places them.
export function bodyPieces(near) {
  const pieces = [],
    add = (part, geo, x = 0, y = 0, z = 0) => pieces.push({ part, geo: geo.translate(x, y, z) }),
    head = (part, geo, [x, y, z]) => add(part, geo, x, y, z)
  add(PART.body, loft(OUTLINE, near ? 24 : 8, near ? 26 : 11))
  add(PART.head, skull(near))
  // The simple version has fewer corners, so it sits further out, or the scalp pokes through.
  add(PART.hair, cap(near, near ? 1.13 : 1.23, -0.62, 0.56, 1), 0, HEAD.at + 0.012, -0.006)
  add(PART.longHair, cap(near, near ? 1.17 : 1.27, -0.9, 0.58, 0.18), 0, HEAD.at + 0.008, -0.012)
  const fall = new THREE.SphereGeometry(1, near ? 20 : 6, near ? 14 : 5).scale(0.138, 0.235, 0.075)
  if (near) {
    const p = fall.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 + 0.16 * Math.sin(p.getX(i) * 210) * smoothstep(-p.getY(i), -0.05, 0.2)))
    fall.computeVertexNormals()
  }
  add(PART.longHair, fall, 0, 1.2, -0.07)
  add(PART.bun, new THREE.SphereGeometry(0.06, near ? 12 : 5, near ? 9 : 3).scale(1.1, 0.9, 1), 0, 1.475, -0.115)
  add(PART.turban, cap(near, 1.33, -0.42, 0.52), 0, HEAD.at + 0.03, -0.002)
  // Curls: a cloud of small balls. A ponytail that swings behind. A scarf that frames the face and falls on the shoulders.
  for (let k = 0; k < (near ? 30 : 9); k++) {
    const h = 1 - (k + 0.5) / (near ? 21 : 6.5),
      a = k * 2.39996,
      r = Math.sqrt(Math.max(0, 1 - h * h)),
      [x, y, z] = [Math.cos(a) * r, h, Math.sin(a) * r]
    if (z > 0.35 && y < 0.55) continue
    add(PART.curls, new THREE.SphereGeometry(near ? 0.05 : 0.075, near ? 6 : 4, near ? 4 : 3), x * 0.118, HEAD.at + 0.03 + y * 0.15, z * 0.125 - 0.018)
  }
  add(PART.ponytail, limb([[0, 1.5, -0.105, 0.012], [0, 1.52, -0.15, 0.034], [0, 1.46, -0.195, 0.042], [0, 1.36, -0.2, 0.038], [0, 1.24, -0.175, 0.026], [0, 1.16, -0.165, 0.004]], near ? 8 : 4))
  const [wrap, drop, loose] = near ? [34, 14, 1.17] : [9, 5, 1.25],
    scarf = new THREE.SphereGeometry(1, wrap, drop, 0, Math.PI * 2, 0, Math.PI * 0.71),
    cloth = scarf.attributes.position
  // The edge tucks in against the skin, or you see behind it when a head turns.
  for (let i = 0; i < cloth.count; i++) {
    const tuck = 1 - 0.13 * (Math.floor(i / (wrap + 1)) / drop) ** 8
    cloth.setXYZ(i, cloth.getX(i) * tuck, cloth.getY(i) * tuck, cloth.getZ(i) * tuck)
  }
  scarf.rotateX(-1.27).scale(HEAD.x * loose, HEAD.y * (loose - 0.05), HEAD.z * loose).computeVertexNormals()
  add(PART.scarf, scarf, 0, HEAD.at + 0.004, -0.004)
  add(PART.scarf, limb([[0, 1.36, -0.055, 0.128, 0.09], [0, 1.24, -0.03, 0.108, 0.1], [0, 1.12, -0.005, 0.135, 0.11], [0, 1.03, 0.004, 0.205, 0.135], [0, 0.95, 0.002, 0.214, 0.144]], near ? 20 : 7))
  for (const side of [-1, 1]) {
    const eye = onFace(side * 0.36, 0.075)
    head(PART.eye, new THREE.SphereGeometry(near ? 0.0185 : 0.021, near ? 10 : 4, near ? 8 : 2).scale(1.12, 0.74, 0.62), [eye[0], eye[1], eye[2] - (near ? 0.0015 : -0.004)])
    add(PART.legs, limb([[side * 0.072, 0.72, 0, 0.076, 0.086], [side * 0.078, 0.55, 0.004, 0.07, 0.076], [side * 0.084, 0.36, 0.008, 0.055, 0.058], [side * 0.086, 0.2, 0, 0.052, 0.056], [side * 0.088, 0.06, -0.006, 0.043, 0.046]], near ? 9 : 4))
    add(PART.legs, new THREE.SphereGeometry(1, near ? 10 : 5, near ? 6 : 3).scale(0.046, 0.042, 0.105), side * 0.092, 0.03, 0.04)
    head(PART.iris, new THREE.SphereGeometry(near ? 0.0098 : 0.0115, near ? 10 : 5, near ? 8 : 3).scale(1, 1.12, 0.6), [eye[0] - side * 0.001, eye[1], eye[2] + (near ? 0.0078 : 0.0135)])
    if (!near) continue
    // A lid over the top of the eye, or it stares.
    head(PART.head, new THREE.SphereGeometry(0.0205, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.32).scale(1.14, 0.82, 0.7).rotateX(0.38), [eye[0], eye[1] + 0.0008, eye[2] - 0.0012])
    add(PART.head, new THREE.SphereGeometry(0.027, 9, 8).scale(0.4, 1, 0.66).rotateY(side * 0.35), side * 0.111, 1.352, -0.008)
    const brow = onFace(side * 0.36, 0.28, 0.0012)
    head(PART.hair, new THREE.TorusGeometry(0.042, 0.0052, 5, 8, 0.95).rotateZ(Math.PI / 2 - 0.475 - side * 0.12).translate(0, -0.04, 0).scale(1, 0.85, 0.7).rotateY(side * 0.3), brow)
    head(PART.glasses, new THREE.TorusGeometry(0.0275, 0.0024, 5, 20).scale(1.1, 0.92, 1), [side * 0.04, eye[1] - 0.001, 0.132])
    add(PART.glasses, new THREE.CylinderGeometry(0.0018, 0.0018, 0.125, 4).rotateX(Math.PI / 2).rotateY(-side * 0.32), side * 0.089, eye[1] + 0.006, 0.072)
    add(PART.earring, new THREE.SphereGeometry(0.0085, 8, 6), side * 0.113, 1.318, 0.002)
  }
  // Everyone has been smiling all along. You only see it once the light reaches them.
  add(PART.smile, grin(near))
  if (near) {
    add(PART.glasses, new THREE.CylinderGeometry(0.0022, 0.0022, 0.022, 5).rotateZ(Math.PI / 2), 0, 1.373, 0.139)
    add(PART.beard, beard())
    head(PART.moustache, new THREE.TorusGeometry(0.03, 0.0058, 5, 12, 1.7).rotateZ(Math.PI / 2 - 0.85).translate(0, -0.029, 0).scale(1, 0.7, 0.8), onFace(0, -0.355, 0.004))
  }
  add(PART.seat, new THREE.BoxGeometry(0.62, 0.8, 0.09, 1, 1, 1), 0, 0.4, -0.36)
  if (near) add(PART.seat, new THREE.CylinderGeometry(0.31, 0.31, 0.09, 18, 1, false, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.4, 1), 0, 0.8, -0.36)
  add(PART.phone, new THREE.BoxGeometry(0.052, 0.1, 0.008), 0, -0.575, 0.022)
  add(PART.armLeft, arm(near))
  add(PART.armRight, arm(near).scale(-1, 1, 1))
  flip(pieces.at(-1).geo)
  return pieces
}

// Mirroring turns triangles inside out, so their order is swapped back.
function flip(geo) {
  const { array } = geo.index
  for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]]
}

const sculpted = {}
export function figure(near, chair = true) {
  // Everyone shares one body on the graphics card. Only what makes them different is their own.
  const body = (sculpted[`${near} ${chair}`] ??= sculpt(near, chair)),
    mine = new THREE.BufferGeometry().setIndex(body.index)
  for (const [name, values] of Object.entries(body.attributes)) mine.setAttribute(name, values)
  return mine
}
function sculpt(near, chair) {
  return mergeGeometries(
    bodyPieces(near).filter(p => chair || p.part !== PART.seat).map(({ geo, part }) =>
      geo.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(part), 1)),
    ),
  )
}

// How each outfit is cut: 0 shirt, 1 blazer, 2 kurta, 3 sari or lehenga, 4 hoodie, 5 open jacket, 6 waistcoat over a kurta.
// `build` is how heavy they are and how wide their shoulders are, from -1 to 1, and 1 for a woman's figure.
export const TAILOR = `
  float hemOf(float o) { return o < .5 ? .6 : o < 1.5 ? .56 : o < 2.5 ? .33 : o < 3.5 ? .025 : o < 5.5 ? .59 : .36; }
  void tailor(inout vec3 p, float outfit, vec3 build) {
    float hem = hemOf(outfit), flare = outfit < .5 ? .12 : outfit < 1.5 ? .5 : outfit < 2.5 ? .85 : outfit < 3.5 ? .75 : outfit < 5.5 ? .05 : .7;
    p.y = max(p.y, hem);
    float below = max(0., .7 - p.y), belly = exp(-pow((p.y - .8) / .15, 2.)), chest = exp(-pow((p.y - .95) / .07, 2.)), neck = smoothstep(1.02, 1.1, p.y);
    p.xz *= 1. + below * flare;
    p.x *= 1. + (build.x * .17 * (1. - neck)) + build.y * .09 * smoothstep(.86, 1., p.y) * (1. - neck) - build.z * (.13 * exp(-pow((p.y - .845) / .06, 2.)) - .06 * exp(-pow((p.y - .66) / .1, 2.)));
    p.z *= 1. + build.x * .2 * (1. - neck);
    p.z += step(0., p.z) * (max(0., build.x) * belly * .055 + build.z * chest * .026 * smoothstep(.02, .07, abs(p.x)));
    // Loose cloth falls in folds.
    float a = atan(p.x, p.z);
    p.xz *= 1. + sin(a * 9. + p.y * 3.) * .055 * smoothstep(0., .34, below) + sin(a * 5. + p.y * 21.) * .008;
  }`

// Clothes are painted on. The numbers are the same outfits as above.
export const WEAR = `
  float dots(vec2 p) { return smoothstep(.2, .13, length(fract(p) - .5)); }
  vec3 wear(vec3 at, vec3 cloth, vec3 skin, float outfit, float rnd) {
    vec3 gold = vec3(.52, .32, .1), ivory = vec3(.5, .45, .37), wine = vec3(.2, .02, .045);
    bool pale = dot(cloth, vec3(1.)) > .9;
    vec3 trim = pale ? wine : ivory;
    float front = step(0., at.z), x = abs(at.x), y = at.y, a = atan(at.x, at.z), pick = fract(rnd * 37.);
    float fold = .86 + .14 * sin(at.x * 46. + sin(y * 9. + rnd * 20.) * 1.6) * (1. - smoothstep(.45, 1., y));
    fold *= .93 + .07 * sin(y * 74. + a * 3. + sin(a * 4.) * 2.) * smoothstep(.12, .0, abs(y - .8));
    vec3 c = cloth * fold;
    if (outfit < .5) {
      // Plain, checked, or with a small print.
      if (pick < .35) c *= .74 + .26 * step(.5, fract(a * 4.8)) * .5 + .26 * step(.5, fract(y * 15.)) * .5;
      else if (pick < .6) c = mix(c, trim, dots(vec2(a * 9., y * 28.)) * .75);
      c = mix(c, cloth * .5, front * step(x, .0045) * step(.3, y));
      c = mix(c, trim, front * step(x, .007) * step(.66, fract(y * 13.)) * step(fract(y * 13.), .78));
      c = mix(c, cloth * .6, front * step(abs(at.x - .085), .036) * step(abs(y - .955), .034) * (1. - step(abs(at.x - .085), .033) * step(abs(y - .955), .031)));
      c = mix(c, cloth * 1.3, smoothstep(1.052, 1.058, y));
    } else if (outfit < 1.5) {
      float v = (y - .72) * .23;
      float shirt = front * step(x, v), lapel = front * step(x, v + .032) * (1. - shirt) * step(.72, y);
      c = mix(cloth * .5 * fold, cloth * .85, lapel);
      c *= 1. - .5 * front * step(abs(y - .7), .004) * step(.06, x) * step(x, .135);
      vec3 tie = rnd < .5 ? wine : gold;
      c = mix(c, x < .013 + (1.05 - y) * .018 && rnd < .7 ? tie * (.8 + .2 * step(.5, fract((y + at.x) * 40.))) : ivory, max(shirt, smoothstep(1.072, 1.077, y)));
      c = mix(c, gold, front * (step(x, .009) * step(abs(y - .67), .009) + step(length(vec2(at.x - .1, y - .985)), .009)));
      c = mix(c, ivory, front * step(abs(at.x - .1), .02) * step(abs(y - .945), .005));
    } else if (outfit < 2.5) {
      if (pick < .5) c = mix(c, pick < .25 ? gold : trim, dots(vec2(a * 5.4 + step(.5, fract(y * 6.)) * .5, y * 12.)) * .7 * (1. - smoothstep(.98, 1., y)));
      float yoke = front * step(x, .03) * step(.74, y);
      c = mix(c, mix(cloth * .55, gold, step(.5, fract(y * 34. + x * 14.))), yoke);
      c = mix(c, gold, smoothstep(1.062, 1.066, y) + step(abs(y - .36), .012) + step(abs(y - .4), .004));
      c = mix(c, ivory, front * step(x, .006) * step(.7, fract(y * 15.)) * step(.76, y));
    } else if (outfit < 3.5) {
      // A fitted blouse, pleats, and the loose end over one shoulder with a gold border.
      float d = y - .82 - at.x * 1.25;
      c = mix(c, trim * .8, step(.88, y));
      c *= .78 + .22 * sin(a * 26.) * (1. - smoothstep(.55, .75, y));
      float drape = smoothstep(-.17, -.165, d) * (1. - smoothstep(.17, .175, d)) * smoothstep(.55, .62, y);
      c = mix(c, cloth * (.72 + .3 * sin(d * 120.)), drape);
      if (pick < .6) c = mix(c, gold, dots(vec2(a * 6., y * 13.)) * .7 * (1. - step(.84, y) * (1. - drape)));
      c = mix(c, gold * (.7 + .5 * step(.5, fract(a * 13. + y * 30.))), drape * (step(d, -.135) + step(.14, d)) + step(y, .1) * step(.045, y) + step(abs(y - .125), .006));
    } else if (outfit < 4.5) {
      // Hoodie: hood round the neck, strings, front pocket, ribbed hem.
      c = mix(c, cloth * .55, smoothstep(1.03, 1.05, y) * (1. - front * step(x, .05)));
      c = mix(c, ivory, front * step(abs(x - .028), .0035) * step(.93, y) * step(y, 1.05));
      float pocket = step(abs(y - .72), .06) * step(x, .1 - max(0., y - .7) * .6) * front;
      c = mix(c, cloth * .8, pocket); c *= 1. - .45 * pocket * step(.093 - max(0., y - .7) * .6, x);
      c = mix(c, cloth * (.6 + .25 * step(.5, fract(a * 24.))), step(y, .635));
      if (pick < .45) c = mix(c, trim, front * step(abs(y - .9), .028) * step(x, .085) * step(.35, fract(at.x * 46. + floor(y * 60.) * .37)));
    } else if (outfit < 5.5) {
      float open = front * step(x, .045 + (y - .6) * .05);
      c = mix(c, pick < .5 ? ivory : wine, open);
      c = mix(c, gold, front * step(abs(x - .048 - (y - .6) * .05), .003));
      c = mix(c, cloth * (.6 + .3 * step(.5, fract(a * 24.))), step(y, .63) * (1. - open));
      c *= 1. - .4 * front * step(abs(x - .115), .002) * step(abs(y - .74), .035);
    } else {
      float v = (y - .86) * .3, vest = step(.56, y) * step(y, 1.045);
      c = mix(c, mix(wine, gold * .42, step(.6, pick)) * (.85 + .15 * step(.5, fract(a * 9. + y * 9.))), vest * (1. - front * step(x, max(.004, v))));
      c = mix(c, gold, vest * front * step(abs(x - .014), .005) * step(.6, fract(y * 17.)) * step(y, .9));
      c = mix(c, gold, step(abs(y - .375), .01));
    }
    // Skin above the collar, dipping a little at the front.
    float collar = outfit < 1.5 ? 1.098 : outfit > 2.5 && outfit < 3.5 ? 1.03 - front * .05 * (1. - smoothstep(0., .1, x)) : 1.078 - front * (.05 - x) * step(x, .05);
    // The chin throws a shadow on the neck.
    c = mix(c, skin * mix(.86, .42, smoothstep(1.1, 1.2, y)), smoothstep(0., .004, y - collar));
    return c * mix(.45, 1.08, smoothstep(0., .85, y));
  }`
