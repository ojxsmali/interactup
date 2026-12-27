import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bulbs, CREAM, GOLD, lettering, liveBulbs, V } from './glow.js'
import { ground } from './land.js'
import { guests } from './people.js'
import { column } from './theatre.js'
import { track, where } from './track.js'


export function rails() {
  const steel = color => new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.7 })
  const tube = (side, drop, r, color) =>
    new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          track.filter((_, i) => i % 5 === 0).map(f => f.p.clone().addScaledVector(f.right, side).addScaledVector(f.up, -drop)),
        ),
        1500,
        r,
        6,
      ),
      steel(color),
    )
  const count = Math.floor(track.length / 5),
    ties = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.1, 0.22), new THREE.MeshStandardMaterial({ color: '#b7a079', roughness: 0.6 }), count),
    m = new THREE.Matrix4(),
    one = V(1, 1, 1)
  for (let i = 0; i < count; i++) {
    const f = track[i * 5]
    ties.setMatrixAt(i, m.compose(f.p.clone().addScaledVector(f.up, -0.12), f.turn, one))
  }
  const lights = bulbs(
    track.filter((_, i) => i % 9 === 0).flatMap(f => [-0.95, 0.95].map(s => f.p.clone().addScaledVector(f.right, s))),
    0.5,
  )
  // The chain that drags you up the hill. It runs, so you can see what is pulling.
  const chain = new THREE.InstancedMesh(new THREE.TorusGeometry(0.075, 0.022, 6, 12).scale(1, 1, 1.9), new THREE.MeshStandardMaterial({ color: '#6b5a4a', roughness: 0.35, metalness: 0.9 }), 620)
  const pull = time => {
    if (!chain.visible) return
    for (let k = 0; k < chain.count; k++) {
      const s = 24 + (((k + ((time * 4) % 2)) / chain.count) * (where.crest - 24)),
        f = track[Math.floor(s)],
        link = V(0, 0, 0).lerpVectors(f.p, track[Math.floor(s) + 1].p, s % 1).addScaledVector(f.up, -0.02)
      chain.setMatrixAt(k, m.compose(link, twist.setFromAxisAngle(ALONG, k % 2 ? 0.785 : -0.785).premultiply(f.turn), one))
    }
    chain.instanceMatrix.needsUpdate = true
  }
  const twist = new THREE.Quaternion(),
    ALONG = V(0, 0, 1)
  chain.frustumCulled = false
  pull(0)
  // Clamps where the rails meet the sleepers, and a walkway with a handrail beside the climb.
  const clamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.14, 0.16), new THREE.MeshStandardMaterial({ color: '#7a4c22', roughness: 0.4, metalness: 0.7 }), count * 2)
  for (let i = 0; i < count; i++)
    for (const s of [0, 1]) {
      const f = track[i * 5]
      clamps.setMatrixAt(i * 2 + s, m.compose(f.p.clone().addScaledVector(f.right, s ? 0.7 : -0.7).addScaledVector(f.up, -0.06), f.turn, one))
    }
  const walk = [],
    railing = []
  for (let i = where.lift; i < where.crest - 12; i += 6) {
    const f = track[i],
      at = f.p.clone().addScaledVector(f.right, 1.62).addScaledVector(f.up, -0.22)
    walk.push(new THREE.BoxGeometry(0.72, 0.05, 0.92).applyQuaternion(f.turn).translate(at.x, at.y, at.z))
    if (i % 12 < 6) railing.push(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 6).translate(at.x + f.right.x * 0.33, at.y + 0.5, at.z + f.right.z * 0.33))
  }
  const hand = [0.52, 1.02].map(up => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(track.slice(where.lift, where.crest - 12).filter((_, i) => i % 10 === 0).map(f => f.p.clone().addScaledVector(f.right, 1.95).add(V(0, up - 0.22, 0)))), 260, 0.024, 6))
  const steelwork = [new THREE.Mesh(mergeGeometries(walk), new THREE.MeshStandardMaterial({ color: '#6b4a30', roughness: 0.8 })), new THREE.Mesh(mergeGeometries([...railing, ...hand]), steel('#b98a48'))]
  const parts = [tube(-0.7, 0, 0.09, '#dfb468'), tube(0.7, 0, 0.09, '#dfb468'), tube(0, 0.5, 0.2, '#5a0f20'), ties, clamps, ...steelwork]
  for (const part of parts) part.castShadow = part.receiveShadow = true
  return { parts: [...parts, chain, lights], pull, chain }
}

