import * as THREE from 'three'
import { dot, liveBulbs, V } from './glow.js'
import { hash, inTunnel, LAKE, nearestRail, rough } from './land.js'
import { leaves, needles, stony } from './paint.js'
import { track, where } from './track.js'

const { lerp, smoothstep } = THREE.MathUtils
const UP = V(0, 1, 0)

// Builds geometry one vertex at a time: place, picture position, normal and shade.
function weave() {
  const at = [],
    uv = [],
    normal = [],
    color = [],
    index = []
  return {
    vertex(p, u, v, n, c) {
      at.push(p.x, p.y, p.z)
      uv.push(u, v)
      normal.push(n.x, n.y, n.z)
      color.push(...(Array.isArray(c) ? c : [c, c, c]))
      return at.length / 3 - 1
    },
    face: (...corners) => index.push(...corners),
    // A tapering stick. Its picture position never changes, so it takes one solid colour from the sheet.
    stick(a, b, ra, rb, sides, [u, v], c) {
      const way = b.clone().sub(a).normalize(),
        x = way.clone().cross(Math.abs(way.y) > 0.9 ? V(1, 0, 0) : UP).normalize(),
        y = way.clone().cross(x),
        from = at.length / 3
      for (const [end, r] of [[a, ra], [b, rb]])
        for (let k = 0; k <= sides; k++) {
          const t = (k / sides) * Math.PI * 2,
            n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t))
          this.vertex(end.clone().addScaledVector(n, r), u, v, n, c)
        }
      for (let k = 0; k < sides; k++) {
        const i = from + k,
          j = i + sides + 1
        index.push(i, j, i + 1, i + 1, j, j + 1)
      }
    },
    done() {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
      geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
      geo.setIndex(index)
      return geo
    },
  }
}

// A pine: a trunk, and rings of drooping branches that get shorter towards the tip.
function pine(seed, rings, around, parts) {
  const w = weave(),
    tall = 5.6,
    bark = [0.55, 0.42, 0.38]
  w.stick(V(0, -0.8, 0), V(0, tall * 0.96, 0), 0.17, 0.02, 7, [0.5, 0.5], bark)
  for (let ring = 0; ring < rings; ring++) {
    const k = ring / rings,
      y = 0.75 + k * (tall - 0.95)
    for (let b = 0; b < around; b++) {
      const r = n => hash(seed * 91 + ring * 13 + b, n),
        a = ring * 2.4 + (b / around) * Math.PI * 2 + (r(1) - 0.5) * 0.7,
        long = (1.75 * (1 - k) ** 0.82 + 0.2) * lerp(0.72, 1.16, r(2)),
        wide = long * 0.56 + 0.08,
        lift = lerp(0.12, 0.75, k),
        droop = lerp(0.62, 0.3, k) * lerp(0.8, 1.3, r(3)),
        out = V(Math.cos(a), 0, Math.sin(a)),
        side = V(-out.z, 0, out.x),
        from = y + (r(4) - 0.5) * 0.25,
        rows = []
      for (let i = 0; i <= parts; i++) {
        const t = i / parts,
          mid = out.clone().multiplyScalar(t * long)
        mid.y = from + (lift * t - droop * t * t) * long
        rows.push(
          [-1, 0, 1].map(s =>
            w.vertex(
              mid.clone().addScaledVector(side, s * wide * 0.5).add(V(0, -Math.abs(s) * wide * 0.16, 0)),
              t,
              s / 2 + 0.5,
              out.clone().multiplyScalar(0.35 + t * 0.5).addScaledVector(side, s * 0.35).add(V(0, 0.7, 0)).normalize(),
              lerp(0.2, 1, t ** 0.8) * lerp(0.72, 1, k),
            ),
          ),
        )
      }
      for (let i = 0; i < parts; i++)
        for (const s of [0, 1]) {
          const [p, q] = [rows[i], rows[i + 1]]
          w.face(p[s], q[s], p[s + 1], p[s + 1], q[s], q[s + 1])
        }
    }
  }
  return w.done()
}

