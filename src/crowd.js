import * as THREE from 'three'
import { figure, SHOULDER, TAILOR, WEAR } from './people.js'
import { CROWD } from './stats.js'

const CLOTH = ['#cbbfac', '#a98f66', '#4e0c1b', '#651526', '#22100f', '#8a6530', '#2f1219', '#b8a98f', '#7d2417', '#c98f3a', '#3a2a24', '#8e3a3f', '#e0d3bd', '#5a3a20']
const SKIN = ['#8d5a3b', '#a86f48', '#6f4329', '#c08a5e', '#573320', '#d3a077', '#9a6440', '#7d4c30']
const HAIR = ['#1c1310', '#2a1a12', '#120d0c', '#0d0a0a', '#3a2417', '#2a1a12', '#5a2a16', '#8d8378']
const ARC = 2.6
// style: 0-1 short hair, 2 moustache, 3 curls, 4 beard, 5-6 long hair, 7 bun, 8 turban, 9 ponytail, 10 head scarf, 11 long curls, 12 bald.
const STYLES = 13
const LOOK = `
  bool isWoman(float s) { return (s > 4.5 && s < 7.5) || (s > 8.5 && s < 11.5); }
  float outfitOf(float s, float rnd) {
    float pick = fract(rnd * 11.);
    if (isWoman(s)) return pick < .42 ? 3. : pick < .64 ? 2. : pick < .78 ? 1. : pick < .9 ? 4. : 5.;
    return pick < .24 ? 0. : pick < .42 ? 1. : pick < .58 ? 2. : pick < .74 ? 4. : pick < .87 ? 5. : 6.;
  }`
// Light spreads outwards from the one kind face, so the crowd and the steps share this.
const LIGHT = `uniform float uRadius, uHeroOn; uniform vec3 uHero;
  float reach(vec2 at) { return 1. - smoothstep(uRadius - 9., uRadius, distance(at, uHero.xz)); }`

