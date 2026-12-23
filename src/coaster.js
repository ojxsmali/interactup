import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const N = 1400
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)

// Station, climb, drop, banked turn, loop, hill, and a run into the lights.
const loop = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2
  return V(34 - i * 0.7, 3 + 9 * (1 - Math.cos(a)), -128 - 9 * Math.sin(a))
})
const TRACK = new THREE.CatmullRomCurve3(
  [
    V(0, 3, 14),
    V(0, 3, 0),
    V(0, 6, -14),
    V(0, 19, -34),
    V(0, 27, -48),
    V(1, 26, -57),
    V(3, 14, -70),
    V(8, 4, -84),
    V(19, 3, -99),
    V(31, 3, -112),
    ...loop,
    V(27, 3, -150),
    V(20, 7, -168),
    V(10, 14, -186),
    V(2, 13, -202),
    V(0, 5, -220),
    V(0, 3, -240),
    V(0, 3, -268),
  ],
  false,
  'centripetal',
)

// Where you are and which way is up. Curves push "up" towards their middle, which banks
// the turns and carries you over the loop.
function layTrack() {
  const at = TRACK.getSpacedPoints(N)
  const step = TRACK.getLength() / N
  const ahead = at.map((_, i) =>
    at[Math.min(N, i + 1)]
      .clone()
      .sub(at[Math.max(0, i - 1)])
      .normalize(),
  )
  const pull = ahead.map((_, i) =>
    ahead[Math.min(N, i + 9)]
      .clone()
      .sub(ahead[Math.max(0, i - 9)])
      .divideScalar(18 * step),
  )
  const up = ahead.map((t, i) => {
    const u = UP.clone().addScaledVector(pull[i], 17)
    return u.addScaledVector(t, -u.dot(t)).normalize()
  })
  return at.map((p, i) => ({
    p,
    ahead: ahead[i],
    up: up[i],
    right: ahead[i].clone().cross(up[i]).normalize(),
  }))
}

const glowing = color => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.7) })

function rails(track) {
  const tube = (side, drop, r, color) =>
    new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          track
            .filter((_, i) => i % 5 === 0)
            .map(f => f.p.clone().addScaledVector(f.right, side).addScaledVector(f.up, -drop)),
        ),
        900,
        r,
        6,
      ),
      new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.7 }),
    )
  const ties = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.7, 0.1, 0.22),
    new THREE.MeshStandardMaterial({ color: '#b7a079', roughness: 0.6 }),
    N / 5,
  )
  const posts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.13, 0.2, 1, 7),
    new THREE.MeshStandardMaterial({ color: '#3a0c17', roughness: 0.6 }),
    N / 20,
  )
  const m = new THREE.Matrix4(),
    hidden = new THREE.Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < N / 5; i++) {
    const f = track[i * 5]
    ties.setMatrixAt(
      i,
      m
        .makeBasis(f.right, f.up, f.ahead.clone().negate())
        .setPosition(f.p.clone().addScaledVector(f.up, -0.12)),
    )
  }
  for (let i = 0; i < N / 20; i++) {
    const { p, up } = track[i * 20]
    posts.setMatrixAt(i, up.y > 0.55 ? m.makeScale(1, p.y, 1).setPosition(p.x, p.y / 2 - 0.4, p.z) : hidden)
  }
  return [
    tube(-0.7, 0, 0.09, '#dfb468'),
    tube(0.7, 0, 0.09, '#dfb468'),
    tube(0, 0.5, 0.2, '#5a0f20'),
    ties,
    posts,
  ]
}

function bulbs(points, size, color = '#f0c47c') {
  return new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.PointsMaterial({
      color: new THREE.Color(color).multiplyScalar(2),
      size,
      map: dot(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
}

let dotTexture
function dot() {
  if (dotTexture) return dotTexture
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }),
    x = c.getContext('2d')
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.25, '#fffc')
  g.addColorStop(1, '#fff0')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return (dotTexture = new THREE.CanvasTexture(c))
}

// A painted arch you ride through, square to the track.
function gate(frame, text) {
  const g = new THREE.Group()
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 256 }),
    x = c.getContext('2d')
  x.fillStyle = '#220810'
  x.fillRect(0, 0, 1024, 256)
  x.strokeStyle = '#cda45e'
  x.lineWidth = 5
  x.strokeRect(14, 14, 996, 228)
  x.fillStyle = '#f5eddf'
  x.textAlign = 'center'
  x.font = '600 120px "Bodoni Moda Variable"'
  x.font = `600 ${Math.min(140, (120 * 880) / x.measureText(text).width)}px "Bodoni Moda Variable"`
  x.fillText(text, 512, 172)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 2.4),
    new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }),
  )
  board.position.y = 6.4
  g.add(board)
  const spots = []
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 11, 12), glowing('#4a1c14'))
    post.position.set(side * 4.8, 2, 0)
    g.add(post)
    for (let y = -3; y < 7.6; y += 0.75) spots.push(V(side * 4.8, y, 0.3))
  }
  for (let i = -6; i <= 6; i++) spots.push(V(i * 0.78, 7.75, 0.2), V(i * 0.78, 5.05, 0.2))
  g.add(bulbs(spots, 0.75))
  g.position.copy(frame.p)
  g.lookAt(frame.p.clone().sub(V(frame.ahead.x, 0, frame.ahead.z)))
  return g
}