// An aspen: a pale bent trunk, a few boughs, and a loose crown of leaf sprays.
function aspen(seed, sprays) {
  const w = weave(),
    r = n => hash(seed * 57, n),
    solid = [2 / 256, 1 - 2 / 256],
    pale = [2.1, 1.75, 1.4],
    bend = V((r(1) - 0.5) * 0.7, 2.4, (r(2) - 0.5) * 0.7),
    top = V(bend.x * 1.6, 5, bend.z * 1.6)
  w.stick(V(0, -0.8, 0), bend, 0.15, 0.1, 7, solid, pale)
  w.stick(bend, top, 0.1, 0.025, 6, solid, pale)
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4 + seed,
      from = bend.clone().lerp(top, k / 7)
    w.stick(from, from.clone().add(V(Math.cos(a) * 1.1, 0.75, Math.sin(a) * 1.1)), 0.05, 0.015, 4, solid, pale)
  }
  const heart = V(bend.x * 1.3, 4.1, bend.z * 1.3)
  for (let k = 0; k < sprays; k++) {
    const h = 1 - (2 * (k + 0.5)) / sprays,
      a = k * 2.39996,
      out = V(Math.cos(a) * Math.sqrt(1 - h * h), h, Math.sin(a) * Math.sqrt(1 - h * h)),
      deep = 0.55 + 0.45 * hash(k + seed * 9, 3),
      lump = 0.75 + 0.5 * rough(out.x * 1.7 + seed * 5 + 9, out.y * 1.7 + out.z + 9),
      at = heart.clone().add(out.clone().multiply(V(1.55, 1.75, 1.55)).multiplyScalar(deep * lump)),
      size = lerp(0.55, 0.85, hash(k, seed)),
      x = V(hash(k, 5) - 0.5, hash(k, 6) - 0.5, hash(k, 7) - 0.5).normalize(),
      y = x.clone().cross(out.clone().add(V(0, 0.4, 0))).normalize(),
      n = out.clone().add(V(0, 0.45, 0)).normalize(),
      c = lerp(0.35, 1.05, (deep - 0.55) / 0.45) * lerp(0.6, 1, h * 0.5 + 0.5)
    const [p, q, s, t] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) =>
      w.vertex(at.clone().addScaledVector(x, i * size).addScaledVector(y, j * size), 0.5 + i * 0.47, 0.5 + j * 0.47, n, c),
    )
    w.face(p, q, s, p, s, t)
  }
  return w.done()
}

// Leaves and needles: they sway, catch snow when they stand high, and glow when the sun is behind them.
function foliage(map, light) {
  const paint = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide })
  paint.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: light.uTime, uDawn: light.uDawn, uSun: light.uSun })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vAt, vUpward;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz;
        float gust = sin(uTime * .9 + root.x * .05 + root.z * .07) * .5 + .5;
        transformed.xz += (vec2(sin(uTime * 1.7 + root.x + position.y), cos(uTime * 1.4 + root.z + position.x)) * .02 + vec2(.07, .03) * gust) * pow(max(position.y, 0.) / 5., 2.) * 1.6;
        transformed.y += sin(uTime * 3.1 + position.x * 3. + position.z * 4. + root.x) * .022 * length(position.xz);
        vAt = (instanceMatrix * vec4(transformed, 1.)).xyz; vUpward = mat3(instanceMatrix) * normal;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDawn; uniform vec3 uSun; varying vec3 vAt, vUpward;')
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .72, .63), smoothstep(30., 50., vAt.y + diffuseColor.g * 34.) * smoothstep(.5, .85, normalize(vUpward).y) * .72);`,
      )
      // A leaf is lit the same on both sides.
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;')
      .replace(
        '#include <opaque_fragment>',
        `float behind = pow(max(dot(normalize(vAt - cameraPosition), uSun), 0.), 5.);
        outgoingLight += diffuseColor.rgb * vec3(1.6, .85, .35) * behind * uDawn * 1.3;
        #include <opaque_fragment>`,
      )
  }
  return paint
}

