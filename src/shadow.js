import * as THREE from 'three'

// Stage fear, standing behind the crowd. Your voice cracks it, then it breaks into gold that becomes the stars.
const TALL = 13.5,
  FLOOR = 2.6,
  DISTANCE = 23.5, // it stands along the back wall of the small room
  PIECES = 4200,
  SKY = 118

// Where a point of the figure (in body heights, feet at 0) sits in the hall.
const place = (x, y) => {
  const a = (x * TALL) / DISTANCE
  return [Math.sin(a) * DISTANCE, FLOOR + y * TALL, -Math.cos(a) * DISTANCE]
}

function figure(uniforms) {
  const geo = new THREE.PlaneGeometry(3.4, 1.25, 80, 24).translate(0, 0.56, 0)
  geo.setAttribute('body', geo.attributes.position.clone())
  const at = geo.attributes.position
  for (let i = 0; i < at.count; i++) at.setXYZ(i, ...place(at.getX(i), at.getY(i)))
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms,
      vertexShader: `attribute vec3 body; uniform float uLoom; varying vec2 vAt;
        void main() {
          vAt = body.xy;
          // It leans over the crowd when you go quiet.
          vec3 p = position;
          p.xz *= 1. - smoothstep(.2, 1.1, body.y) * (.06 + uLoom * .2);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `uniform float uTime, uDread, uCrack, uVoice, uLoom, uBeat; varying vec2 vAt;
        vec2 hash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i).x, hash(i + vec2(1., 0.)).x, f.x), mix(hash(i + vec2(0., 1.)).x, hash(i + 1.).x, f.x), f.y);
        }
        float smoke(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
        float blob(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.) * min(r.x, r.y); }
        float limb(vec2 p, vec2 a, vec2 b, float ra, float rb) {
          vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.);
          return length(p - a - d * h) - mix(ra, rb, h);
        }
        float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
        float figure(vec2 p) {
          float sway = sin(uTime * .7) * .02;
          p.x -= sway * p.y;
          float d = blob(p, vec2(0., .84), vec2(.092, .125));
          d = join(d, limb(p, vec2(0., .76), vec2(0., .6), .05, .1), .08);
          d = join(d, blob(p, vec2(0., .56), vec2(.3, .13)), .1);
          d = join(d, limb(p, vec2(0., .5), vec2(0., -.1), .2, .33), .14);
          vec2 m = vec2(abs(p.x), p.y);
          float lift = uLoom * .1 + sin(uTime * .9 + sign(p.x)) * .018;
          vec2 elbow = vec2(.62, .74 + lift), hand = vec2(.98, .55 + lift * 1.7);
          d = join(d, limb(m, vec2(.24, .6), elbow, .085, .045), .07);
          d = join(d, limb(m, elbow, hand, .045, .03), .04);
          for (int i = 0; i < 4; i++) {
            float k = float(i);
            vec2 knuckle = hand + vec2(-.05 + k * .062, -.1 + abs(k - 1.5) * .018);
            vec2 tip = knuckle + vec2((k - 1.8) * .022, -.13 + .015 * sin(uTime * 1.6 + k * 1.3));
            d = min(d, min(limb(m, hand, knuckle, .022, .015), limb(m, knuckle, tip, .015, .002)));
          }
          return d;
        }
        // Distance to the nearest edge of a broken-glass pattern.
        float cracks(vec2 p) {
          vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y)); float d = length(g + hash(i + g) - f);
            if (d < a) { b = a; a = d; } else if (d < b) b = d;
          }
          return b - a;
        }
        void main() {
          vec2 p = vAt;
          float drift = smoke(p * 5. + vec2(0., -uTime * .35));
          float d = figure(p + (drift - .5) * .035) + (1. - uDread) * .16;
          float body = 1. - smoothstep(-.012, .012 + (1. - min(1., p.y + .25)) * .1, d);
          float edge = smoothstep(1.62, 1.1, abs(p.x)) * smoothstep(1.17, .98, p.y);
          // Light behind it, so the dark has a shape.
          float halo = exp(-max(d, 0.) * 5.5) * (.55 + drift * .7) * (1. + uBeat * .5);
          vec3 back = mix(vec3(.16, .008, .02), vec3(.62, .22, .055), exp(-max(d, 0.) * 13.)) * halo;
          // The voice splits it open from the heart outwards.
          float spread = uCrack * 1.45 - length((p - vec2(0., .56)) * vec2(.95, 1.2));
          float line = cracks(p * vec2(9., 8.) + drift * .5);
          float open = smoothstep(0., .22, spread) * (1. - smoothstep(0., .03 + uCrack * .05 + uVoice * .05, line));
          vec3 gold = vec3(2.1, 1.05, .32) * open * (.45 + uVoice * 1.6);
          vec2 e = vec2(abs(p.x) - .038, p.y - .845 - abs(p.x) * .3);
          float eye = 1. - smoothstep(.6, 1., length(e / vec2(.021, .0075)));
          vec3 inside = vec3(.004, 0., .001) + gold + vec3(2.2, 1.35, .6) * eye * (.7 + uBeat * .8);
          float seen = uDread * edge;
          gl_FragColor = vec4(mix(back, inside, body) * seen, body * seen);
        }`,
    }),
  )
  mesh.frustumCulled = false
  return mesh
}

// A random point somewhere on the figure, so the pieces start where it stood.
function onBody() {
  const r = Math.random,
    spread = k => (r() + r() - 1) * k
  const part = r()
  if (part < 0.12) return [spread(0.09), 0.84 + spread(0.12)]
  if (part < 0.6) return [spread(0.32), 0.05 + r() * 0.62]
  const side = r() < 0.5 ? -1 : 1,
    t = r()
  if (part < 0.8) return [side * (0.24 + t * 0.38), 0.6 + t * 0.14 + spread(0.07)]
  return [side * (0.62 + t * 0.4), 0.74 - t * 0.3 + spread(0.05)]
}

function pieces() {
  const from = new Float32Array(PIECES * 3),
    star = new Float32Array(PIECES * 3),
    seed = new Float32Array(PIECES * 4).map(() => Math.random())
  for (let i = 0; i < PIECES; i++) {
    from.set(place(...onBody()), i * 3)
    // Most of the stars end up in the part of the sky you are facing.
    const ahead = Math.random() < 0.7,
      turn = Math.PI + (Math.random() - 0.5) * (ahead ? 2 : Math.PI * 2),
      up = 0.14 + Math.random() * (ahead ? 0.5 : 0.8),
      flat = Math.sqrt(1 - up * up)
    star.set([Math.sin(turn) * flat * SKY, up * SKY, Math.cos(turn) * flat * SKY], i * 3)
  }
  const geo = new THREE.CircleGeometry(1, 4)
  geo.setAttribute('from', new THREE.InstancedBufferAttribute(from, 3))
  geo.setAttribute('star', new THREE.InstancedBufferAttribute(star, 3))
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4))
  const uniforms = { uAge: { value: -1 }, uTime: { value: 0 } }
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms,
      vertexShader: `attribute vec3 from, star; attribute vec4 seed; uniform float uAge, uTime; varying vec3 vC;
        void main() {
          float t = max(uAge, 0.);
          vec3 out_ = normalize(from - vec3(0., 10., -25.) + (seed.xyz - .5) * 5.);
          vec3 fly = from + (out_ * (7. + seed.w * 22.) + vec3(0., 3., 3. + seed.x * 11.)) * (1. - exp(-t * 1.7)) / 1.7;
          fly.y -= t * t * .55;
          float rise = smoothstep(1.6 + seed.x * 1.4, 4.4 + seed.y * 1.8, t);
          rise *= rise;
          float a = t * (2. + seed.w * 7.) * (1. - rise) + seed.y * 40.;
          vec3 p = position * vec3(1., .4 + seed.z * .8, 1.) * mix(.06 + seed.w * seed.w * .2, .16 + pow(seed.w, 7.) * .42, rise);
          p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
          p.yz = mat2(cos(a * .8), sin(a * .8), -sin(a * .8), cos(a * .8)) * mix(p.yz, vec2(p.y, 0.), rise);
          float glint = pow(abs(sin(a * 1.3 + seed.z * 9.)), 5.);
          float twinkle = .5 + .5 * sin(uTime * (.6 + seed.x * 1.8) + seed.z * 60.);
          vC = mix(vec3(.55, .27, .06) + vec3(1.9, 1.15, .45) * glint, vec3(2., 1.65, 1.1) * (.3 + twinkle * .9), rise);
          vec4 m = viewMatrix * vec4(mix(fly, star, rise), 1.);
          // Stars turn to face you, pieces tumble freely.
          m.xyz += mix(p, position * length(p) * .9, rise) * step(0., uAge);
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.); }',
    }),
    PIECES,
  )
  mesh.frustumCulled = false
  return { mesh, uniforms }
}

