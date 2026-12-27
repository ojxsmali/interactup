import * as THREE from 'three'
import { bulbs, liveBulbs, V } from './glow.js'
import { stony } from './paint.js'
import { track, where } from './track.js'

const { smoothstep, lerp } = THREE.MathUtils
export const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = (x - i) ** 2 * (3 - 2 * (x - i)),
    g = (y - j) ** 2 * (3 - 2 * (y - j))
  return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g)
}
export const rough = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.29 + noise(x * 4.3, y * 4.3 + 5) * 0.16
const hill = (x, z, cx, cz, high, wide) => high * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * wide * wide))

const spotOf = name => track[where[name]].p
export const LAKE = track[(where.loop + where.loopEnd) >> 1].p
export const inTunnel = i => i > where.tunnel && i < where.light

// How far the ground sits under the rails on each stretch, and where the wild land starts beside it.
const STRETCHES = [
  ['lift', 2.6, 7, 34],
  ['crest', 5, 5, 40],
  ['drop', 9, 4, 30],
  ['canyon', 3.6, 6, 19],
  ['bend', 3.2, 6, 17],
  ['lake', 3.4, 8, 26],
  ['loopEnd', 6, 20, 60],
  ['tunnel', 4, 8, 34],
  ['light', -17, 8, 34],
  ['hop2', 9, 9, 46],
  ['curtain', 2.8, 24, 90],
]
const stretch = i => STRETCHES.find(([to]) => i <= where[to]) ?? STRETCHES.at(-1)
const GUIDES = track
  .map(({ p }, i) => ({ i, p }))
  .filter(({ i }) => i % 9 === 0)
  .map(({ i, p }) => {
    const [, under, from, to] = stretch(i)
    return { x: p.x, z: p.z, y: p.y, ground: p.y - under, from, to, open: !inTunnel(i) }
  })

function wild(x, z) {
  const ridge = 1 - Math.abs(rough(x / 74, z / 74) * 2 - 1),
    far = smoothstep(Math.abs(x), 36, 150),
    calm = 1 - 0.85 * smoothstep(-z, 455, 520) * (1 - smoothstep(Math.abs(x), 80, 150))
  return (
    3 +
    ridge ** 3 * (26 + far * 78) * calm +
    rough(x / 16, z / 16) * 5 +
    hill(x, z, -8, -100, 34, 40) +
    hill(x, z, -30, -388, 40, 34) +
    hill(x, z, 104, -190, 46, 40)
  )
}

// Height of the land. It follows the track where the track is, and is free everywhere else.
export function ground(x, z) {
  let sum = 0,
    level = 0,
    from = 0,
    to = 0,
    nearest = 1e9,
    cap = 1e9
  for (const g of GUIDES) {
    const d2 = (g.x - x) ** 2 + (g.z - z) ** 2,
      w = 1 / (d2 + 6) ** 2
    sum += w
    level += w * g.ground
    from += w * g.from
    to += w * g.to
    if (d2 < nearest) nearest = d2
    if (g.open && d2 < 42) cap = Math.min(cap, g.y - 2.4)
  }
  const free = smoothstep(Math.sqrt(nearest), from / sum, to / sum)
  let h = lerp(level / sum, wild(x, z), free)
  // High ground is broken into ledges and buttresses, the way layered rock wears down.
  const worn = free * smoothstep(h, 4, 13)
  h += worn * ((rough(x / 11 + 3, z / 11) - 0.5) * 7 + 0.95 * Math.sin(h * 0.95 + rough(x / 45, z / 45) * 9))
  h = lerp(-6, h, smoothstep(Math.hypot(x - LAKE.x, (z - LAKE.z) * 0.86), 34, 66))
  return Math.min(h, cap)
}

// The two places where the track goes into the mountain and comes out of it.
export const portals = [
  [where.tunnel - 70, 1],
  [where.light + 70, -1],
].map(([start, step]) => {
  let i = start
  while (ground(track[i].p.x, track[i].p.z) < track[i].p.y + 0.5) i += step
  return i
})

// Grid lines close together around the track, and further apart towards the horizon.
function lines(near, far, from, to, cell) {
  const list = []
  for (let v = near; v <= far; v += cell) list.push(v)
  for (let step = cell, v = list.at(-1); v < to; list.push((v += step *= 1.13)));
  for (let step = cell, v = near; v > from; list.unshift((v -= step *= 1.13)));
  return list
}
const between = (list, v) => {
  let lo = 0,
    hi = list.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (list[mid] > v) hi = mid
    else lo = mid
  }
  return [lo, Math.min(1, Math.max(0, (v - list[lo]) / (list[hi] - list[lo])))]
}