// How a person stands, waves and copies you. The shadows need the same movement as the picture.
const POSE = `
  attribute float part, rank, rnd, style; attribute vec3 seat;
  uniform float uTime, uFront, uVoice, uMotion, uWave, uPointerOn, uBeat, uCopy; uniform vec2 uPointer, uArms[24];
  ${LIGHT}
  ${TAILOR}
  ${LOOK}
  bool is(float id) { return abs(part - id) < .5; }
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
  bool holdsPhone() { return fract(rnd * 23.) < .09; }
  // No two people are built the same.
  vec3 build() { return vec3(pow(fract(rnd * 43.), 1.4) * 1.7 - .55, fract(rnd * 61.) * 2. - 1. - (isWoman(style) ? .9 : 0.), isWoman(style) ? 1. : 0.); }
  void features(inout vec3 p) {
    vec3 k = fract(rnd * vec3(71., 83., 97.)) - .5;
    p.x *= 1. + k.x * .16 + build().x * .035;
    p.y = 1.2 + (p.y - 1.2) * (1. + k.y * .13);
    float front = smoothstep(.04, .12, p.z), chin = 1. - smoothstep(1.22, 1.32, p.y);
    p.x *= 1. + chin * (k.z * .3 - (isWoman(style) ? .04 : 0.));
    p.z += front * exp(-pow(p.x / .02, 2.)) * exp(-pow((p.y - 1.325) / .03, 2.)) * k.y * .022;
  }
  mat2 rot(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
  bool like(float id) { return abs(style - id) < .5; }
  bool worn() {
    bool on = true, brow = position.z > .09 && position.y < 1.416;
    if (is(4.)) on = brow || !(like(3.) || like(5.) || like(6.) || like(8.) || like(10.) || like(11.) || like(12.));
    else if (is(7.)) on = like(5.) || like(6.);
    else if (is(8.)) on = like(7.);
    else if (is(9.)) on = like(4.) || like(8.) || like(12.);
    else if (is(11.)) on = like(8.);
    else if (is(12.)) on = fract(rnd * 17.) < .2;
    else if (is(15.)) on = like(3.) || like(11.);
    else if (is(16.)) on = like(9.);
    else if (is(17.)) on = like(10.);
    else if (is(18.)) on = holdsPhone() && isHero() < .5;
    else if (is(19.)) on = like(2.) || like(4.) || like(8.) || like(12.);
    else if (is(20.)) on = isWoman(style) && !like(10.);
    return on;
  }
  void pose(inout vec3 p, inout vec3 n, float up) {
    if (is(13.)) return;
    if (!worn()) { p = vec3(0., .5, 0.); return; }
    bool isArm = (part > 1.5 && part < 3.5) || is(18.);
    vec2 arms = copied();
    float beat = uTime * uMotion * (6. + rnd * 2.) + rnd * 30.;
    if (isArm) {
      float side = part > 2.5 && !is(18.) ? -1. : 1., kind = holdsPhone() ? .9 : fract(rnd * 7.);
      if (isHero() > .5) kind = 0.;
      float big = 1. + build().x * .13;
      p.xz *= big;
      // Some wave both arms, some clap, some throw one fist up.
      float clap = step(.42, kind) * step(kind, .74), one = step(.74, kind) * step(side, 0.);
      float lift = mix(2.35 + .3 * sin(beat * 1.3 + side), .5, max(one, clap));
      float bend = mix(-.5 - .3 * sin(beat), mix(-.6, -1.75 + .2 * sin(beat * 1.6), clap), max(one, clap));
      float ahead = clap * 1.05;
      lift = mix(lift, (side > 0. ? arms.x : arms.y) * 2.75, uCopy);
      bend = mix(bend, -.25, uCopy); ahead *= 1. - uCopy;
      lift = mix(.1, lift, max(up, uCopy)); bend *= max(up, uCopy); ahead *= up;
      float below = smoothstep(-.19, -.29, p.y);
      vec2 fore = rot(bend * -side) * (p.xy + vec2(0., .24)) - vec2(0., .24);
      p.xy = mix(p.xy, fore, below); n.xy = mix(n.xy, rot(bend * -side) * n.xy, below);
      p.yz = rot(-ahead) * p.yz; n.yz = rot(-ahead) * n.yz;
      p.xy = rot(lift * side) * p.xy; n.xy = rot(lift * side) * n.xy;
      p += vec3(side * ${SHOULDER.x} * (1. + build().x * .15 + build().y * .09), ${SHOULDER.y} + up * .02, 0.);
    } else if (is(0.)) tailor(p, isHero() > .5 ? 3. : outfitOf(style, rnd), isHero() > .5 ? vec3(-.25, -.7, 1.) : build());
    else if (is(14.)) p.xz *= (1. + build().x * .12) * (isHero() > .5 || (outfitOf(style, rnd) > 2.5 && outfitOf(style, rnd) < 3.5) ? mix(1., .7, smoothstep(.1, .3, p.y)) : 1.);
    else if (p.y > 1.12) {
      if (isHero() < .5) features(p);
      // Heads tilt and turn a little, each in their own time.
      float turn = sin(uTime * uMotion * (.5 + rnd * .5) + rnd * 50.) * .22, tip = (fract(rnd * 13.) - .5) * .22;
      float free = smoothstep(1.12, 1.24, p.y);
      p.xz = rot(turn * free) * p.xz; n.xz = rot(turn * free) * n.xz;
      vec2 q = rot(tip * free) * (p.xy - vec2(0., 1.15)); p.xy = q + vec2(0., 1.15); n.xy = rot(tip * free) * n.xy;
    }
    float bounce = up * uMotion * abs(sin(beat)) * (.07 + uVoice * .5) * mix(1., max(arms.x, arms.y), uCopy);
    p.x += (1. - up) * uMotion * sin(uTime * (.6 + rnd) + rnd * 40.) * .05 * p.y;
    p.y += -.5 + up * .5 + bounce;
  }`

