import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CROWD } from './stats.js'

const CLOTH = ['#cbbfac', '#a98f66', '#4e0c1b', '#651526', '#22100f', '#8a6530', '#2f1219', '#b8a98f']
const SKIN = ['#8d5a3b', '#a86f48', '#6f4329', '#c08a5e']
const HAIR = ['#1c1310', '#2a1a12', '#1c1310', '#120d0c', '#3a2417', '#1c1310']
const ARC = 2.6
// Hem, waist, shoulder and neck of the robe everyone wears.
const GOWN = [
  [0.34, 0],
  [0.27, 0.42],
  [0.25, 0.72],
  [0.285, 0.9],
  [0.24, 1.02],
  [0.09, 1.1],
  [0.075, 1.2],
].map(p => new THREE.Vector2(...p))

function figure(near) {
  const part = (geo, id, x = 0, y = 0) => {
    geo.translate(x, y, 0)
    geo.setAttribute(
      'part',
      new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(id), 1),
    )
    return geo
  }
  const arm = () => new THREE.CapsuleGeometry(0.066, 0.46, near ? 2 : 1, near ? 5 : 3).translate(0, -0.26, 0)
  return mergeGeometries([
    part(new THREE.LatheGeometry(GOWN, near ? 20 : 7), 0),
    part(new THREE.SphereGeometry(0.185, near ? 20 : 6, near ? 14 : 5).scale(1, 1.18, 1), 1, 0, 1.36),
    part(
      new THREE.SphereGeometry(0.205, near ? 20 : 6, near ? 8 : 3, 0, Math.PI * 2, 0, Math.PI * 0.5)
        .scale(1, 1.16, 1)
        .rotateX(-0.55),
      4,
      0,
      1.385,
    ),
    part(new THREE.SphereGeometry(0.024, near ? 10 : 4, near ? 8 : 2).translate(0, 0, 0.172), 5, -0.07, 1.37),
    part(new THREE.SphereGeometry(0.024, near ? 10 : 4, near ? 8 : 2).translate(0, 0, 0.172), 5, 0.07, 1.37),
    // Everyone near the stage has been smiling all along. You only see it once the light reaches them.
    ...(near
      ? [
          part(
            new THREE.TorusGeometry(0.058, 0.009, 5, 12, Math.PI * 0.8)
              .rotateZ(Math.PI * 1.1)
              .translate(0, 0, 0.17),
            6,
            0,
            1.325,
          ),
        ]
      : []),
    part(arm(), 2),
    part(arm(), 3),
  ])
}

// Light spreads outwards from the one kind face, so the crowd and the steps share this.
const LIGHT = `uniform float uRadius, uHeroOn; uniform vec3 uHero;
  float reach(vec2 at) { return 1. - smoothstep(uRadius - 9., uRadius, distance(at, uHero.xz)); }`