export async function land(light, maps, plenty, breathe) {
  const cell = plenty ? 1.5 : 2.4,
    X = lines(-72, 104, -250, 250, cell),
    Z = lines(-655, 45, -770, 90, cell),
    wide = X.length,
    high = new Float32Array(wide * Z.length),
    shade = new Float32Array(high.length),
    at = new Float32Array(high.length * 3),
    index = []
  for (let j = 0, k = 0; j < Z.length; j++)
    for (let i = 0; i < wide; i++, k++) {
      high[k] = ground(X[i], Z[j])
      at.set([X[i], high[k], Z[j]], k * 3)
      if (i && j) index.push(k - wide - 1, k - 1, k, k - wide - 1, k, k - wide)
      if (k % 120 === 0) await breathe()
    }
  // The height of the land as it is drawn, so nothing stands above it or sinks into it.
  const height = (x, z) => {
    const [i, f] = between(X, x),
      [j, g] = between(Z, z),
      k = j * wide + i
    return lerp(lerp(high[k], high[k + 1], f), lerp(high[k + wide], high[k + wide + 1], f), g)
  }
  // How much of the sky each spot can see. Gullies and the feet of cliffs go dark.
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = i * 0.785 + (i > 7 ? 0.39 : 0),
      r = i > 7 ? 15 : 4.5
    return [Math.cos(a) * r, Math.sin(a) * r, r]
  })
  for (let k = 0; k < high.length; k++) {
    let dark = 0
    for (const [dx, dz, r] of rays) dark += Math.atan(Math.max(0, height(at[k * 3] + dx, at[k * 3 + 2] + dz) - high[k]) / r)
    shade[k] = Math.max(0.16, 1 - (dark / rays.length) * 1.15)
    if (k % 400 === 0) await breathe()
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3))
  geo.setAttribute('shade', new THREE.BufferAttribute(shade, 1))
  geo.setIndex(index)
  geo.computeVertexNormals()
  await breathe()
  const mesh = new THREE.Mesh(
    geo,
    stony(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), { maps, light, kind: 1, doors: portals.map(i => track[i].p) }),
  )
  mesh.receiveShadow = mesh.castShadow = plenty
  return {
    mesh,
    height,
    // The dark patch under a tree, a house or a rock.
    settle(x, z, r, dark) {
      const [i] = between(X, x),
        [j] = between(Z, z),
        n = Math.ceil(r / cell) + 1
      for (let b = Math.max(0, j - n); b <= Math.min(Z.length - 1, j + n); b++)
        for (let a = Math.max(0, i - n); a <= Math.min(wide - 1, i + n); a++) {
          const d = Math.hypot(X[a] - x, Z[b] - z) / r
          if (d < 1) shade[b * wide + a] *= 1 - dark * (1 - d * d)
        }
    },
  }
}

export const nearestRail = (x, z) => Math.sqrt(GUIDES.reduce((m, g) => Math.min(m, (g.x - x) ** 2 + (g.z - z) ** 2), 1e9))

export const MOON = V(-0.6, 0.4, -0.69).normalize()
const SKY = `
  const vec3 MOON = vec3(${MOON.toArray().map(v => v.toFixed(4))});
  float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + 1.), f.x), f.y); }
  float puff(vec2 p) { float s = 0., a = .5; for (int k = 0; k < 5; k++) { s += a * ns(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
  vec3 heaven(vec3 d, float dawn, vec3 sun) {
    float h = max(d.y, 0.), moon = max(dot(d, MOON), 0.);
    vec3 night = mix(vec3(.15, .034, .034), vec3(.036, .006, .015), smoothstep(0., .34, h));
    night = mix(night, vec3(.009, .003, .008), smoothstep(.25, .9, h)) + vec3(.28, .11, .04) * exp(-h * 15.);
    night += vec3(.5, .36, .24) * (pow(moon, 9.) * .1 + pow(moon, 90.) * .3);
    vec3 day = mix(vec3(1.05, .58, .24), vec3(.5, .13, .1), smoothstep(0., .3, h));
    day = mix(day, vec3(.13, .02, .045), smoothstep(.18, .85, h));
    float near = max(dot(d, sun), 0.);
    day += vec3(1., .62, .26) * (pow(near, 7.) * .5 + pow(near, 60.) * .7) + vec3(1., .9, .7) * smoothstep(.9988, .9993, near) * 2.;
    return mix(night, day, dawn);
  }`