// The paint for people, and what their shadows are drawn with.
function clothes(uniforms) {
  const mat = new THREE.MeshLambertMaterial()
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${POSE}
        attribute vec3 cloth, skin, hair;
        varying vec3 vTint, vEye, vAt, vCloth, vSkin; varying float vLit, vPart, vStyle, vRnd, vWears;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float up = stand();
        vec3 posed = position;
        pose(posed, objectNormal, up);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = posed;
        float lit = max(max(up, reach(seat.xz)), isHero() * uHeroOn);
        bool isArm = part > 1.5 && part < 3.5, isEye = is(5.);
        if (isEye) transformed += objectNormal * .012 * (1. - lit);
        if (is(10.) || is(6.)) transformed.z -= .03 * (1. - lit);
        float blink = step(.035, fract(uTime * (.12 + rnd * .1) + rnd * 9.));
        vEye = isEye ? vec3(1., .9, .68) * (1. - lit) * blink * (.55 + .75 * uBeat) : vec3(0.);
        vLit = mix(.012, 1., lit);
        vAt = position; if (is(0.)) vAt.y = max(position.y, hemOf(isHero() > .5 ? 3. : outfitOf(style, rnd)));
        vWears = isHero() > .5 ? 3. : outfitOf(style, rnd); vCloth = cloth; vSkin = skin; vPart = part; vStyle = style; vRnd = rnd;
        float cuff = vWears > 2.5 && vWears < 3.5 ? -.15 : vWears < .5 && fract(rnd * 29.) < .6 ? -.2 : -.447;
        vTint = cloth;
        if (is(1.)) vTint = skin * mix(.62, 1.05, smoothstep(1.2, 1.36, position.y));
        else if (isArm) vTint = position.y < cuff ? skin : cloth * .86;
        else if (is(4.) || is(7.) || is(8.) || is(9.) || is(15.) || is(16.) || is(19.)) vTint = hair;
        else if (is(17.)) vTint = cloth * .8 + .02;
        else if (is(20.)) vTint = vec3(.75, .45, .14);
        else if (is(18.)) vTint = position.z < .024 ? vec3(.02) : vec3(.9, .75, .5);
        else if (is(14.)) vTint = position.y < .075 && position.z > -.045 ? vec3(.035, .014, .01) : fract(rnd * 53.) < .3 ? vec3(.36, .3, .22) : fract(rnd * 53.) < .65 ? vec3(.05, .02, .02) : vec3(.12, .05, .03);
        else if (isEye) vTint = mix(vec3(.02), vec3(.72, .68, .62), lit);
        else if (is(6.)) vTint = vec3(.34, .035, .04);
        else if (is(10.) || is(12.)) vTint = vec3(.02, .008, .006);
        else if (is(13.)) vTint = vec3(.15, .008, .02) * mix(.35, 1.2, smoothstep(.1, .8, position.y));`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTint, vEye, vAt, vCloth, vSkin; varying float vLit, vPart, vStyle, vRnd, vWears;
        ${WEAR}`,
      )
      .replace(
        '#include <color_fragment>',
        `diffuseColor.rgb = vTint;
        if (vPart < .5) {
          diffuseColor.rgb = wear(vAt, vCloth, vSkin, vWears, vRnd);
        } else if (vPart < 1.5) {
          // Warmer cheeks and nose, darker lips, a bindi on some foreheads.
          float side = abs(vAt.x), front = step(.06, vAt.z);
          diffuseColor.rgb *= 1. + front * vec3(.16, -.04, -.05) * (exp(-pow(length(vec2(side - .056, vAt.y - 1.335)) / .024, 2.)) + .7 * exp(-pow(length(vec2(side, vAt.y - 1.325)) / .016, 2.)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .05, .045), front * smoothstep(1.25, .7, length(vec2(vAt.x / .029, (vAt.y - 1.281) / .0135))) * .75);
          if (vWears > 1.5 && vWears < 3.5 && vStyle > 4.5 && vStyle < 7.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .01, .03), front * step(length(vec2(vAt.x, vAt.y - 1.408)), .0058));
        } else if (vPart < 3.5) {
          // A gold edge on the sleeve, and bangles on bare arms.
          float sleeve = vWears > 2.5 && vWears < 3.5 ? -.15 : -.447;
          if (vWears > 2.5 && vWears < 3.5 && vAt.y > sleeve) diffuseColor.rgb = (dot(vCloth, vec3(1.)) > .9 ? vec3(.2, .02, .045) : vec3(.5, .45, .37)) * .8;
          if (vWears > 1.5 && vWears < 3.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .32, .1), step(abs(vAt.y - sleeve - .012), .009));
          if (vWears > 2.5 && vWears < 3.5) diffuseColor.rgb = mix(diffuseColor.rgb, vRnd < .5 ? vec3(.6, .36, .1) : vec3(.3, .015, .04), step(abs(vAt.y + .425), .022) * step(.35, fract(vAt.y * 130.)));
        } else if (vPart > 5.5 && vPart < 6.5) {
          // Teeth along the top of the smile.
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .76, .68), step(1.279 + vAt.x * vAt.x * 14. - .0035, vAt.y));
        } else if (vPart > 10.5 && vPart < 11.5) {
          diffuseColor.rgb *= .72 + .28 * smoothstep(-.6, .6, sin((vAt.y + abs(vAt.x) * .7) * 130.));
        } else if (vPart > 12.5 && vPart < 13.5) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .24, .07), step(.285, abs(vAt.x)));
        } else if ((vPart > 3.5 && vPart < 9.5) || (vPart > 14.5 && vPart < 16.5)) diffuseColor.rgb *= .94 + .1 * sin(vAt.x * 230. + sin(vAt.y * 30.) * 1.4) + .5 * smoothstep(1.42, 1.5, vAt.y + sin(vAt.x * 90.) * .008) * .35;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float rim = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 3.);
        outgoingLight += (vTint * .5 + .06) * vec3(1., .66, .32) * rim * .9;
        outgoingLight *= vLit; outgoingLight /= 1. + .45 * max(outgoingLight.r, outgoingLight.g); outgoingLight += vEye;
        #include <opaque_fragment>`,
      )
  }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  depth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + POSE)
      .replace(
        '#include <begin_vertex>',
        'vec3 transformed = position, ignored = vec3(0., 1., 0.); pose(transformed, ignored, stand());',
      )
  }
  return { mat, depth }
}