// Splits a long list into stretches along the track, so the parts you cannot see are never drawn.
function planted(list, make) {
  const parts = new Map()
  for (const it of list) {
    const key = Math.floor(it.z / 85)
    parts.set(key, [...(parts.get(key) ?? []), it])
  }
  return [...parts.values()].map(make)
}

const TONES = ['#4c1119', '#6b1f1c', '#7c3a1c', '#8f5a22', '#3a1216']
export async function forest(soil, light, plenty, breathe) {
  const spots = []
  for (let i = 0; i < 11000 && spots.length < (plenty ? 2900 : 1700); i++) {
    const x = lerp(-150, 170, hash(i, 1)),
      z = lerp(40, -640, hash(i, 2))
    if (i % 30 === 0) await breathe()
    if (rough(x / 30 + 40, z / 30) < 0.44) continue
    const away = nearestRail(x, z)
    if (away < 10 || (z < -545 && Math.abs(x) < 46)) continue
    const y = soil.height(x, z)
    if (y < 1.2 || y > 46 || Math.abs(soil.height(x + 1.5, z) - y) > 2.2) continue
    // Aspens keep to the low, warm ground and grow in groups. Pines take the rest.
    const gold = y < 24 && rough(x / 17 + 7, z / 17 + 3) > 0.56,
      s = 0.8 + hash(i, 3) * 1.3
    soil.settle(x, z, s * 1.9, gold ? 0.35 : 0.5)
    spots.push({ x, y: y - 0.15, z, s, i, gold, near: plenty && away < 52 })
  }
  const paint = { true: foliage(leaves(), light), false: foliage(needles(), light) },
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    tint = new THREE.Color(),
    shift = new THREE.Color()
  const shapes = {
    'false,true': [pine(1, 19, 7, 2), pine(2, 16, 7, 2), pine(3, 22, 6, 2)],
    'false,false': [pine(4, 8, 5, 1), pine(5, 7, 5, 1)],
    'true,true': [aspen(1, 86), aspen(2, 70), aspen(3, 98)],
    'true,false': [aspen(4, 34), aspen(5, 30)],
  }
  await breathe()
  const made = []
  for (const [kind, forms] of Object.entries(shapes)) {
    const [gold, near] = kind.split(',').map(v => v === 'true')
    forms.forEach((geo, form) => {
      const mine = spots.filter(t => t.gold === gold && t.near === near && t.i % forms.length === form)
      made.push(
        ...planted(mine, list => {
          const trees = new THREE.InstancedMesh(geo, paint[gold], list.length)
          list.forEach(({ x, y, z, s, i }, k) => {
            const lean = V((hash(i, 6) - 0.5) * 0.12, 1, (hash(i, 7) - 0.5) * 0.12).normalize()
            q.setFromUnitVectors(UP, lean).multiply(new THREE.Quaternion().setFromAxisAngle(UP, i))
            trees.setMatrixAt(k, m.compose(V(x, y, z), q, V(s, s * (gold ? 0.9 : 1.05) * (0.85 + hash(i, 4) * 0.5), s)))
            if (gold) tint.set('#c8781f').lerp(shift.set(hash(i, 5) < 0.3 ? '#8c2418' : '#e9b552'), hash(i, 8))
            else tint.set(TONES[i % TONES.length]).lerp(shift.set('#a8662a'), hash(i, 5) ** 3 * 0.8)
            trees.setColorAt(k, tint.multiplyScalar(1.5))
          })
          trees.castShadow = near
          trees.receiveShadow = near
          return trees
        }),
      )
    })
  }
  return made
}