// A lit arch over the track. Its posts go down into whatever ground is below.
export function gate(i, text) {
  const { p, ahead } = track[i],
    g = new THREE.Group(),
    way = V(ahead.x, 0, ahead.z).normalize(),
    side = way.clone().cross(V(0, 1, 0)),
    spots = [],
    gold = []
  // Readable from both sides, because the ride photo looks back at it.
  const face = new THREE.PlaneGeometry(9.6, 2.4)
  const board = new THREE.Mesh(
    mergeGeometries([face, face.clone().rotateY(Math.PI).translate(0, 0, -0.05)]),
    new THREE.MeshBasicMaterial({ map: lettering(text, { board: true }) }),
  )
  board.position.y = 6.6
  g.add(board)
  for (const s of [-1, 1]) {
    const foot = p.clone().addScaledVector(side, s * 4.8),
      down = Math.min(-2, ground(foot.x, foot.z) - p.y - 1)
    gold.push(
      column(6.4 - down, 0.26).translate(s * 5.05, (6.4 + down) / 2, 0),
      new THREE.SphereGeometry(0.3, 18, 12).translate(s * 5.05, 8.05, 0),
      new THREE.ConeGeometry(0.09, 0.6, 10).translate(s * 5.05, 8.55, 0),
      // A bracket that curls from the post to the board.
      new THREE.TorusGeometry(0.62, 0.055, 8, 26, 4.4).rotateZ(s > 0 ? 2.4 : -0.6).translate(s * 4.2, 4.72, 0),
    )
    for (let y = Math.max(down + 1, -14); y < 6.2; y += 0.75) spots.push(V(s * 5.05, y, 0.36))
  }
  // The frame, with a crest of leaves on top.
  for (const y of [5.3, 7.9]) gold.push(new THREE.BoxGeometry(10.1, 0.16, 0.36).translate(0, y, 0))
  for (let k = 0; k < 9; k++) {
    const a = (k / 8 - 0.5) * 2.5
    gold.push(new THREE.SphereGeometry(1, 12, 8).scale(0.1, 0.42 - Math.abs(a) * 0.1, 0.07).translate(0, 0.42, 0).rotateZ(-a).translate(0, 8.02, 0))
  }
  for (const s of [-1, 1]) gold.push(new THREE.TorusGeometry(0.34, 0.05, 8, 26, 4.9).rotateZ(s > 0 ? 0.9 : -2.7).translate(s * 1.15, 8.3, 0))
  const frame = new THREE.Mesh(mergeGeometries(gold.map(o => o.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#b17f3c', roughness: 0.36, metalness: 0.8 }))
  frame.castShadow = true
  g.add(frame)
  for (let k = -6; k <= 6; k++) spots.push(V(k * 0.78, 7.95, 0.2), V(k * 0.78, 5.25, 0.2))
  g.add(bulbs(spots, 0.75))
  g.position.copy(p)
  g.lookAt(p.clone().sub(way))
  return g
}

// What people throw at you: [where, metres to the right, metres up, words, size]. They pop up as you get close.
const span = where.loopEnd - where.loop
const SHOUTS = [
  [where.drop + 70, -4.6, 2.6, 'I disagree!'],
  [where.drop + 140, 4.6, 3, 'Says who?'],
  [where.canyon + 10, -4.4, 2.6, 'Prove it.'],
  [where.bend + 5, 4.4, 2.8, "That's not true!"],
  ...['Why you?', 'Really?', 'And then?', 'Since when?', 'Are you sure?', 'Last question!'].map((text, k) => [
    Math.round(where.loop + span * (0.08 + k * 0.155)),
    k % 2 ? 2.7 : -2.7,
    0.5,
    text,
    0.6,
  ]),
  [where.hop - 20, -4.8, 2.6, 'Ha ha!'],
  [where.dip - 20, 4.8, 3, 'Ha ha ha!'],
  [where.hop2 + 10, -4.8, 3, 'Encore!'],
]
const DOUBTS = SHOUTS.length - 3 // the last three are friendly, so those stay whole
// Hit a doubt and it breaks into the pieces it is made of.
const SHARDS = `
  attribute vec3 heart; attribute float rnd; uniform float uBroken, uHot; varying float vGone;
  mat2 roll(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }`
export function shouts() {
  const pieces = new THREE.PlaneGeometry(8, 2, 18, 5).toNonIndexed(),
    p = pieces.attributes.position,
    heart = new Float32Array(p.count * 3),
    rnd = new Float32Array(p.count)
  for (let i = 0; i < p.count; i += 3) {
    const mid = [0, 1, 2].map(k => (p.array[i * 3 + k] + p.array[i * 3 + 3 + k] + p.array[i * 3 + 6 + k]) / 3),
      any = Math.random()
    for (let k = 0; k < 3; k++) {
      heart.set(mid, (i + k) * 3)
      rnd[i + k] = any
    }
  }
  pieces.setAttribute('heart', new THREE.BufferAttribute(heart, 3))
  pieces.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1))
  const signs = SHOUTS.map(([i, side, height, text, size = 1]) => {
    const f = track[i],
      uniforms = { uBroken: { value: 0 }, uHot: { value: 0 } },
      paint = new THREE.MeshBasicMaterial({ map: lettering(text, { weight: 800, color: '#ffe2a6', size: 150 }), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }),
      sign = new THREE.Mesh(pieces, paint)
    paint.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SHARDS}`).replace(
        '#include <begin_vertex>',
        `vec3 transformed = position - heart;
        float t = uBroken, r = rnd * 6.28;
        transformed.xy = roll(t * (rnd - .5) * 16.) * transformed.xy; transformed.xz = roll(t * (4. + rnd * 9.)) * transformed.xz;
        vec3 out3 = vec3(heart.x * .5 + cos(r) * 1.6, heart.y * 1.4 + sin(r * 3.) * 1.4 + 1.2, 1.5 + rnd * 4.);
        transformed = transformed * (1. - t * .35) + heart + out3 * (1. - exp(-t * 3.4)) * 1.5; transformed.y -= t * t * 4.5;
        vGone = smoothstep(1., .45, t);`,
      )
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBroken, uHot; varying float vGone;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vGone; diffuseColor.rgb *= 1. + uHot * .5 + smoothstep(.35, 0., uBroken) * step(.0001, uBroken) * 1.6;')
    }
    sign.quaternion.copy(f.turn)
    return { sign, i, side, height, size, uniforms, wide: Math.min(4, text.length * 0.3 + 0.6) }
  })
  const corner = V(0, 0, 0)
  return {
    signs: signs.map(s => s.sign),
    count: DOUBTS,
    broken: () => signs.filter(s => s.uniforms.uBroken.value).length,
    // Which one is under the pointer? x and y run from -1 to 1. `slack` makes small ones easier to hit.
    under(x, y, camera, slack = 0.05) {
      return signs.slice(0, DOUBTS).find(({ sign, uniforms, wide }) => {
        if (!sign.visible || uniforms.uBroken.value) return false
        const at = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => corner.set(a * wide, b * 0.85, 0).applyMatrix4(sign.matrixWorld).project(camera).clone())
        if (at.some(c => c.z > 1)) return false
        const [xs, ys] = [at.map(c => c.x), at.map(c => c.y)]
        return x > Math.min(...xs) - slack && x < Math.max(...xs) + slack && y > Math.min(...ys) - slack && y < Math.max(...ys) + slack
      })
    },
    smash: it => (it.uniforms.uBroken.value = 0.001),
    // On a narrow screen `reach` pulls them in towards the track, so you can read the whole word.
    tick(now, dt, hot, reach) {
      for (const it of signs) {
        const { sign, i, side, height, size, uniforms } = it,
          t = THREE.MathUtils.clamp((now - i + 150) / 45, 0, 1),
          pop = t === 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(t * 11)
        if (uniforms.uBroken.value) uniforms.uBroken.value += dt * 0.95
        // Ride back up past one and it is whole again.
        if (now < i - 200) uniforms.uBroken.value = 0
        uniforms.uHot.value += ((it === hot ? 1 : 0) - uniforms.uHot.value) * Math.min(1, dt * 12)
        sign.visible = t > 0 && now < i + 4 && uniforms.uBroken.value < 1
        sign.scale.setScalar(Math.max(0.001, pop * size * reach * (1 + uniforms.uHot.value * 0.12)))
        sign.position.copy(track[i].p).addScaledVector(track[i].right, side * reach).addScaledVector(track[i].up, height)
      }
    },
  }
}

// Press cameras going off all round the loop.
export function flashes(light) {
  const spots = []
  for (let k = 0; k < 130; k++) {
    const f = track[Math.round(where.loop + span * Math.random())],
      a = Math.random() * 6.28,
      r = 5 + Math.random() * 7
    spots.push(f.p.clone().addScaledVector(f.right, Math.cos(a) * r).add(V(0, Math.sin(a) * r * 0.5, 0)))
  }
  return liveBulbs(spots, 5, CREAM, light, 'on = pow(max(0., 1. - fract(uTime * .55 + rnd * 17.) * 9.), 2.) * (1. - uDawn);')
}

export function fireworks() {
  const spots = [
    [-52, 62, -330],
    [88, 66, -300],
    [-60, 58, -230],
    [40, 74, -390],
    [-52, 48, -640],
    [54, 52, -650],
    [0, 66, -690],
  ]
  const bursts = spots.map(([x, y, z], i) => {
    const rays = Array.from({ length: 190 }, (_, k) => {
      const h = 1 - (2 * (k + 0.5)) / 190,
        a = k * 2.39996
      return V(Math.cos(a) * Math.sqrt(1 - h * h), h, Math.sin(a) * Math.sqrt(1 - h * h))
    })
    const burst = bulbs(rays, 2.2, i % 2 ? CREAM : GOLD)
    burst.material.fog = false
    burst.position.set(x, y, z)
    return burst
  })
  // Three more that go off where you point.
  const thrown = Array.from({ length: 3 }, (_, i) => {
    const burst = bulbs(bursts[0].geometry, 2.6, i % 2 ? '#ff9a4a' : CREAM)
    burst.material.fog = false
    burst.visible = false
    return { burst, born: -9, y: 0 }
  })
  let next = 0,
    clock = 0
  return {
    bursts: [...bursts, ...thrown.map(t => t.burst)],
    launch(at) {
      const it = thrown[next++ % thrown.length]
      it.burst.position.copy(at)
      Object.assign(it, { born: clock, y: at.y })
    },
    tick(time) {
      clock = time
      for (const { burst, born, y } of thrown) {
        const age = (time - born) / 2.1
        burst.visible = age < 1
        burst.scale.setScalar(1 + 17 * (1 - (1 - Math.min(1, age)) ** 4))
        burst.position.y = y - age * age * 5
        burst.material.opacity = Math.max(0, 1 - age * 1.1)
      }
      bursts.forEach((b, i) => {
        const age = (time / 3.2 + i * 0.37) % 1
        b.scale.setScalar(1 + 20 * (1 - (1 - age) ** 3))
        b.position.y = spots[i][1] - age * age * 7
        b.material.opacity = Math.max(0, 1 - age * 1.25)
      })
    },
  }
}

// A tent: a roof that sags between its poles, a valance, cloth walls with an open door, and a flag.
function tent(r) {
  const roof = [],
    walls = [],
    poles = [],
    n = 12
  const top = new THREE.LatheGeometry([[0.02, 1], [0.12, 0.8], [0.34, 0.5], [0.66, 0.2], [1, 0]].map(([x, y]) => new THREE.Vector2(x * r, y * r * 0.95)).reverse(), n * 4),
    p = top.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      a = Math.atan2(z, x),
      // Pulled tight along the ropes, loose in between.
      sag = (Math.abs(Math.sin((a * n) / 2)) * 0.07 * Math.hypot(x, z)) / r
    p.setXYZ(i, x * (1 - sag * 0.9), p.getY(i) - sag * r * 0.5, z * (1 - sag * 0.9))
  }
  top.computeVertexNormals()
  roof.push(top.translate(0, 3, 0))
  roof.push(new THREE.CylinderGeometry(r * 1.005, r * 1.03, 0.46, n * 4, 1, true).translate(0, 2.8, 0))
  const wall = new THREE.CylinderGeometry(r * 0.94, r * 0.97, 3, 96, 1, true, 0.24, Math.PI * 2 - 0.48),
    w = wall.attributes.position
  for (let i = 0; i < w.count; i++) {
    const a = Math.atan2(w.getZ(i), w.getX(i)),
      k = 1 + Math.sin(a * 36) * 0.018
    w.setX(i, w.getX(i) * k).setZ(i, w.getZ(i) * k)
  }
  wall.computeVertexNormals()
  walls.push(wall.translate(0, 1.4, 0))
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2,
      rope = new THREE.CylinderGeometry(0.018, 0.018, 3.6, 4).rotateX(-0.62).translate(0, 1.45, r + 1.02).rotateY(a)
    poles.push(rope, new THREE.CylinderGeometry(0.05, 0.05, 3, 6).translate(Math.sin(a) * r, 1.45, Math.cos(a) * r))
  }
  poles.push(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6).translate(0, 3 + r * 0.95 + 0.7, 0), new THREE.SphereGeometry(0.13, 10, 8).translate(0, 3 + r * 0.95 + 1.55, 0))
  return { roof: mergeGeometries(roof), walls: mergeGeometries(walls), poles: mergeGeometries(poles), top: 3 + r * 0.95 + 1.25 }
}

export function fair(light) {
  const g = new THREE.Group(),
    spots = [],
    flags = [],
    tint = ['#8a1420', '#c9ad7c', '#5e1410', '#a87c3e'],
    gold = new THREE.MeshStandardMaterial({ color: '#b98a48', roughness: 0.45, metalness: 0.6 })
  const cloth = tint.map((color, i) => [0.16, 0.32].map(shine => new THREE.MeshStandardMaterial({ color: shine > 0.2 ? tint[(i + 1) % 4] : color, emissive: color, emissiveIntensity: shine, roughness: 0.9, side: THREE.DoubleSide })))
  const sizes = [3.4, 4.2, 5, 5.8].map(tent)
  for (let i = 0; i < 26; i++) {
    const x = (i % 2 ? 1 : -1) * (15 + ((i * 47) % 40)),
      z = -548 - ((i * 23) % 62),
      k = (i * 13) % 4,
      r = 3.4 + k * 0.8,
      y = ground(x, z),
      { roof, walls, poles, top } = sizes[k],
      turn = Math.atan2(-x, 6 - (i % 3) * 5)
    for (const [geo, paint] of [[roof, cloth[i % 4][0]], [walls, cloth[i % 4][1]], [poles, gold]]) {
      const part = new THREE.Mesh(geo, paint)
      part.position.set(x, y, z)
      part.rotation.y = turn
      part.castShadow = part.receiveShadow = true
      g.add(part)
    }
    flags.push(V(x, y + top, z))
    for (let j = 0; j < 24; j++) {
      const a = (j / 24) * Math.PI * 2
      spots.push(V(x + Math.cos(a) * r * 1.03, y + 2.58, z + Math.sin(a) * r * 1.03))
    }
    // The lamp inside, seen through the door.
    spots.push(V(x, y + 1.9, z))
  }
  // Flags that move in the wind.
  const flag = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 0.7, 14, 1).translate(0.85, 0, 0), new THREE.MeshLambertMaterial({ color: '#a3182e', side: THREE.DoubleSide }), flags.length)
  flag.material.onBeforeCompile = s => {
    s.uniforms.uTime = light.uTime
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y *= 1. - position.x * .52; transformed.z += sin(position.x * 5. - uTime * 7. + instanceMatrix[3].x) * .16 * position.x;')
  }
  flags.forEach((at, k) => flag.setMatrixAt(k, new THREE.Matrix4().makeRotationY(0.5).setPosition(at)))
  g.add(flag)

  // The big wheel: two rims, spokes, and cabins that hang level while it turns.
  const R = 19,
    rim = [],
    frame = [],
    wheel = new THREE.Group()
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2
    rim.push(V(Math.cos(a) * R, Math.sin(a) * R, 1.1), V(Math.cos(a) * R, Math.sin(a) * R, -1.1))
    if (i % 9 === 0) for (let r = 2; r < R; r += 1.5) rim.push(V(Math.cos(a) * r, Math.sin(a) * r, 0))
  }
  for (const z of [-1.1, 1.1]) for (const r of [R, R * 0.62]) frame.push(new THREE.TorusGeometry(r, 0.13, 6, 90).translate(0, 0, z))
  for (let k = 0; k < 20; k++) for (const z of [-1, 1]) frame.push(new THREE.CylinderGeometry(0.06, 0.06, R, 5).translate(0, R / 2, 0).rotateX(z * 0.058).rotateZ((k / 20) * Math.PI * 2))
  for (let k = 0; k < 40; k++) frame.push(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5).rotateX(Math.PI / 2).translate(0, R, 0).rotateZ((k / 40) * Math.PI * 2))
  frame.push(new THREE.CylinderGeometry(1, 1, 3.4, 20).rotateX(Math.PI / 2))
  wheel.add(bulbs(rim, 1.2), new THREE.Mesh(mergeGeometries(frame), gold))
  const cabin = mergeGeometries([
      new THREE.CylinderGeometry(0.95, 0.75, 0.8, 14).translate(0, -1.55, 0),
      new THREE.ConeGeometry(1.15, 0.75, 14).translate(0, -0.05, 0),
      ...[0, 1, 2, 3].map(k => new THREE.CylinderGeometry(0.04, 0.04, 1, 5).translate(Math.cos(k * 1.57) * 0.86, -0.8, Math.sin(k * 1.57) * 0.86)),
    ]),
    cabins = Array.from({ length: 16 }, (_, k) => {
      const c = new THREE.Mesh(cabin, cloth[k % 4][0])
      c.position.set(Math.cos((k / 16) * Math.PI * 2) * R, Math.sin((k / 16) * Math.PI * 2) * R, 0)
      wheel.add(c)
      return c
    })
  const base = ground(-48, -575)
  wheel.position.set(-48, base + R + 2.6, -575)
  wheel.rotation.y = 0.6
  for (const s of [-1, 1])
    for (const z of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, R + 5, 8).translate(0, -(R + 5) / 2, 0), gold)
      leg.position.copy(wheel.position)
      leg.rotation.set(z * 0.13, 0.6, s * 0.36, 'YXZ')
      g.add(leg)
    }
  g.add(wheel, bulbs(spots, 0.9))
  return {
    group: g,
    turn(dt) {
      wheel.rotation.z += dt * 0.12
      for (const c of cabins) c.rotation.z = -wheel.rotation.z
    },
  }
}

// The last run: a carpet under the rails, velvet ropes on both sides, and people who came to see you.
export function welcome(light, plenty) {
  const from = where.fair + 46,
    to = where.curtain - 26,
    posts = [],
    cloth = [],
    at = (i, side, up = 0) => {
      const { p } = track[Math.round(i)],
        x = p.x + side
      return V(x, ground(x, p.z) + up, p.z)
    }
  for (const s of [-1, 1])
    for (let i = from, last; i <= to; i += 11) {
      const foot = at(i, s * 3.5)
      posts.push(
        new THREE.CylinderGeometry(0.035, 0.035, 1.05, 10).translate(foot.x, foot.y + 0.52, foot.z),
        new THREE.CylinderGeometry(0.17, 0.2, 0.07, 20).translate(foot.x, foot.y + 0.03, foot.z),
        new THREE.SphereGeometry(0.075, 14, 10).translate(foot.x, foot.y + 1.1, foot.z),
      )
      const hook = foot.clone().add(V(0, 0.95, 0))
      if (last) cloth.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(last, last.clone().lerp(hook, 0.5).add(V(0, -0.75, 0)), hook), 14, 0.045, 8))
      last = hook
    }
  const carpet = new THREE.PlaneGeometry(5.2, 1, 12, 90),
    p = carpet.attributes.position
  for (let i = 0; i < p.count; i++) {
    const spot = at(from + (to + 14 - from) * (0.5 - p.getY(i)), p.getX(i), 0.14)
    p.setXYZ(i, spot.x, spot.y, spot.z)
  }
  carpet.computeVertexNormals()
  const pile = new THREE.MeshLambertMaterial({ color: '#7a0f22', side: THREE.DoubleSide })
  pile.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRug;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRug = uv;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRug;')
      .replace('#include <color_fragment>', 'float edge = abs(vRug.x - .5) * 2.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .3, .1), step(.86, edge) * step(edge, .92) + step(.95, edge)); diffuseColor.rgb *= .85 + .15 * step(.5, fract(vRug.y * 420.));')
  }
  const spots = []
  for (const s of [-1, 1])
    for (let row = 0; row < (plenty ? 3 : 2); row++)
      for (let i = from + row * 2; i < to; i += 3.6) {
        const spot = at(i, s * (4.5 + row * 1.05 + Math.random() * 0.4), 0.02)
        spots.push({ at: spot, towards: track[Math.max(0, Math.round(i) - 40)].p })
      }
  const people = guests(spots, light.uTime, { near: plenty }),
    ropes = new THREE.Mesh(mergeGeometries(cloth), new THREE.MeshLambertMaterial({ color: '#8d1228' })),
    metal = new THREE.Mesh(mergeGeometries(posts), new THREE.MeshStandardMaterial({ color: '#d8a956', roughness: 0.25, metalness: 0.95 })),
    rug = new THREE.Mesh(carpet, pile)
  people.castShadow = plenty
  for (const m of [people, ropes, metal, rug]) m.receiveShadow = plenty
  ropes.castShadow = metal.castShadow = plenty
  return { parts: [people, ropes, metal, rug], people }
}
