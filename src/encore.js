import * as THREE from 'three'
import { beam } from './hall.js'
import { bodyPieces, PART, SHOULDER, TAILOR, WEAR } from './people.js'

// The same hall from the other side: the stage as the audience sees it, with someone on it.
const FLOOR_Y = 1.9
const MARK = new THREE.Vector3(0, FLOOR_Y, -2.6) // where the speaker stands
const LOOKS = {
  you: { cloth: '#c3924a', skin: '#a86f48', hair: '#1c1310', wears: 1 },
  newcomer: { cloth: '#a98f66', skin: '#a86f48', hair: '#120d0c', wears: 2 },
}
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const { smoothstep, lerp } = THREE.MathUtils

function person() {
  const group = new THREE.Group(),
    head = new THREE.Group(),
    paint = {
      cloth: new THREE.MeshLambertMaterial({ fog: false }),
      skin: new THREE.MeshLambertMaterial({ fog: false }),
      hair: new THREE.MeshLambertMaterial({ fog: false }),
      sleeve: new THREE.MeshLambertMaterial({ fog: false }),
      legs: new THREE.MeshLambertMaterial({ fog: false }),
      dark: new THREE.MeshBasicMaterial({ color: '#160807', fog: false }),
      white: new THREE.MeshBasicMaterial({ color: '#b9aa98', fog: false }),
      lips: new THREE.MeshBasicMaterial({ color: '#4d1013', fog: false, side: THREE.DoubleSide }),
    },
    outfit = { value: 1 }
  // Cloth to the wrist, skin from there on.
  paint.sleeve.onBeforeCompile = shader => {
    shader.uniforms.uSkin = { value: paint.skin.color }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vY; uniform vec3 uSkin;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vY < -.445 ? uSkin : diffuseColor.rgb * .8;')
  }
  paint.cloth.onBeforeCompile = shader => {
    shader.uniforms.uOutfit = outfit
    shader.uniforms.uSkin = { value: paint.skin.color }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uOutfit; ${TAILOR}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = vec3(position.x, max(position.y, hemOf(uOutfit)), position.z); tailor(transformed, uOutfit, vec3(0.));')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uOutfit; uniform vec3 uSkin;\n${WEAR}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = wear(vAt, diffuseColor.rgb, uSkin, uOutfit, .3);')
  }
  const NECK = 1.16
  head.position.y = NECK
  group.add(head)
  const material = {
    [PART.body]: paint.cloth,
    [PART.head]: paint.skin,
    [PART.legs]: paint.legs,
    [PART.hair]: paint.hair,
    [PART.eye]: paint.white,
    [PART.iris]: paint.dark,
    [PART.smile]: paint.lips,
  }
  let smile
  for (const { geo, part } of bodyPieces(true)) {
    if (!material[part]) continue // the arms need joints, so they are made below
    const mesh = new THREE.Mesh(geo, material[part])
    if (part === PART.body || part === PART.legs) group.add(mesh)
    else {
      geo.translate(0, -NECK, 0)
      head.add(mesh)
    }
    if (part === PART.smile) smile = mesh
  }
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), paint.lips)
  mouth.position.set(0, 1.281 - NECK, 0.132)
  head.add(mouth)

  const [leftArm, rightArm] = [PART.armLeft, PART.armRight].map(id => bodyPieces(true).find(p => p.part === id).geo)
  const arm = (side, geo) => {
    const joint = new THREE.Group()
    joint.position.set(side * SHOULDER.x, SHOULDER.y, 0)
    joint.add(new THREE.Mesh(geo, paint.sleeve))
    group.add(joint)
    return joint
  }
  const left = arm(1, leftArm),
    right = arm(-1, rightArm)
  group.rotation.y = Math.PI

  return {
    group,
    dress(name) {
      const { cloth, skin, hair, wears } = LOOKS[name]
      outfit.value = wears
      for (const [k, color] of Object.entries({ cloth, skin, hair, sleeve: cloth, legs: '#2a1210' }))
        paint[k].userData.base = new THREE.Color(color)
    },
    // nerve: 1 is frozen, 0 is at ease. voice: how loud they are right now.
    move({ time, nerve, voice, walking, lit }) {
      for (const k of ['cloth', 'sleeve', 'skin', 'hair', 'legs'])
        paint[k].color.copy(paint[k].userData.base).multiplyScalar(lit)
      const shake = Math.sin(time * 41) * 0.011 * nerve
      group.position.x += shake
      group.position.y += walking ? Math.abs(Math.sin(time * 6)) * 0.045 : voice * 0.05
      head.rotation.set(0.62 * nerve - voice * 0.12, Math.sin(time * 0.9) * 0.22 * (1 - nerve), shake * 4)
      const talk = (1 - nerve) * Math.min(1, voice * 1.6)
      left.rotation.set(-0.75 * nerve - talk * (0.9 + 0.35 * Math.sin(time * 3.1)), 0, 0.14 + talk * 0.35)
      right.rotation.set(-0.75 * nerve - talk * (0.4 + 0.3 * Math.sin(time * 2.3)), 0, -0.14 - talk * 0.8)
      smile.visible = nerve < 0.4 && voice < 0.12
      mouth.visible = !smile.visible
      mouth.scale.set(1, 0.25 + Math.min(1, voice * 1.5), 0.5)
    },
  }
}