// What people throw at you on the way: [where on the track, metres to the right, metres up, words, size]
const SHOUTS = [
  [0.27, -5, 2.5, 'I disagree!'],
  [0.35, 5, 3, 'Says who?'],
  ...['Why you?', 'Really?', 'Prove it.', 'And then?', 'Since when?', 'Are you sure?', 'Last question!'].map(
    (text, i) => [0.455 + i * 0.023, i % 2 ? 2.5 : -2.5, 0.3, text, 0.55],
  ),
  [0.8, -5, 2.5, 'Ha ha!'],
  [0.85, 5, 3, 'Ha ha ha!'],
]

function shout(frame, side, height, text, size = 1) {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 256 }),
    x = c.getContext('2d')
  x.font = '800 150px "Bodoni Moda Variable"'
  x.textAlign = 'center'
  x.fillStyle = '#ecd6a6'
  x.fillText(text, 512, 175)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }),
  )
  sign.scale.setScalar(size)
  sign.position.copy(frame.p).addScaledVector(frame.right, side).addScaledVector(frame.up, height)
  sign.setRotationFromMatrix(
    new THREE.Matrix4().makeBasis(frame.right, frame.up, frame.ahead.clone().negate()),
  )
  return sign
}

function sky() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(380, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader:
        'varying float vH; void main() { vH = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float vH;
        void main() {
          vec3 c = mix(vec3(.13, .02, .022), vec3(.035, .004, .01), smoothstep(0., .28, vH));
          c = mix(c, vec3(.006, .002, .004), smoothstep(.25, .9, vH));
          c += vec3(.34, .15, .05) * exp(-abs(vH) * 16.);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
}

// Arches of bulbs over the last stretch, ending in a lit stage.
function finale(track) {
  const g = new THREE.Group()
  const colors = ['#e0ab5c', '#fff0d0']
  const arch = (centre, r, color, size) => {
    const n = Math.round(r * 5)
    const at = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI
      return V(centre.x + Math.cos(a) * r, centre.y - 1 + Math.sin(a) * r, centre.z)
    })
    return bulbs(at, size, color)
  }
  for (let i = 0; i < 13; i++) g.add(arch(track[Math.round((0.9 + i * 0.0075) * N)].p, 5, colors[i % 2], 0.8))
  const stage = V(0, 1, -306)
  for (let i = 0; i < 9; i++) g.add(arch(stage, 9 + i * 2.6, colors[i % 2], 1.7))
  return g
}

function fireworks() {
  const spots = [
    [-38, 48, -150],
    [70, 52, -135],
    [-30, 40, -250],
    [34, 46, -290],
    [-4, 58, -330],
    [30, 44, -60],
  ]
  const colors = ['#e0ab5c', '#fff0d0']
  const bursts = spots.map(([x, y, z], i) => {
    const rays = Array.from({ length: 170 }, (_, k) => {
      const h = 1 - (2 * (k + 0.5)) / 170,
        a = k * 2.39996
      return V(Math.cos(a) * Math.sqrt(1 - h * h), h, Math.sin(a) * Math.sqrt(1 - h * h))
    })
    const burst = bulbs(rays, 2, colors[i % 2])
    burst.material.fog = false
    burst.position.set(x, y, z)
    return burst
  })
  const tick = time =>
    bursts.forEach((b, i) => {
      const age = (time / 3.2 + i * 0.37) % 1
      b.scale.setScalar(1 + 17 * (1 - (1 - age) ** 3))
      b.position.y = spots[i][1] - age * age * 7
      b.material.opacity = Math.max(0, 1 - age * 1.25)
    })
  return { bursts, tick }
}