// Everyone's own look, picked at random.
const any = list => list[(Math.random() * list.length) | 0]
// Styles are dealt like cards, all of them before any comes round again, so neighbours don't look alike.
let deck = []
function deal() {
  if (!deck.length) deck = Array.from({ length: STYLES }, (_, i) => i).sort(() => Math.random() - 0.5)
  return deck.pop()
}
const blank = n => ({
  cloth: new Float32Array(n * 3),
  skin: new Float32Array(n * 3),
  hair: new Float32Array(n * 3),
  seat: new Float32Array(n * 3),
  rank: new Float32Array(n),
  rnd: new Float32Array(n),
  style: new Float32Array(n),
})
const c = new THREE.Color()
function dressUp(looks, n, place, hero) {
  c.set(hero ? '#c3924a' : any(CLOTH)).toArray(looks.cloth, n * 3)
  c.set(hero ? '#a86f48' : any(SKIN)).toArray(looks.skin, n * 3)
  c.set(hero ? '#160d0a' : any(HAIR)).toArray(looks.hair, n * 3)
  looks.seat.set(place.elements.slice(12, 15), n * 3)
  looks.rank[n] = n / looks.rank.length
  looks.rnd[n] = Math.random()
  looks.style[n] = hero ? 5 : deal()
}
function meshOf(geo, mat, looks, places, from, to) {
  const mesh = new THREE.InstancedMesh(geo, mat, to - from)
  for (const [name, all] of Object.entries(looks)) {
    const size = all.length / looks.rnd.length
    geo.setAttribute(name, new THREE.InstancedBufferAttribute(all.slice(from * size, to * size), size))
  }
  for (let i = from; i < to; i++) mesh.setMatrixAt(i - from, places[i])
  mesh.frustumCulled = false
  return mesh
}

