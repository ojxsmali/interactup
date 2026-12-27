import * as THREE from 'three'

/* The shamiana: pleated cloth roof, velvet back wall, bulbs along every rib.
   The roof can open like a flower, each strip turning on its outer edge. */
export function tent() {
  const RIBS = 18,
    SPAN = 3.5,
    IN = 5,
    OUT = 86,
    c = new THREE.Color(),
    paint = new THREE.Color()
  let pos = [],
    col = [],
    strip = []
  const cloth = () => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }),
    )
    mesh.material.color = paint
    mesh.frustumCulled = false
    return mesh
  }
  const at = (i, j, seg, rings) => {
    const u = i / seg,
      r = IN + (OUT - IN) * (j / rings) ** 1.6,
      a = (u - 0.5) * SPAN
    const sag = Math.abs(Math.sin(u * RIBS * Math.PI)) * (0.35 + r * 0.035)
    return [Math.sin(a) * r, 10 + r * 0.31 - sag, -Math.cos(a) * r]
  }
  const seg = RIBS * 8,
    rings = 16
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < rings; j++) {
      const a = at(i, j, seg, rings),
        b = at(i + 1, j, seg, rings),
        d = at(i, j + 1, seg, rings),
        e = at(i + 1, j + 1, seg, rings)
      pos.push(...a, ...b, ...d, ...b, ...e, ...d)
      c.set(Math.floor(i / 8) % 2 ? '#4e0c1b' : '#2c070f').multiplyScalar(
        0.72 + 0.28 * Math.abs(Math.cos(((i % 8) / 8) * Math.PI)),
      )
      for (let k = 0; k < 6; k++) {
        c.toArray(col, col.length)
        strip.push(((Math.floor(i / 8) + 0.5) / RIBS - 0.5) * SPAN)
      }
    }
  const roof = cloth(),
    uOpen = { value: 0 }
  roof.geometry.setAttribute('strip', new THREE.Float32BufferAttribute(strip, 1))
  roof.material.onBeforeCompile = s => {
    s.uniforms.uOpen = uOpen
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float strip; uniform float uOpen;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float late = abs(strip) * .22, turn = smoothstep(late, late + .6, uOpen) * -3.3;
        vec2 away = vec2(sin(strip), -cos(strip));
        float out_ = dot(transformed.xz, away);
        vec2 arm = vec2(out_, transformed.y) - vec2(${OUT}., ${(10 + OUT * 0.31).toFixed(2)});
        arm = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * arm;
        transformed.xz += away * (arm.x + ${OUT}. - out_);
        transformed.y = arm.y + ${(10 + OUT * 0.31).toFixed(2)} - 40. * smoothstep(.65, 1., uOpen);`,
      )
  }
  pos = []
  col = []
  for (let i = 0; i < 240; i++) {
    const a0 = (i / 240 - 0.5) * SPAN,
      a1 = ((i + 1) / 240 - 0.5) * SPAN,
      p = (a, y) => [Math.sin(a) * 87, y, -Math.cos(a) * 87]
    pos.push(...p(a0, 0), ...p(a1, 0), ...p(a0, 40), ...p(a1, 0), ...p(a1, 40), ...p(a0, 40))
    c.set('#430a18').multiplyScalar(0.55 + 0.45 * Math.abs(Math.sin(i * 0.9)))
    for (let k = 0; k < 6; k++) c.toArray(col, col.length)
  }
  const wall = cloth()

  const dots = [],
    far = []
  for (let k = 0; k <= RIBS; k++)
    for (let j = 2; j < 26; j++) {
      const a = (k / RIBS - 0.5) * SPAN,
        r = IN + 3 + j * 2.9
      dots.push(Math.sin(a) * r, 9.7 + r * 0.31, -Math.cos(a) * r)
      far.push(j / 26)
    }
  const bg = new THREE.BufferGeometry()
  bg.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3))
  bg.setAttribute('far', new THREE.Float32BufferAttribute(far, 1))
  const bulbs = new THREE.Points(
    bg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uWarm: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `attribute float far; uniform float uWarm, uPx; varying float vOn;
      void main() { vOn = smoothstep(far * .8, far * .8 + .2, uWarm); vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = uPx * (1.15 + vOn * .5) / -m.z; }`,
      fragmentShader: `varying float vOn; void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; vec3 c = vec3(1., .61, .2) * pow(1. - d, 2.2) * .8 + vec3(1., .67, .3) * smoothstep(.34, .22, d); gl_FragColor = vec4(pow(c, vec3(2.2)) * vOn * 1.4, 1.); }`,
    }),
  )
  bulbs.frustumCulled = false
  return { roof, wall, bulbs, paint, uOpen }
}

/* A shaft of stage light */
export function beam(color, height, radius) {
  const geo = new THREE.CylinderGeometry(radius * 0.12, radius, height, 48, 1, true).translate(
    0,
    -height / 2,
    0,
  )
  return new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(color) }, uOn: { value: 0 } },
      vertexShader:
        'varying vec3 vN, vV; varying float vY; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; vY = uv.y; gl_Position = projectionMatrix * m; }',
      fragmentShader:
        'uniform vec3 uColor; uniform float uOn; varying vec3 vN, vV; varying float vY; void main() { float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.4); gl_FragColor = vec4(pow(uColor * e * (.05 + vY * .5) * uOn, vec3(1.7)), 1.); }',
    }),
  )
}

/* Stage smoke: sheets of drifting haze across the hall that catch the light */
export function haze(sheets) {
  const uniforms = { uTime: { value: 0 }, uOn: { value: 0 } }
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader:
      'varying vec2 vUv; varying float vDeep; void main() { vUv = uv; vec4 at = modelMatrix * vec4(position, 1.); vDeep = -at.z; gl_Position = projectionMatrix * viewMatrix * at; }',
    fragmentShader: `uniform float uTime, uOn; varying vec2 vUv; varying float vDeep;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
      void main() {
        vec2 p = vUv * vec2(7., 2.6) + vec2(uTime * .035 + vDeep, uTime * .012);
        float n = noise(p) * .6 + noise(p * 2.3 + 4.) * .28 + noise(p * 4.9 + 9.) * .12;
        float edge = smoothstep(0., .3, vUv.y) * smoothstep(1., .35, vUv.y);
        gl_FragColor = vec4(vec3(.2, .115, .05) * smoothstep(.36, .9, n) * edge * uOn, 1.);
      }`,
  })
  const group = new THREE.Group()
  for (let i = 0; i < sheets; i++) {
    const z = -16 - (i * 44) / sheets
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(-z * 3.2, 15).translate(0, -z * 0.27 + 4.5, z), material)
    sheet.frustumCulled = false
    group.add(sheet)
  }
  return { group, uniforms }
}

export function petals() {
  const N = 900,
    geo = new THREE.CircleGeometry(0.13, 6).scale(1, 0.62, 1),
    seed = new Float32Array(N * 4)
  for (let i = 0; i < N * 4; i++) seed[i] = Math.random()
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4))
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
      vertexShader: `attribute vec4 seed; uniform float uTime, uOn; varying vec3 vC;
      void main() {
        float t = uTime * (.6 + seed.w * .8), a = t * 2. + seed.x * 40.;
        vec3 p = position * step(seed.w, uOn);
        p.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.yz; p.xy = mat2(cos(a * .7), sin(a * .7), -sin(a * .7), cos(a * .7)) * p.xy;
        p += vec3((seed.x - .5) * 34. + sin(t + seed.z * 20.) * .8, 13. - mod(seed.y * 15. + t * 1.3, 15.), -4.5 - seed.z * 26.);
        vC = seed.y < .6 ? vec3(.86, .68, .38) : seed.y < .85 ? vec3(.96, .9, .8) : vec3(.5, .08, .14);
        vC *= .7 + .3 * abs(sin(a));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
      fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(pow(vC, vec3(2.2)), 1.); }',
    }),
    N,
  )
  mesh.frustumCulled = false
  return mesh
}