function fairground() {
  const g = new THREE.Group(),
    spots = []
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(420, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#16070b' }),
  )
  ground.position.set(0, -0.6, -120)
  g.add(ground)
  const tint = ['#5a0f20', '#d6bd92', '#3b1820', '#a87c3e']
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1,
      x = side * (24 + ((i * 47) % 70)) + 10,
      z = 20 - ((i * 71) % 300),
      r = 4 + ((i * 13) % 5)
    if (x > 8 && x < 52 && z < -72 && z > -165) continue
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(r, r * 0.9, 10),
      new THREE.MeshStandardMaterial({
        color: tint[i % 4],
        emissive: tint[i % 4],
        emissiveIntensity: 0.22,
        flatShading: true,
      }),
    )
    roof.position.set(x, r * 0.9 + 2, z)
    g.add(roof)
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2
      spots.push(V(x + Math.cos(a) * r, r * 0.45 + 2, z + Math.sin(a) * r))
    }
  }
  // Paper lanterns drifting over the fair.
  for (let i = 0; i < 260; i++)
    spots.push(V(((i * 97) % 260) - 130, 26 + ((i * 53) % 60), 40 - ((i * 131) % 380)))
  g.add(bulbs(spots, 1.1))
  return g
}

function bigWheel() {
  const g = new THREE.Group(),
    spots = [],
    R = 21
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2
    spots.push(V(Math.cos(a) * R, Math.sin(a) * R, 0))
    if (i % 9 === 0) for (let r = 2; r < R; r += 1.5) spots.push(V(Math.cos(a) * r, Math.sin(a) * r, 0))
  }
  g.add(bulbs(spots, 1.5), new THREE.Mesh(new THREE.TorusGeometry(R, 0.25, 8, 90), glowing('#7a5226')))
  g.position.set(-46, 23, -118)
  g.rotation.y = 0.75
  return g
}

function cart() {
  const g = new THREE.Group()
  const paint = new THREE.MeshStandardMaterial({ color: '#4e0c1b', roughness: 0.25, metalness: 0.3 }),
    trim = new THREE.MeshStandardMaterial({ color: '#d8ac62', roughness: 0.22, metalness: 1 })
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.75, 28, 16).scale(1, 0.55, 1.1), paint)
  nose.position.set(0, -1.12, -1.75)
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 1.3, 6, 12).rotateZ(Math.PI / 2), trim)
  bar.position.set(0, -0.72, -1.25)
  g.add(nose, bar)
  return g
}

export function createCoaster(canvas, labels) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new THREE.Scene()
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture // something for the gold to reflect
  scene.environmentIntensity = 0.5
  scene.fog = new THREE.Fog('#2a0d12', 60, 330)
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 500)
  const track = layTrack(),
    wheel = bigWheel()
  const sun = new THREE.DirectionalLight('#ffd58a', 2.6)
  sun.position.set(-20, 40, 30)
  scene.add(
    new THREE.HemisphereLight('#ffd9a0', '#3a0c17', 1.8),
    sun,
    ...rails(track),
    fairground(),
    wheel,
    camera,
  )
  scene.add(
    bulbs(
      track
        .filter((_, i) => i % 7 === 0)
        .flatMap(f => [-0.95, 0.95].map(s => f.p.clone().addScaledVector(f.right, s))),
      0.55,
    ),
  )
  camera.add(cart())
  const gates = labels.map(([at, text]) => gate(track[Math.round(at * N)], text))
  const dome = sky(),
    show = fireworks()
  scene.add(dome, finale(track), ...show.bursts, ...gates)
  for (const [at, ...sign] of SHOUTS) scene.add(shout(track[Math.round(at * N)], ...sign))

  let to = 0,
    p = 0,
    speed = 0
  const basis = new THREE.Matrix4(),
    aim = new THREE.Quaternion(),
    clock = new THREE.Timer()
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    camera.aspect = canvas.clientWidth / canvas.clientHeight
  }
  new ResizeObserver(resize).observe(canvas)
  resize()

  function frame() {
    clock.update()
    const dt = Math.min(clock.getDelta(), 0.033),
      before = p
    p += (to - p) * Math.min(1, dt * 4)
    speed += ((Math.abs(p - before) / dt) * 34 - speed) * Math.min(1, dt * 4)
    const f = track[Math.min(N, Math.floor(p * N))],
      g = track[Math.min(N, Math.floor(p * N) + 1)],
      mix = (p * N) % 1
    basis.makeBasis(f.right, f.up, f.ahead.clone().negate())
    aim.setFromRotationMatrix(basis)
    camera.quaternion.slerp(aim, Math.min(1, dt * 9))
    camera.position.lerpVectors(f.p, g.p, mix).addScaledVector(f.up, 1.55)
    camera.fov = (camera.aspect < 0.8 ? 74 : 62) + Math.min(16, speed * 2)
    camera.updateProjectionMatrix()
    dome.position.copy(camera.position)
    // The first gate waits until the headline in front of it has gone.
    gates[0].visible = p > 0.03
    show.tick(clock.getElapsed())
    wheel.rotation.z += dt * 0.12
    renderer.render(scene, camera)
  }
  new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null)).observe(
    canvas,
  )
  return { ride: v => (to = v) }
}
