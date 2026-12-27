import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// What is outside the hall: the night sky, floodlights over the rim, and a phone light in every hand.
function sky(uOpen) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(100, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: { uOpen },
      vertexShader:
        'varying vec3 vAt; void main() { vAt = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uOpen; varying vec3 vAt;
        void main() {
          float up = max(vAt.y, 0.);
          vec3 c = mix(vec3(.05, .006, .011), vec3(.004, .0012, .0035), smoothstep(0., .5, up));
          c += vec3(.1, .042, .012) * exp(-up * 11.) * smoothstep(-.05, .1, vAt.y);
          gl_FragColor = vec4(mix(vec3(.006, .0015, .003), c, uOpen), 1.);
        }`,
    }),
  )
  mesh.renderOrder = -1
  mesh.frustumCulled = false
  return mesh
}

function floodlights() {
  const group = new THREE.Group(),
    steel = [],
    lamps = [],
    // Each tower stands on the rim and faces the stage.
    put = (geo, a) => geo.rotateY(-a).translate(Math.sin(a) * 92, 0, -Math.cos(a) * 92)
  for (const a of [-1.12, -0.68, -0.23, 0.23, 0.68, 1.12]) {
    for (const x of [-1.5, 1.5]) steel.push(put(new THREE.BoxGeometry(0.4, 26, 0.4).translate(x, 25, 0), a))
    for (let y = 15; y < 37; y += 4)
      steel.push(put(new THREE.BoxGeometry(4.2, 0.22, 0.22).rotateZ(0.75).translate(0, y, 0), a))
    steel.push(put(new THREE.BoxGeometry(10, 5.6, 0.6).translate(0, 40, 0), a))
    for (let i = 0; i < 15; i++)
      lamps.push(
        put(new THREE.CircleGeometry(0.62, 14).translate(((i % 5) - 2) * 1.85, 38.3 + Math.floor(i / 5) * 1.7, 0.4), a),
      )
  }
  const light = new THREE.MeshBasicMaterial({ fog: false })
  group.add(
    new THREE.Mesh(mergeGeometries(steel), new THREE.MeshBasicMaterial({ color: '#1d0a0b', fog: false })),
    new THREE.Mesh(mergeGeometries(lamps), light),
  )
  return { group, light }
}

function phones({ seat, rank, rnd }, { uFront, uTime, uPhones, uPx }) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(seat, 3))
  geo.setAttribute('rank', new THREE.BufferAttribute(rank, 1))
  geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1))
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uFront, uTime, uPhones, uPx },
      vertexShader: `attribute float rank, rnd; uniform float uFront, uTime, uPhones, uPx; varying float vOn;
        void main() {
          vec3 p = position + vec3(.42, 2.05 + rnd * .2, 0.);
          // Held up and swayed together, a little out of step.
          p.x += sin(uTime * 1.5 + rnd * 1.3) * .32;
          vOn = step(rank, uFront) * smoothstep(rnd * .8, rnd * .8 + .2, uPhones) * (.75 + .25 * sin(uTime * 2. + rnd * 50.));
          vOn *= step(fract(rnd * 7.31), .4);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          gl_PointSize = min(uPx * .62 / gl_Position.w, uPx * .035) * step(.01, vOn);
        }`,
      fragmentShader: `varying float vOn;
        void main() {
          float d = length(gl_PointCoord - .5) * 2.;
          if (d > 1.) discard;
          gl_FragColor = vec4((vec3(1., .7, .34) * pow(1. - d, 2.6) * .55 + vec3(1.5, 1.35, 1.) * smoothstep(.3, .12, d)) * vOn, 1.);
        }`,
    }),
  )
  points.frustumCulled = false
  return points
}

// Gold fireworks over the rim, for a full house.
function fireworks({ uTime, uPx }) {
  const SHELLS = 8,
    TRAIL = 7, // points in the tail of each spark
    SPARKS = 80 * TRAIL,
    N = SHELLS * SPARKS,
    way = new Float32Array(N * 3),
    shell = new Float32Array(N),
    tail = new Float32Array(N),
    v = new THREE.Vector3()
  for (let i = 0; i < N; i++) {
    tail[i] = (i % TRAIL) / TRAIL
    if (!tail[i]) v.randomDirection().multiplyScalar(0.55 + Math.random() * 0.5)
    v.toArray(way, i * 3)
    shell[i] = Math.floor(i / SPARKS)
  }
  const geo = new THREE.BufferGeometry(),
    uniforms = { uTime, uPx, uSince: { value: 0 }, uOn: { value: 0 } }
  geo.setAttribute('position', new THREE.BufferAttribute(way, 3))
  geo.setAttribute('shell', new THREE.BufferAttribute(shell, 1))
  geo.setAttribute('tail', new THREE.BufferAttribute(tail, 1))
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: `attribute float shell, tail; uniform float uTime, uPx, uSince, uOn; varying vec3 vC;
        float pick(float n) { return fract(sin(n * 91.7) * 4375.5); }
        void main() {
          float t = max(0., uTime - uSince) - shell * .37, round_ = floor(t / 3.), age = max(0., fract(t / 3.) * 3. - tail * .32);
          float n = shell + round_ * 17.;
          vec3 from = vec3((pick(n) - .5) * 110., 26. + pick(n + 3.) * 20., -88.);
          float push = (1. - exp(-age * 2.4)) / 2.4;
          vec3 p = from + position * (22. + pick(n + 5.) * 16.) * push - vec3(0., age * age * 1.5, 0.);
          float fade = exp(-age * 1.7) * step(0., t) * uOn * (1. - tail * .8);
          vC = mix(vec3(1.5, .75, .22), vec3(1.6, 1.15, .6), step(.6, pick(n + 8.))) * fade * 2.6;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          gl_PointSize = uPx * (.8 - tail * .4) / gl_Position.w * step(.01, fade);
        }`,
      fragmentShader:
        'varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * pow(max(0., 1. - d), 1.6), 1.); }',
    }),
  )
  points.frustumCulled = false
  return { points, uniforms }
}

export function createStadium(seats, shared) {
  const uOpen = { value: 0 },
    uPhones = { value: 0 },
    dome = sky(uOpen),
    towers = floodlights(),
    lights = phones(seats, { ...shared, uPhones }),
    shells = fireworks(shared)
  return {
    parts: [dome, towers.group, lights, shells.points],
    celebrate(on) {
      shells.uniforms.uSince.value = shared.uTime.value
      shells.uniforms.uOn.value = +on
    },
    // open: 0 is the closed hall, 1 is the open stadium.
    update(open, camera) {
      const up = THREE.MathUtils.smoothstep(open, 0.35, 0.9)
      dome.visible = towers.group.visible = lights.visible = open > 0
      shells.points.visible = open === 1 && shells.uniforms.uOn.value > 0
      dome.position.copy(camera.position)
      uOpen.value = open
      uPhones.value = THREE.MathUtils.smoothstep(open, 0.45, 1)
      towers.group.position.y = (up - 1) * 46
      towers.light.color.setRGB(3.2, 2.5, 1.5).multiplyScalar(THREE.MathUtils.smoothstep(open, 0.75, 1) + 0.04)
    },
  }
}