// A boulder: a ball with flat pieces struck off it.
function boulder(seed, detail) {
  const geo = new THREE.IcosahedronGeometry(1, detail),
    p = geo.attributes.position,
    v = V(0, 0, 0),
    cuts = Array.from({ length: 13 }, (_, k) => [
      V(hash(seed, k) - 0.5, (hash(seed, k + 20) - 0.5) * 0.8, hash(seed, k + 40) - 0.5).normalize(),
      lerp(0.52, 0.86, hash(seed, k + 60)),
    ])
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    for (const [n, d] of cuts) {
      const over = v.dot(n) - d
      if (over > 0) v.addScaledVector(n, -over * 0.94)
    }
    v.multiplyScalar(1 + (rough(v.x * 2.3 + seed * 7 + 9, v.y * 2.3 + v.z * 1.7 + 9) - 0.5) * 0.16)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

export async function rocks(soil, light, maps, plenty, breathe) {
  const list = []
  const put = (x, z, s, i, tall = 1) => {
    const y = soil.height(x, z)
    if (y < -1.4) return
    soil.settle(x, z, s * 1.7 + 0.6, 0.45)
    list.push({ x, y: y - s * 0.18, z, s, i, tall })
  }
  // Nothing rests on a cliff.
  const steep = (x, z) => Math.abs(soil.height(x + 1.6, z) - soil.height(x - 1.6, z)) + Math.abs(soil.height(x, z + 1.6) - soil.height(x, z - 1.6)) > 3
  // Right beside the rails. Things that pass close are what make it feel fast.
  for (let i = 0; i < 1900; i++) {
    const k = Math.floor(hash(i, 41) * (where.curtain - 20))
    if (i % 60 === 0) await breathe()
    if (inTunnel(k) || (k > where.lake && k < where.loopEnd)) continue
    const f = track[k],
      off = (hash(i, 42) < 0.5 ? -1 : 1) * (2.6 + hash(i, 43) * 9),
      x = f.p.x + f.right.x * off,
      z = f.p.z + f.right.z * off
    if (soil.height(x, z) < f.p.y - 1.2 && !steep(x, z)) put(x, z, 0.14 + hash(i, 44) ** 3 * 0.75, i)
  }
  // Fallen blocks on the slopes, and stones standing in the shallows.
  for (let i = 0, n = 0; i < 4000 && n < 330; i++) {
    const x = lerp(-75, 110, hash(i, 51)),
      z = lerp(20, -545, hash(i, 52)),
      away = nearestRail(x, z)
    if (i % 60 === 0) await breathe()
    if (away < 7.5 || away > 48 || rough(x / 20, z / 20 + 60) < 0.5) continue
    const y = soil.height(x, z)
    if (y > 44 || y < -1.2 || steep(x, z)) continue
    n++
    put(x, z, Math.min(away * 0.17, 0.7 + hash(i, 53) ** 2 * 3), i)
  }
  // Stone chimneys left standing along the drop and the canyon.
  for (let i = 0, n = 0; i < 900 && n < 26; i++) {
    const k = Math.round(lerp(where.drop, where.lake, hash(i, 61))),
      f = track[k],
      off = (hash(i, 62) < 0.5 ? -1 : 1) * (13 + hash(i, 63) * 20),
      x = f.p.x + f.right.x * off,
      z = f.p.z + f.right.z * off
    if (nearestRail(x, z) < 11.5) continue
    n++
    const s = 1.6 + hash(i, 64) * 1.5
    for (let part = 0, up = 0; part < 4; part++) {
      const y = soil.height(x, z),
        size = s * (1 - part * 0.12) * lerp(0.8, 1.2, hash(i, part + 70))
      list.push({ x: x + (hash(i, part + 80) - 0.5) * 0.5, y: y + up + size * 0.6, z, s: size, i: i + part * 7, tall: 1.15 })
      up += size * 1.45
    }
    soil.settle(x, z, s * 2.6, 0.6)
  }
  const paint = stony(new THREE.MeshStandardMaterial(), { maps, light }),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    turn = new THREE.Euler()
  return [0, 1, 2, 3, 4].flatMap(form => {
    const geo = boulder(form + 1, plenty ? 4 : 2)
    return planted(list.filter(r => r.i % 5 === form), part => {
      const mesh = new THREE.InstancedMesh(geo, paint, part.length)
      part.forEach(({ x, y, z, s, i, tall }, k) => {
        q.setFromEuler(turn.set((hash(i, 46) - 0.5) * 0.7, i, (hash(i, 47) - 0.5) * 0.7))
        mesh.setMatrixAt(k, m.compose(V(x, y, z), q, V(s * lerp(0.9, 1.35, hash(i, 48)), s * tall * lerp(0.7, 1.05, hash(i, 49)), s)))
      })
      mesh.castShadow = mesh.receiveShadow = true
      return mesh
    })
  })
}

// Dry grass beside the rails. Every fifth tuft carries the white plumes that kans grass has after the rains.
export async function grass(soil, light, plenty, breathe) {
  const tuft = plume => {
    const w = weave()
    for (let k = 0; k < (plume ? 11 : 17); k++) {
      const a = k * 2.4,
        out = V(Math.cos(a), 0, Math.sin(a)),
        side = V(-out.z, 0, out.x).multiplyScalar(0.012),
        tall = lerp(0.45, 0.95, hash(k, 3)) * (plume ? 1.5 : 1),
        lean = lerp(0.12, 0.5, hash(k, 4)) * tall,
        at = t => out.clone().multiplyScalar(0.05 + lean * t * t).add(V(0, tall * (t - 0.12 * t * t), 0)),
        n = out.clone().multiplyScalar(0.4).add(V(0, 0.9, 0)).normalize(),
        tone = t => [lerp(0.12, 0.95, t), lerp(0.05, 0.56, t), lerp(0.03, 0.2, t)]
      const rows = [0, 0.5].map(t => [-1, 1].map(s => w.vertex(at(t).addScaledVector(side, s * (1 - t * 0.4)), 0, 0, n, tone(t))))
      const tip = w.vertex(at(1), 0, 0, n, tone(1))
      const [[a0, b0], [a1, b1]] = rows
      w.face(a0, b0, a1, b0, b1, a1, a1, b1, tip)
      if (plume && k < 5)
        for (let j = 0; j < 2; j++) {
          const wide = (j ? out.clone() : side.clone().normalize()).multiplyScalar(0.028),
            ivory = [1.05, 0.86, 0.62],
            c = [w.vertex(at(0.82), 0, 0, n, ivory), w.vertex(at(1).add(wide), 0, 0, n, ivory), w.vertex(at(1).sub(wide), 0, 0, n, ivory), w.vertex(at(1.28), 0, 0, n, ivory)]
          w.face(c[0], c[1], c[2], c[2], c[1], c[3])
        }
    }
    return w.done()
  }
  const spots = []
  for (let i = 0; i < (plenty ? 15000 : 5000); i++) {
    const k = Math.floor(hash(i, 91) * (where.curtain - 6))
    if (i % 60 === 0) await breathe()
    if (inTunnel(k) || (k > where.lake + 20 && k < where.loopEnd)) continue
    const f = track[k],
      off = (hash(i, 92) < 0.5 ? -1 : 1) * (1.7 + hash(i, 93) ** 1.5 * 17),
      x = f.p.x + f.right.x * off + (hash(i, 94) - 0.5) * 3,
      z = f.p.z + f.right.z * off + (hash(i, 95) - 0.5) * 3
    if (rough(x / 7 + 3, z / 7) < 0.44) continue
    const y = soil.height(x, z)
    if (y < 0.7 || y > 40 || y > f.p.y - 0.9 || Math.abs(soil.height(x + 0.8, z) - y) > 0.8) continue
    spots.push({ x, y: y - 0.05, z, i, s: 0.6 + hash(i, 96) * 0.9 })
  }
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  paint.onBeforeCompile = s => {
    s.uniforms.uTime = light.uTime
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      float gust = sin(uTime * 1.6 + root.x * .16 + root.z * .2) + .5 * sin(uTime * 3.7 + root.x);
      transformed.xz += vec2(.16, .07) * gust * position.y * position.y;`,
    )
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;')
  }
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    tint = new THREE.Color()
  return [false, true].flatMap(plume => {
    const geo = tuft(plume)
    return planted(spots.filter(t => (t.i % 5 === 0) === plume), list => {
      const mesh = new THREE.InstancedMesh(geo, paint, list.length)
      list.forEach(({ x, y, z, i, s }, k) => {
        mesh.setMatrixAt(k, m.compose(V(x, y, z), q.setFromAxisAngle(UP, i), V(s, s, s)))
        mesh.setColorAt(k, tint.setRGB(1, lerp(0.62, 1, hash(i, 97)), lerp(0.5, 1, hash(i, 98))).multiplyScalar(lerp(0.6, 1.1, hash(i, 99))))
      })
      mesh.receiveShadow = true
      return mesh
    })
  })
}

// Finds the tallest cliff on the far shore of the lake and sends water over it.
export function waterfall(soil, light) {
  let best = { rise: 0 }
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    const way = V(Math.cos(a), 0, Math.sin(a)),
      at = r => LAKE.clone().addScaledVector(way, r)
    let shore = 40
    while (shore < 85 && soil.height(at(shore).x, at(shore).z) < 0) shore++
    const lip = at(shore + 13),
      rise = soil.height(lip.x, lip.z)
    if (nearestRail(lip.x, lip.z) > 15 && nearestRail(at(shore).x, at(shore).z) > 13 && rise > best.rise && way.z < 0.35) best = { rise, way, shore, at }
  }
  const { way, shore, at } = best,
    side = V(-way.z, 0, way.x),
    w = weave(),
    rows = 30
  let top = 0
  for (let i = 0; i <= rows; i++) {
    const back = lerp(-1.5, 15, i / rows),
      p = at(shore + back)
    p.y = Math.max(top, soil.height(p.x, p.z) + 0.5, 0.05)
    top = p.y
    // Water leaves the rock, so it stays in front of the cliff instead of following each ledge.
    const spread = lerp(3.4, 1.9, i / rows)
    for (let j = 0; j <= 6; j++) w.vertex(p.clone().addScaledVector(side, (j / 3 - 1) * spread).addScaledVector(way, -0.6), j / 6, i / rows, V(0, 1, 0), p.y)
    if (i) for (let j = 0; j < 6; j++) {
      const k = i * 7 + j
      w.face(k - 7, k, k - 6, k - 6, k, k + 1)
    }
  }
  const falls = new THREE.Mesh(
    w.done(),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: light,
      vertexShader: 'attribute vec3 color; varying vec2 vUv; varying float vHigh; void main() { vUv = uv; vHigh = color.r; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime, uDawn; varying vec2 vUv; varying float vHigh;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        void main() {
          float drop = vHigh * .34 + uTime * 2.6;
          float thread = n(vec2(vUv.x * 26., drop)) * .55 + n(vec2(vUv.x * 60. + 7., drop * 1.7)) * .45;
          float side = smoothstep(0., .22, vUv.x + (n(vec2(drop * .8, 3.)) - .5) * .2) * smoothstep(1., .78, vUv.x + (n(vec2(drop * .8, 9.)) - .5) * .2);
          vec3 c = mix(vec3(.2, .12, .1), vec3(.95, .82, .68), smoothstep(.3, .8, thread)) * mix(.62, 1.1, uDawn);
          gl_FragColor = vec4(c, side * smoothstep(.22, .55, thread) * .92);
          #include <colorspace_fragment>
        }`,
    }),
  )
  const foot = at(shore - 1.5),
    spray = liveBulbs(
      Array.from({ length: 130 }, () => foot.clone().addScaledVector(side, (Math.random() - 0.5) * 9).addScaledVector(way, (Math.random() - 0.7) * 5)),
      5.5,
      '#4a352c',
      light,
      'float t = fract(uTime * (.16 + rnd * .16) + rnd * 9.); at.y = .2 + t * (3. + rnd * 7.); at.x += sin(rnd * 40.) * t * 3.; size *= .5 + t * 1.6; on = sin(t * 3.14) * .5;',
    )
  return { parts: [falls, spray], at: foot }
}