export function sky(light) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(700, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: light,
      vertexShader:
        'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uDawn, uTime; uniform vec3 uSun; varying vec3 vD; ${SKY}
        void main() {
          vec3 d = normalize(vD), c = heaven(d, uDawn, uSun), lamp = mix(MOON, uSun, uDawn);
          // The moon, with its dark seas and a rim that falls into shadow.
          vec3 across = normalize(cross(MOON, vec3(0., 1., 0.))), over = cross(across, MOON);
          vec2 m = vec2(dot(d, across), dot(d, over)) / .052;
          float disc = smoothstep(1., .96, length(m)) * step(0., dot(d, MOON));
          float seas = puff(m * 1.7 + 4.), pits = puff(m * 7.);
          vec3 stone = vec3(1., .86, .66) * (1.15 - .75 * smoothstep(.42, .62, seas) + (pits - .5) * .35) * smoothstep(1.25, -.5, m.x * .6 - m.y * .5 + length(m) * .35);
          c = mix(c, stone, disc * (1. - uDawn));
          // Banks of cloud, lit along the edge that faces the moon or the sun.
          if (d.y > .01) {
            vec2 p = d.xz / (d.y + .16) * 1.25 + vec2(uTime * .006, 0.), to = normalize(lamp.xz - d.xz * .6) * .09;
            float body = puff(p + puff(p * .6) * .8), thick = smoothstep(.5, .82, body), edge = clamp((body - puff(p + to + puff((p + to) * .6) * .8)) * 5. + .35, 0., 1.);
            float glow = pow(max(dot(d, lamp), 0.), 5.);
            vec3 dark = mix(vec3(.028, .008, .012), vec3(.36, .1, .07), uDawn), bright = mix(vec3(.3, .19, .13), vec3(1.25, .66, .3), uDawn);
            vec3 cloud = mix(dark, bright, edge * (.22 + .78 * glow));
            c = mix(c, cloud, thick * smoothstep(.015, .16, d.y) * .88);
          }
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  // Two kinds of star: a loose scatter, and a river of small ones across the middle.
  const spread = (n, river) =>
    Array.from({ length: n }, (_, i) => {
      const a = i * 2.39996,
        h = 0.06 + 0.94 * hash(i, 7)
      if (!river) return V(Math.cos(a) * Math.sqrt(1 - h * h), h, Math.sin(a) * Math.sqrt(1 - h * h)).multiplyScalar(560)
      const along = (hash(i, 8) - 0.5) * 2.9,
        off = (hash(i, 9) + hash(i, 10) + hash(i, 12) - 1.5) * 0.24
      return V(Math.sin(along) * 0.8 + off, Math.cos(along), -0.42 + off * 0.7 - Math.sin(along) * 0.4).normalize().multiplyScalar(560)
    })
  const twinkle = 'on = (.35 + .65 * rnd) * (.7 + .3 * sin(uTime * (1. + rnd * 2.) + rnd * 40.)) * (1. - uDawn);'
  dome.add(liveBulbs(spread(900), 4.4, '#ffe6bd', light, twinkle), liveBulbs(spread(1500, true), 2.6, '#ffd9b0', light, twinkle))
  dome.frustumCulled = false
  dome.renderOrder = -1
  return dome
}

// The lake. It is told how high the land is, so the real mountains stand upside down in it.
const BASIN = { x: LAKE.x - 130, z: LAKE.z - 130, wide: 260, n: 256 }
export async function lake(light, height, breathe) {
  const { x, z, wide, n } = BASIN,
    high = new Uint16Array(n * n)
  for (let i = 0; i < n * n; i++) {
    high[i] = THREE.DataUtils.toHalfFloat(height(x + ((i % n) / n) * wide, z + (Math.floor(i / n) / n) * wide))
    if (i % 900 === 0) await breathe()
  }
  const map = new THREE.DataTexture(high, n, n, THREE.RedFormat, THREE.HalfFloatType)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  // The lit loop hangs over the water, so it has to be in the reflection too.
  const ring = track.slice(where.loop, where.loopEnd),
    middle = ring.reduce((sum, f) => sum.add(f.p), V(0, 0, 0)).divideScalar(ring.length)
  return new THREE.Mesh(
    new THREE.CircleGeometry(92, 64).rotateX(-Math.PI / 2).translate(LAKE.x, 0, LAKE.z),
    new THREE.ShaderMaterial({
      uniforms: { ...light, uLoop: { value: middle }, uSide: { value: ring[0].right }, uHigh: { value: map } },
      vertexShader:
        'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uDawn, uTime; uniform vec3 uSun, uLoop, uSide; uniform sampler2D uHigh; varying vec3 vAt; ${SKY}
        float land(vec2 p) { return texture2D(uHigh, (p - vec2(${x.toFixed(2)}, ${z.toFixed(2)})) / ${wide.toFixed(1)}).r; }
        float w(vec2 p) { return sin(p.x * 1.1 + uTime) * .4 + sin(p.y * 1.7 - uTime * 1.3 + p.x * .6) * .3 + ns(p * 1.7 + uTime * .5) * .9 + ns(p * 4.1 - uTime * .7) * .45; }
        void main() {
          vec3 eye = normalize(vAt - cameraPosition);
          vec2 p = vAt.xz * .8;
          float away = distance(cameraPosition, vAt), fade = smoothstep(75., 6., away);
          vec3 n = normalize(vec3((w(p + vec2(.1, 0.)) - w(p)) * (.08 + .5 * fade), 1., (w(p + vec2(0., .1)) - w(p)) * (.08 + .5 * fade)));
          vec3 r = reflect(eye, n); r.y = abs(r.y) + .01;
          // Walk along the mirrored ray until it meets the land.
          vec3 sky = heaven(r, uDawn, uSun), at = vAt; float hop = 3.;
          for (int k = 0; k < 14; k++) {
            at += r * hop; hop *= 1.22;
            float over = land(at.xz) - at.y;
            if (over > 0.) { sky = mix(mix(vec3(.05, .013, .016), vec3(.34, .12, .06), uDawn) * (.45 + .8 * ns(at.xz * .3 + at.y * .5)), sky * .5, smoothstep(40., 130., distance(at, vAt))); break; }
          }
          float edge = pow(1. - max(dot(-eye, n), 0.), 3.), deep = -land(vAt.xz);
          vec3 c = mix(mix(vec3(.085, .032, .024), vec3(.014, .004, .007), smoothstep(0., 2.4, deep)), sky * 1.1, .25 + .75 * edge);
          // A broken path of moonlight, then the lit loop: where does the mirrored ray cross its plane, and how close to the rails?
          c += vec3(1., .8, .55) * pow(max(dot(r, MOON), 0.), 180.) * 1.6 * (1. - uDawn);
          float t = dot(uLoop - vAt, uSide) / dot(r, uSide);
          vec3 q = vAt + r * t - uLoop;
          float off = abs(length(q) - 13.2);
          c += step(0., t) * (vec3(1., .66, .28) * exp(-off * off * .5) * .75 + vec3(.5, .2, .07) * exp(-off * .45) * .3) * (.3 + .7 * edge);
          // Foam where the water meets the shore.
          float line = deep + sin(uTime * .8 + ns(p * .4) * 9.) * .12;
          float foam = smoothstep(.42, .05, line) * smoothstep(.35, .7, ns(p * 3. + uTime * .2) * .6 + ns(p * 9.) * .4);
          c = mix(c, vec3(.75, .6, .47) * mix(.35, 1., uDawn), foam * .75);
          gl_FragColor = vec4(c, smoothstep(-.02, .25, deep) * .35 + .65);
          #include <colorspace_fragment>
        }`,
    }),
  )
}

// A sea of cloud around the summit, and paper lanterns rising off the lake.
export function air(light) {
  const top = spotOf('crest'),
    puffs = Array.from({ length: 120 }, (_, i) => {
      const a = i * 2.4,
        r = 20 + hash(i, 21) * 92
      return V(top.x + Math.cos(a) * r, 30 + hash(i, 22) * 10, top.z + Math.sin(a) * r)
    })
  const clouds = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(puffs),
    new THREE.PointsMaterial({ color: '#c9857a', size: 46, map: bulbs([V(0, 0, 0)], 1).material.map, transparent: true, opacity: 0.1, depthWrite: false }),
  )
  const lanterns = Array.from({ length: 240 }, (_, i) =>
    V(LAKE.x + (hash(i, 31) - 0.5) * 150, hash(i, 32) * 70, LAKE.z + (hash(i, 33) - 0.5) * 130),
  )
  const floating = liveBulbs(lanterns, 2.1, '#ffa646', light, 'at.y = mod(at.y + uTime * (.7 + rnd), 70.) + 1.; at.x += sin(uTime * .4 + rnd * 30.) * 2.; on = smoothstep(70., 45., at.y) * (.65 + .35 * sin(uTime * 3. + rnd * 50.));')
  return [clouds, floating]
}

// Rock bridges across the canyon.
export function arches(light, maps) {
  return [where.canyon - 25, where.bend + 45].map((i, k) => {
    const geo = new THREE.TorusGeometry(10.5, 2.7, 26, 72, Math.PI),
      p = geo.attributes.position
    for (let j = 0; j < p.count; j++) {
      const v = V(p.getX(j), p.getY(j), p.getZ(j)),
        lump = rough(v.x * 0.3 + k * 9 + 50, v.y * 0.3 + v.z * 0.5 + 50) - 0.5,
        chip = rough(v.x * 1.1 + 20, v.y * 1.3 + v.z * 0.9 + 70) - 0.5,
        ledge = Math.sin(v.y * 2.1 + lump * 4) * 0.022
      p.setXYZ(j, v.x * (1 + lump * 0.2 + chip * 0.07 + ledge), v.y * (1 + lump * 0.34 + chip * 0.1), v.z * (1.25 + lump * 1.7 + chip * 0.7))
    }
    geo.computeVertexNormals()
    const arch = new THREE.Mesh(geo, stony(new THREE.MeshStandardMaterial(), { maps, light })),
      { p: at, ahead } = track[i]
    arch.position.copy(at).add(V(0, -3, 0))
    arch.lookAt(at.x + ahead.x, at.y - 3, at.z + ahead.z)
    arch.castShadow = arch.receiveShadow = true
    return arch
  })
}

// The steelwork that holds the rails up: legs, cross beams, braces and stone feet.
export function legs() {
  const beams = [],
    feet = [],
    wide = V(0, 0, 0)
  const beam = (a, b, r) => beams.push([a, b, r])
  let last
  for (let i = 12; i < where.curtain; i += 26) {
    const { p, up, right } = track[i],
      hidden = (i > portals[0] - 6 && i < portals[1] + 6) || (i > where.loop + 40 && i < where.loopEnd - 40) || up.y < 0.6
    if (hidden) {
      last = null
      continue
    }
    const floor = ground(p.x, p.z),
      pair = [-1, 1].map(side => {
        wide.set(right.x, 0, right.z).normalize().multiplyScalar(side * (0.75 + (p.y - floor) * 0.13))
        const foot = V(p.x + wide.x, 0, p.z + wide.z),
          head = p.clone().addScaledVector(up, -0.5).addScaledVector(right, side * 0.7)
        foot.y = ground(foot.x, foot.z)
        beam(head, foot.clone().add(V(0, -1, 0)), 0.15)
        feet.push(foot)
        return [head, foot]
      })
    beam(pair[0][0].clone(), pair[1][0].clone(), 0.13)
    // One cross of braces for every seven metres of height.
    const floors = Math.max(1, Math.round((p.y - floor) / 7)),
      on = (side, t) => pair[side][0].clone().lerp(pair[side][1], t)
    if (p.y - floor > 3.4)
      for (let k = 0; k < floors; k++) {
        const [t, u] = [k / floors, (k + 1) / floors]
        beam(on(0, t), on(1, u), 0.07)
        beam(on(1, t), on(0, u), 0.07)
        if (k) beam(on(0, t), on(1, t), 0.09)
      }
    if (last && p.y - floor > 5)
      for (const side of [0, 1]) {
        beam(last[side][0].clone().lerp(last[side][1], 0.5), pair[side][0].clone(), 0.07)
        beam(last[side][0].clone(), pair[side][0].clone().lerp(pair[side][1], 0.5), 0.07)
      }
    last = pair
  }
  // The loop stands on four long legs in the water.
  const span = where.loopEnd - where.loop
  for (const part of [0.27, 0.4, 0.6, 0.73]) {
    const { p, right } = track[Math.round(where.loop + span * part)]
    for (const side of [-1, 1]) beam(p.clone().addScaledVector(right, side * 0.8), V(p.x + right.x * side * 7, -6, p.z + right.z * side * 7), 0.24)
  }
  const steel = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), new THREE.MeshStandardMaterial({ color: '#8d6330', roughness: 0.42, metalness: 0.6 }), beams.length),
    blocks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.62, 0.9, 6), new THREE.MeshStandardMaterial({ color: '#6b5346', roughness: 0.95, flatShading: true }), feet.length),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion()
  beams.forEach(([a, b, r], k) => {
    const d = a.clone().sub(b),
      long = d.length()
    steel.setMatrixAt(k, m.compose(a.clone().add(b).multiplyScalar(0.5), q.setFromUnitVectors(V(0, 1, 0), d.normalize()), V(r, long, r)))
  })
  feet.forEach((at, k) => blocks.setMatrixAt(k, m.makeTranslation(at.x, at.y + 0.1, at.z)))
  steel.castShadow = blocks.castShadow = blocks.receiveShadow = true
  return [steel, blocks]
}