export function microphone() {
  const g = new THREE.Group()
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const x = cv.getContext('2d', { willReadFrequently: true })
  x.fillStyle = '#e9cf9c'
  x.fillRect(0, 0, 128, 128)
  x.strokeStyle = '#5a3d18'
  x.lineWidth = 9
  for (let i = -128; i <= 256; i += 32) {
    x.beginPath()
    x.moveTo(i, 0)
    x.lineTo(i + 128, 128)
    x.moveTo(i + 128, 0)
    x.lineTo(i, 128)
    x.stroke()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(9, 5)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const phys = (color, roughness, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const add = (geo, mat, y) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.y = y
    g.add(m)
    return m
  }
  const ball = add(
    new THREE.SphereGeometry(0.5, 40, 28),
    new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 3,
      roughness: 0.32,
      metalness: 0.75,
    }),
    0,
  )
  ball.scale.y = 1.08
  add(new THREE.CylinderGeometry(0.515, 0.515, 0.13, 40), phys('#d8ac62', 0.22, 1), -0.06)
  add(new THREE.CylinderGeometry(0.4, 0.36, 0.16, 40), phys('#d8ac62', 0.22, 1), -0.5)
  add(new THREE.CylinderGeometry(0.35, 0.2, 1.5, 40), phys('#16090c', 0.28, 0.4), -1.33)
  add(new THREE.CylinderGeometry(0.07, 0.07, 6, 16), phys('#16090c', 0.4, 0.4), -5)
  const sw = add(new THREE.BoxGeometry(0.11, 0.26, 0.08), phys('#d8ac62', 0.25, 1), -1.1)
  sw.position.z = 0.29
  return g
}