// A flock that crosses the sky once the sun is up.
export function birds(light) {
  const w = weave(),
    n = V(0, 1, 0)
  for (const s of [-1, 1]) {
    const p = [V(0, 0, -0.35), V(0, 0, 0.3), V(s * 0.75, 0, -0.12), V(s * 0.7, 0, 0.2), V(s * 1.6, 0, 0.32)].map(v => w.vertex(v, Math.abs(v.x), 0, n, 1))
    w.face(p[0], p[2], p[1], p[1], p[2], p[3], p[2], p[4], p[3])
  }
  const count = 46,
    flock = new THREE.InstancedMesh(
      w.done(),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: light,
        vertexShader: `uniform float uTime; varying float vLit;
          void main() {
            vec3 root = instanceMatrix[3].xyz, p = position;
            float beat = uTime * (7. + fract(root.x * 3.1) * 2.) + root.z * 2., glide = smoothstep(-.2, .4, sin(uTime * .7 + root.x));
            float flap = sin(beat - uv.x * .9) * glide;
            p.y += flap * uv.x * .62; p.x *= 1. - abs(flap) * .14;
            float way = fract(uTime * .011 + .1) * 330.;
            vec3 at = vec3(root.x + 118. - way * .72, root.y + sin(uTime * .8 + root.x) * 1.3, root.z - 470. - way * .5);
            float a = .96; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
            vLit = .5 + .5 * flap;
            gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.); }`,
        fragmentShader: 'uniform float uDawn; varying float vLit; void main() { gl_FragColor = vec4(mix(vec3(.1, .015, .02), vec3(.3, .09, .05), vLit), smoothstep(.3, .8, uDawn)); }',
      }),
      count,
    ),
    m = new THREE.Matrix4()
  // Two loose arms behind one leader.
  for (let k = 0; k < count; k++) {
    const arm = k % 2 ? 1 : -1,
      row = Math.ceil(k / 2)
    flock.setMatrixAt(k, m.makeTranslation(row * 1.9 + arm * row * 0.9 + hash(k, 1) * 2, 50 + hash(k, 2) * 5, row * 1.4 - arm * row * 1.5 + hash(k, 3) * 2))
  }
  flock.frustumCulled = false
  return flock
}

// Banks of mist lying in the hollows, drifting slowly.
export function mist(soil, light) {
  const spots = []
  for (let i = 0; i < 700 && spots.length < 90; i++) {
    const x = lerp(-90, 110, hash(i, 111)),
      z = lerp(-150, -560, hash(i, 112)),
      y = soil.height(x, z)
    if (y < 9 && nearestRail(x, z) > 16) spots.push(V(x, Math.max(y, 0) + 2.5 + hash(i, 113) * 3, z))
  }
  const geo = new THREE.BufferGeometry().setFromPoints(spots),
    paint = new THREE.PointsMaterial({ color: '#8d5a50', size: 34, map: dot(), transparent: true, opacity: 0.11, depthWrite: false })
  paint.onBeforeCompile = s => {
    s.uniforms.uTime = light.uTime
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += sin(uTime * .07 + position.z) * 9.; transformed.z += cos(uTime * .05 + position.x) * 6.;')
  }
  return new THREE.Points(geo, paint)
}