export function createShadow({ uTime, uVoice, uBeat }) {
  const uniforms = {
    uTime,
    uVoice,
    uBeat,
    uDread: { value: 0 },
    uCrack: { value: 0 },
    uLoom: { value: 0 },
  }
  const body = figure(uniforms),
    gold = pieces()
  gold.uniforms.uTime = gold.mesh.material.uniforms.uTime = uTime
  let here = false
  return {
    body,
    gold: gold.mesh,
    get dread() {
      return uniforms.uDread.value
    },
    // Fits the figure between the words and the heads of the crowd.
    fit(size, turn) {
      body.rotation.y = turn
      body.scale.set(size, size, 1)
      body.position.y = FLOOR * (1 - size)
    },
    rise: () => (here = true),
    leave: () => (here = false),
    reset() {
      here = false
      gold.uniforms.uAge.value = -1
      uniforms.uDread.value = uniforms.uCrack.value = 0
    },
    shatter(still) {
      here = false
      uniforms.uDread.value = 0
      gold.uniforms.uAge.value = still ? 9 : 0
    },
    // damage: 0 is whole, 1 is about to break. speaking: whether the voice is holding it back.
    update(dt, damage, speaking) {
      const move = (u, to, speed) => (u.value += (to - u.value) * Math.min(1, dt * speed))
      move(uniforms.uDread, +here, 1.6)
      move(uniforms.uCrack, damage, 4)
      move(uniforms.uLoom, speaking ? 0 : 1, speaking ? 3 : 0.9)
      if (gold.uniforms.uAge.value >= 0) gold.uniforms.uAge.value += dt
      body.visible = uniforms.uDread.value > 0.01
      gold.mesh.visible = gold.uniforms.uAge.value >= 0
    },
  }
}