export function crowd(uniforms) {
  const mat = new THREE.MeshLambertMaterial()
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float part; attribute vec3 cloth; attribute vec3 skin; attribute vec3 hair; attribute vec3 seat; attribute float rank; attribute float rnd;
        uniform float uTime, uFront, uVoice, uMotion, uWave; uniform vec2 uPointer; uniform float uPointerOn, uBeat, uCopy; uniform vec2 uArms[24];
        varying vec3 vTint; varying vec3 vEye; varying float vLit;
        ${LIGHT}
        float isHero() { return step(distance(seat.xz, uHero.xz), .1); }
        float stand() {
          float s = smoothstep(rank, rank + .015, uFront);
          float near = 1. - smoothstep(1.5, 5.5, distance(seat.xz, uPointer));
          float ring = 1. - smoothstep(0., 3.5, abs(length(seat.xz) - uWave));
          return clamp(max(max(s, isHero() * uHeroOn), max(near * uPointerOn, ring)), 0., 1.);
        }
        // Rows further back copy an older pose, so your move travels through the hall as a wave.
        vec2 copied() {
          float k = clamp((length(seat.xz) - 9.) / 68., 0., 1.) * 22.99;
          int i = int(k);
          return mix(uArms[i], uArms[i + 1], fract(k));
        }
        mat2 rot(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float up = stand();
        bool isArm = part > 1.5 && part < 3.5;
        float side = part > 2.5 ? -1. : 1.;
        float swing = (.12 + up * (2.45 + .35 * sin(uTime * 9. + rnd * 30.) * uMotion)) * side;
        vec2 arms = copied();
        swing = mix(swing, (.12 + (side > 0. ? arms.x : arms.y) * 2.75) * side, uCopy);
        if (isArm) objectNormal.xy = rot(swing) * objectNormal.xy;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (isArm) { transformed.xy = rot(swing) * transformed.xy; transformed += vec3(side * .27, .95, 0.); }
        float bounce = up * uMotion * abs(sin(uTime * (6. + rnd * 2.) + rnd * 12.)) * (.1 + uVoice * .55) * mix(1., max(arms.x, arms.y), uCopy);
        float fidget = (1. - up) * uMotion * sin(uTime * (.6 + rnd) + rnd * 40.) * .05;
        transformed.x += fidget * transformed.y;
        transformed.y += -.5 + up * .5 + bounce;
        float lit = max(max(up, reach(seat.xz)), isHero() * uHeroOn);
        bool isEye = part > 4.5 && part < 5.5;
        if (isEye) transformed += objectNormal * .022 * (1. - lit);
        float blink = step(.035, fract(uTime * (.12 + rnd * .1) + rnd * 9.));
        vEye = isEye ? vec3(1., .9, .68) * (1. - lit) * blink * (.55 + .75 * uBeat) : vec3(0.);
        vLit = mix(.012, 1., lit);
        // Sleeves in cloth colour, hands in skin colour.
        vec3 tint = part < .5 ? cloth : part < 1.5 ? skin : isArm ? (position.y < -.44 ? skin : cloth * .88) : part < 4.5 ? hair : isEye ? vec3(.02) : vec3(.12, .02, .02);
        vTint = tint * mix(.5, 1.06, smoothstep(0., .9, position.y + (isArm ? 1. : 0.)));`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vTint; varying vec3 vEye; varying float vLit;',
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight *= vLit; outgoingLight /= 1. + .45 * max(outgoingLight.r, outgoingLight.g); outgoingLight += vEye;\n#include <opaque_fragment>',
      )
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vTint;')
  }

  const spots = []
  const cloth = new Float32Array(CROWD * 3),
    skin = new Float32Array(CROWD * 3),
    hair = new Float32Array(CROWD * 3),
    seat = new Float32Array(CROWD * 3)
  const rank = new Float32Array(CROWD),
    rnd = new Float32Array(CROWD)
  const o = new THREE.Object3D(),
    c = new THREE.Color(),
    steps = []
  let n = 0,
    row = 0
  while (n < CROWD) {
    const r = 9 + row * 1.3,
      y = row * 0.36
    steps.push([r - 0.65, y], [r + 0.65, y])
    const seats = Math.floor((r * ARC) / 0.9)
    for (let i = 0; i < seats && n < CROWD; i++) {
      const a = ((i + 0.5) / seats - 0.5) * ARC
      if ([-0.62, 0.62].some(g => Math.abs(a - g) * r < 0.8)) continue
      const jr = r + (Math.random() - 0.5) * 0.25
      o.position.set(Math.sin(a) * jr, y, -Math.cos(a) * jr)
      const hero = row === 1 && a > -0.24 && !uniforms.uHero.value.z
      if (hero) uniforms.uHero.value.copy(o.position)
      o.rotation.y = -a + (hero ? 0 : (Math.random() - 0.5) * 0.4)
      o.scale.setScalar(0.9 + Math.random() * 0.2)
      o.updateMatrix()
      spots.push(o.matrix.clone())
      c.set(hero ? '#c3924a' : CLOTH[(Math.random() * CLOTH.length) | 0]).toArray(cloth, n * 3)
      c.set(SKIN[(Math.random() * SKIN.length) | 0]).toArray(skin, n * 3)
      c.set(HAIR[(Math.random() * HAIR.length) | 0]).toArray(hair, n * 3)
      o.position.toArray(seat, n * 3)
      rank[n] = n / CROWD
      rnd[n] = Math.random()
      n++
    }
    row++
  }
  // Detailed people near the stage, simple ones far away.
  const block = (from, to, near) => {
    const geo = figure(near),
      mesh = new THREE.InstancedMesh(geo, mat, to - from)
    const add = (k, a, s) =>
      geo.setAttribute(k, new THREE.InstancedBufferAttribute(a.slice(from * s, to * s), s))
    add('cloth', cloth, 3)
    add('skin', skin, 3)
    add('hair', hair, 3)
    add('seat', seat, 3)
    add('rank', rank, 1)
    add('rnd', rnd, 1)
    for (let i = from; i < to; i++) mesh.setMatrixAt(i - from, spots[i])
    mesh.frustumCulled = false
    return mesh
  }

  const stairs = new THREE.Mesh(
    new THREE.LatheGeometry(
      [[0, 0], ...steps].map(p => new THREE.Vector2(...p)),
      72,
      Math.PI - ARC / 2 - 0.05,
      ARC + 0.1,
    ),
    new THREE.MeshLambertMaterial({ color: '#4e0c1b', side: THREE.DoubleSide, flatShading: true }),
  )
  stairs.material.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAt;\n' + LIGHT)
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight *= max(reach(vAt), max(.02, uHeroOn * .8 * (1. - smoothstep(.4, 2.6, distance(vAt, uHero.xz)))));\n#include <opaque_fragment>',
      )
  }
  return [block(0, 700, true), block(700, CROWD, false), stairs]
}