/* The velvet curtain you wait behind. Each half gathers towards its own side. */
export function curtain() {
  const uniforms = { uOpen: { value: 0 }, uTime: { value: 0 } }
  const half = side => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3, 3.6, 220, 24).translate(side * 1.47, 0, 0),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...uniforms, uSide: { value: side } },
        vertexShader: `uniform float uOpen, uTime, uSide; varying float vFold; varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            float hem = 1. - uv.y;
            p.x += sin(uTime * .7 + p.y * 1.4) * .018 * hem;
            p.x = mix(p.x, uSide * 2.97, uOpen * (.93 - .16 * hem * (1. - uOpen)));
            vFold = position.x * 21. + sin(position.x * 5.) * 1.6 + uTime * .12;
            p.z += sin(vFold) * (.05 + uOpen * .06);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          }`,
        fragmentShader: `varying float vFold; varying vec2 vUv;
          void main() {
            float ridge = .5 + .5 * cos(vFold - .8);
            vec3 c = mix(vec3(.022, .001, .004), vec3(.2, .006, .022), pow(ridge, 1.6));
            c += vec3(.3, .06, .05) * pow(ridge, 9.) * .35;
            float gold = step(vUv.y, .045) + step(.055, vUv.y) * step(vUv.y, .062);
            c = mix(c, vec3(.6, .36, .12) * (.35 + ridge * .8), gold);
            gl_FragColor = vec4(c * smoothstep(-.35, .75, vUv.y), 1.);
          }`,
      }),
    )
    mesh.frustumCulled = false
    return mesh
  }
  const group = new THREE.Group()
  group.add(half(-1), half(1))
  return { group, uniforms }
}

/* Petals fired out of the mic when you shout */
export function petalCannon() {
  const N = 420,
    seed = new Float32Array(N * 4)
  for (let i = 0; i < N * 4; i++) seed[i] = Math.random()
  const geo = new THREE.CircleGeometry(0.11, 6).scale(1, 0.62, 1)
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4))
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uAge: { value: 9 } },
      vertexShader: `attribute vec4 seed; uniform float uAge; varying vec3 vC;
        void main() {
          float a = uAge * (5. + seed.w * 9.) + seed.x * 40., turn = seed.x * 6.283;
          vec3 p = position;
          p.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.yz;
          p.xz = mat2(cos(a * .6), sin(a * .6), -sin(a * .6), cos(a * .6)) * p.xz;
          // Fast at first, then the air slows it down and gravity takes over.
          float push = (1. - exp(-uAge * 2.6)) / 2.6;
          vec3 v = vec3(cos(turn) * (2. + seed.y * 9.), 9. + seed.z * 11., sin(turn) * (2. + seed.y * 6.) - 5.);
          p += v * push + vec3(sin(uAge * 3. + a) * .2, -1.9 * uAge * uAge * .5, 0.);
          vC = seed.w < .6 ? vec3(.72, .42, .12) : seed.w < .85 ? vec3(.92, .8, .6) : vec3(.22, .01, .02);
          vC *= .55 + .45 * abs(sin(a));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p * step(uAge, 5.), 1.);
        }`,
      fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.); }',
    }),
    N,
  )
  mesh.frustumCulled = false
  return mesh
}