function micStand() {
  const metal = new THREE.MeshStandardMaterial({
      color: '#d8ac62',
      roughness: 0.25,
      metalness: 1,
      fog: false,
    }),
    g = new THREE.Group(),
    ball = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), metal),
    pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.16, 10), metal),
    foot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.19, 0.035, 28),
      new THREE.MeshLambertMaterial({ color: '#3a1c12', fog: false }),
    )
  ball.position.y = 1.06
  pole.position.y = 0.5
  pole.scale.y = 0.88
  g.add(ball, pole, foot)
  g.position.copy(MARK).add(V(0.27, 0, -0.42))
  return g
}

// Floor, gilded front edge and the velvet behind the speaker.
function platform(uniforms) {
  const RADIUS = 5.4
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(RADIUS, 72).rotateX(-Math.PI / 2).translate(0, FLOOR_Y, 0),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader:
        'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uSpot, uWarm; uniform vec3 uMark; varying vec3 vAt;
        void main() {
          float board = .82 + .18 * smoothstep(.02, .06, abs(fract(vAt.x * 1.6) - .5) * 2.);
          float pool = 1. - smoothstep(1., 1.75, distance(vAt.xz, uMark.xz));
          vec3 wood = vec3(.2, .075, .035) * board;
          gl_FragColor = vec4(wood * (.05 + uWarm * .9) + vec3(.62, .4, .19) * board * pool * uSpot, 1.);
        }`,
    }),
  )
  const front = new THREE.Mesh(
    new THREE.CylinderGeometry(RADIUS, RADIUS, FLOOR_Y, 96, 1, true).translate(0, FLOOR_Y / 2, 0),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader:
        'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uWarm, uSpot; varying vec2 vUv;
        void main() {
          float fold = .5 + .5 * cos(vUv.x * 520.);
          vec3 c = mix(vec3(.03, .002, .006), vec3(.17, .01, .026), fold);
          float trim = step(.93, vUv.y) + step(.86, vUv.y) * step(vUv.y, .885);
          c = mix(c, vec3(.62, .37, .12), trim);
          gl_FragColor = vec4(c * (.12 + uSpot * .22 + uWarm), 1.);
        }`,
    }),
  )
  const velvet = new THREE.Mesh(
    new THREE.CylinderGeometry(15, 15, 18, 220, 1, true, -1.5, 3).translate(0, 9, -3),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms,
      vertexShader:
        'varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uWarm, uSpot; uniform vec3 uMark; varying vec2 vUv; varying vec3 vAt;
        void main() {
          float ridge = .5 + .5 * cos(vUv.x * 330. + sin(vUv.x * 41.) * 2.);
          vec3 c = mix(vec3(.02, .001, .004), vec3(.23, .008, .026), pow(ridge, 1.5));
          c += vec3(.3, .06, .05) * pow(ridge, 9.) * .3;
          // Swags along the top, edged in gold.
          float drop = .8 - .055 * abs(sin(vUv.x * 3.14159 * 9.));
          float swag = smoothstep(drop - .001, drop + .001, vUv.y);
          float ply = .5 + .5 * cos((vUv.y - drop) * 210.);
          c = mix(c, mix(vec3(.05, .002, .007), vec3(.27, .012, .03), ply), swag);
          c = mix(c, vec3(.62, .37, .12), swag * (1. - smoothstep(drop + .008, drop + .011, vUv.y)));
          float halo = 1. - smoothstep(1., 9., distance(vAt.xy, uMark.xy + vec2(0., 1.8)));
          gl_FragColor = vec4(c * (.05 + halo * halo * uSpot * .75 + uWarm * .95), 1.);
        }`,
    }),
  )
  return [floor, front, velvet]
}

// Sparks that drift from your seat to the person on stage while you encourage them.
function warmth() {
  const N = 220,
    seed = new Float32Array(N * 3).map(() => Math.random()),
    geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(seed, 3))
  const uniforms = {
    uFrom: { value: V(0, 0, 0) },
    uTo: { value: MARK.clone().add(V(0, 1.05, 0)) },
    uTime: { value: 0 },
    uOn: { value: 0 },
    uPx: { value: 1 },
  }
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: `uniform vec3 uFrom, uTo; uniform float uTime, uOn, uPx; varying float vOn;
        void main() {
          float t = fract(uTime * (.16 + position.y * .14) + position.x);
          vec3 p = mix(uFrom, uTo, t);
          float loose = sin(t * 3.14159);
          p += vec3(sin(position.z * 40. + uTime * .8), sin(position.x * 50. + uTime * 1.1) + .8, 0.) * loose * .5;
          vOn = step(position.z, uOn) * loose;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          gl_PointSize = uPx * (.05 + position.y * .07) / gl_Position.w;
        }`,
      fragmentShader:
        'varying float vOn; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .66, .25) * pow(max(0., 1. - d), 2.) * vOn * 1.6, 1.); }',
    }),
  )
  points.frustumCulled = false
  return { points, uniforms }
}

export function createEncore({ hero, lastRow }) {
  const uniforms = {
    uSpot: { value: 1 },
    uWarm: { value: 0 },
    uMark: { value: MARK.clone() },
  }
  const speaker = person(),
    spot = beam('#ffe2b0', 13, 1.6),
    sparks = warmth(),
    group = new THREE.Group()
  group.add(...platform(uniforms), micStand(), speaker.group, spot, sparks.points)

  // Your seat is the kind face's seat from the opening.
  const seat = V(hero.x * 0.75, hero.y + 2.35, hero.z + 0.5)
  sparks.uniforms.uFrom.value.set(seat.x, seat.y - 1.1, seat.z + 1.2)
  const back = V(-3, lastRow.y + 3.5, -lastRow.r + 0.5)
  const eye = V(0, 0, 0),
    look = V(0, 0, 0)
  let show = null,
    through = 0
  const act = { walk: 1, courage: 0, bloom: 0, talk: 0 }

  return {
    group,
    get show() {
      return show
    },
    open(name) {
      show = name
      through = 0
      Object.assign(act, { walk: 0, courage: 0, bloom: 0, talk: 0 })
      if (name) speaker.dress(name === 'replay' ? 'you' : 'newcomer')
    },
    setThrough: t => (through = t),
    setAct: next => Object.assign(act, next),
    // The hall as the light and the crowd should be while you sit in it.
    hall: () => ({
      hero: 0,
      radius: act.courage * 3 + act.bloom * 100,
      front: smoothstep(act.bloom, 0.25, 1) * 1.1,
      warm: act.bloom,
      fear: act.walk > 0 ? 0.9 - act.courage - act.bloom : 0,
      curtain: 1,
      camera: 1,
    }),
    shot(tall) {
      if (show === 'replay') {
        // From the last row, slowly over everyone's heads towards the stage.
        const t = smoothstep(through, 0.12, 1)
        eye.lerpVectors(back, V(tall ? 0 : 2.5, 7.8, -21), t)
        look.set(tall ? 0 : lerp(9, 3, t), lerp(tall ? 9 : 6, tall ? 5.6 : 4.6, t), 0)
        return { eye, look, zoom: lerp(tall ? 1.25 : 1.6, 1.25, t) }
      }
      const t = smoothstep(act.bloom, 0.1, 1)
      eye.lerpVectors(seat, tall ? V(0, 13, -36) : V(2, 10, -25), t)
      look.set(tall ? 0 : lerp(1.7, 5, t), lerp(tall ? 4.6 : 3.7, tall ? 8.2 : 5.6, t), lerp(-2.6, 0, t))
      return { eye, look, zoom: lerp(tall ? 1.1 : 1.3, 1, t) }
    },
    update({ time, dt, voice, warm, still, px }) {
      const replay = show === 'replay'
      const walk = replay ? 1 : act.walk
      speaker.group.position.copy(MARK)
      speaker.group.position.x -= (1 - walk) * 5.6
      uniforms.uMark.value.copy(speaker.group.position)
      const walking = walk > 0 && walk < 1
      speaker.group.rotation.y = Math.PI + (walking ? -0.9 * (1 - smoothstep(walk, 0.8, 1)) : 0)
      const nerve = replay ? 0 : 1 - smoothstep(act.courage, 0.05, 0.95)
      speaker.move({
        time: still ? 0 : time,
        nerve,
        voice: replay ? voice : act.talk * (0.35 + 0.3 * Math.abs(Math.sin(time * 9) * Math.sin(time * 2.3))),
        walking,
        lit: replay ? 1.25 : 0.62 + act.courage * 0.6,
      })
      spot.position.copy(uniforms.uMark.value).add(V(0, 12.6, 0))
      uniforms.uSpot.value = replay ? 1 : 0.4 + act.courage * 0.6
      uniforms.uWarm.value = warm * 0.8
      spot.material.uniforms.uOn.value = uniforms.uSpot.value * (1 - warm * 0.6)
      sparks.uniforms.uTime.value += still ? 0 : dt
      sparks.uniforms.uPx.value = px
      sparks.uniforms.uOn.value = replay ? 0 : act.courage * (1 - smoothstep(act.bloom, 0, 0.4))
    },
  }
}
