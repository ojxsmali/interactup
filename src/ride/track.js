import * as THREE from 'three'

export const N = 2600
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)
const LOOP_R = 13

// A full circle that starts at `from`, travels along `way` and slides sideways so it clears itself.
function loop(from, way, slide) {
  const side = way.clone().cross(UP)
  return Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2
    return from
      .clone()
      .addScaledVector(way, Math.sin(a) * LOOP_R + (i / 12) * 5)
      .addScaledVector(side, (i / 12) * slide)
      .add(V(0, (1 - Math.cos(a)) * LOOP_R, 0))
  })
}
const LAKE_WAY = V(-0.42, 0, -0.907).normalize(),
  LOOP_AT = V(27, 4, -266),
  after = LOOP_AT.clone().addScaledVector(LAKE_WAY, 5).addScaledVector(LAKE_WAY.clone().cross(UP), 6)

// Named places on the way. Everything else is positioned from these.
const PLACES = {
  lift: V(0, 4, -14),
  crest: V(3, 48, -108),
  drop: V(17, 40, -132),
  canyon: V(50, 5, -180),
  bend: V(60, 4, -204),
  lake: V(41, 4, -238),
  loop: LOOP_AT,
  shore: after.clone().addScaledVector(LAKE_WAY, 24),
  tunnel: V(-10, 9, -344),
  light: V(-26, 21, -430),
  hop: V(-16, 26, -456),
  dip: V(-4, 9, -490),
  hop2: V(3, 18, -520),
  fair: V(0, 4, -556),
  curtain: V(0, 3.4, -618),
}
const p = PLACES
const PATH = new THREE.CatmullRomCurve3(
  [
    V(0, 2.4, 22),
    V(0, 2.4, 2),
    p.lift,
    V(0, 14, -36),
    V(0, 26, -60),
    V(0, 38, -84),
    p.crest,
    p.drop,
    V(33, 20, -154),
    p.canyon,
    p.bend,
    V(55, 3.6, -222),
    p.lake,
    ...loop(LOOP_AT, LAKE_WAY, 6),
    p.shore,
    p.tunnel,
    V(-24, 13, -372),
    V(-31, 17, -402),
    p.light,
    p.hop,
    p.dip,
    p.hop2,
    p.fair,
    V(0, 3.4, -588),
    p.curtain,
    V(0, 3.4, -650),
  ],
  false,
  'centripetal',
)
PATH.arcLengthDivisions = 5000 // the default is too rough and makes the speed uneven

const at = PATH.getSpacedPoints(N)
export const LENGTH = PATH.getLength()
const STEP = LENGTH / N
const near = (list, i) => list[Math.max(0, Math.min(N, i))]

// The sample closest to a named place.
export const where = Object.fromEntries(
  Object.entries(PLACES).map(([name, spot]) => {
    let best = 0
    at.forEach((q, i) => {
      if (q.distanceToSquared(spot) < at[best].distanceToSquared(spot)) best = i
    })
    return [name, best]
  }),
)
where.loopEnd = where.loop + Math.round((LOOP_R * Math.PI * 2 + 6) / STEP)

function smooth(list, reach) {
  return list.map((_, i) => {
    const sum = V(0, 0, 0)
    for (let k = -reach; k <= reach; k++) sum.addScaledVector(near(list, i + k), reach + 1 - Math.abs(k))
    return sum.normalize()
  })
}

const ahead = at.map((_, i) =>
  near(at, i + 1)
    .clone()
    .sub(near(at, i - 1))
    .normalize(),
)
// Which way is up. Bends lean the cart into the turn, and only the loop may turn it over.
const up = smooth(
  ahead.map((t, i) => {
    const pull = near(ahead, i + 14)
      .clone()
      .sub(near(ahead, i - 14))
      .divideScalar(28 * STEP)
    const inLoop =
      THREE.MathUtils.smoothstep(i, where.loop - 20, where.loop + 50) *
      (1 - THREE.MathUtils.smoothstep(i, where.loopEnd - 50, where.loopEnd + 20))
    pull.y *= inLoop
    const u = UP.clone().addScaledVector(pull, 20 + inLoop * 14)
    return u.addScaledVector(t, -u.dot(t)).normalize()
  }),
  16,
)
export const track = at.map((q, i) => {
  const u = up[i].clone().addScaledVector(ahead[i], -up[i].dot(ahead[i])).normalize()
  const right = ahead[i].clone().cross(u).normalize()
  return {
    p: q,
    ahead: ahead[i],
    up: u,
    right,
    turn: new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(right, u, ahead[i].clone().negate()),
    ),
  }
})

// Speed from height, like a real cart: a slow chain up, then gravity, then the brakes.
const top = at[where.crest].y
export const speed = at.map((q, i) => {
  const lift = THREE.MathUtils.lerp(6, 10, THREE.MathUtils.smoothstep(i, 0, where.lift))
  if (i <= where.crest) return lift
  const fallen = top - q.y - (i - where.crest) * STEP * 0.018
  const free = Math.sqrt(100 + 2 * 9.8 * Math.max(0, fallen))
  return THREE.MathUtils.lerp(free, 7, THREE.MathUtils.smoothstep(i, where.fair, where.curtain))
})
const clock = [0]
for (let i = 1; i <= N; i++) clock.push(clock[i - 1] + (STEP * 2) / (speed[i] + speed[i - 1]))
export const SECONDS = clock[N]

// How far down the page (0 to 1) you reach a sample, and back again.
export const when = i => clock[Math.round(i)] / SECONDS
export function sampleAt(progress) {
  const t = Math.min(1, Math.max(0, progress)) * SECONDS
  let lo = 0,
    hi = N
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (clock[mid] > t) hi = mid
    else lo = mid
  }
  return lo + (t - clock[lo]) / (clock[hi] - clock[lo])
}