// A group of people on their feet, for anywhere outside the hall. With `handsUp` everyone has both arms in the air.
// `controls` replaces any of the movements below, for a scene that directs its own people.
export function gathering(places, uTime, { near = true, fog = true, handsUp = false, chairs = false, controls } = {}) {
  const { mat, depth } = clothes({
      uTime,
      uFront: { value: 2 },
      uVoice: { value: 0.1 },
      uMotion: { value: 1 },
      uWave: { value: -99 },
      uPointer: { value: new THREE.Vector2() },
      uPointerOn: { value: 0 },
      uHero: { value: new THREE.Vector3(9999, 0, 0) },
      uHeroOn: { value: 0 },
      uRadius: { value: 0 },
      uBeat: { value: 0 },
      uCopy: { value: handsUp ? 1 : 0 },
      uArms: { value: Array.from({ length: 24 }, () => new THREE.Vector2(0.92, 0.96)) },
      ...controls,
    }),
    looks = blank(places.length)
  places.forEach((place, i) => dressUp(looks, i, place))
  mat.fog = fog
  const mesh = meshOf(figure(near, chairs), mat, looks, places, 0, places.length)
  mesh.customDepthMaterial = depth
  return mesh
}

export function crowd(uniforms, plenty) {
  const { mat, depth } = clothes(uniforms),
    looks = blank(CROWD),
    spots = [],
    o = new THREE.Object3D(),
    steps = []
  let n = 0,
    row = 0,
    backRow = 0 // where the last row starts
  while (n < CROWD) {
    const r = 9 + row * 1.3,
      y = row * 0.36
    steps.push([r - 0.65, y], [r + 0.65, y])
    const seats = Math.floor((r * ARC) / 0.9)
    backRow = n
    for (let i = 0; i < seats && n < CROWD; i++) {
      const a = ((i + 0.5) / seats - 0.5) * ARC
      if ([-0.62, 0.62].some(g => Math.abs(a - g) * r < 0.8)) continue
      const jr = r + (Math.random() - 0.5) * 0.25
      o.position.set(Math.sin(a) * jr, y, -Math.cos(a) * jr)
      const hero = row === 1 && a > -0.24 && !uniforms.uHero.value.z
      if (hero) uniforms.uHero.value.copy(o.position)
      o.rotation.y = -a + (hero ? 0 : (Math.random() - 0.5) * 0.4)
      o.scale.setScalar(hero ? 1.12 : 0.97 + Math.random() * 0.25)
      o.updateMatrix()
      spots.push(o.matrix.clone())
      dressUp(looks, n, o.matrix, hero)
      n++
    }
    row++
  }
  // Detailed people near the stage and in the last rows, where the replay is filmed from. Simple ones between.
  const block = (from, to, near) => {
    const mesh = meshOf(figure(near), mat, looks, spots, from, to)
    if (near && from === 0) {
      mesh.castShadow = mesh.receiveShadow = true
      mesh.customDepthMaterial = depth
    }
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
  stairs.receiveShadow = true
  const front = plenty ? 640 : 280,
    back = Math.min(backRow, CROWD - 420)
  const [r, y] = steps.at(-1)
  return {
    meshes: [block(0, front, true), block(front, back, false), block(back, CROWD, true), stairs],
    lastRow: { r, y },
    seats: looks,
  }
}
