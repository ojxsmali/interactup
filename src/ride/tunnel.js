import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { beam } from '../hall.js'
import { bulbs, V } from './glow.js'
import { hash, portals } from './land.js'
import { guests } from './people.js'
import { track } from './track.js'

// A flip book on the tunnel wall. Riding past the pictures makes the people in them move: someone sits in
// the dark, stands up, and then the whole hall is on its feet. Every picture is a photo of the same small set.
const GRID = 6,
  COUNT = GRID * GRID
const { smoothstep, lerp } = THREE.MathUtils

// The set: six rows of the hall, with one person in the middle of them.
function rehearsal() {
  const scene = new THREE.Scene(),
    uTime = { value: 0 },
    hers = { uFront: { value: 0 }, uCopy: { value: 1 }, uArms: { value: Array.from({ length: 24 }, () => new THREE.Vector2()) }, uRadius: { value: 2 }, uHero: { value: V(0.3, 0, 0) } },
    theirs = { uFront: { value: 0 }, uRadius: hers.uRadius, uHero: hers.uHero, uBeat: { value: 0.7 } }
  scene.background = new THREE.Color('#12040a')
  const row = (z, y, xs, away) => xs.map(x => ({ at: V(x, y, z), towards: V(x * 0.8, 0, away ? -9 : 30) }))
  const others = [
    ...row(0, 0, [-0.92, 0.92, -1.84, 1.84]),
    ...row(-1.2, 0.36, [-0.46, 0.46, -1.38, 1.38, -2.3, 2.3]),
    ...row(-2.4, 0.72, [0, -0.92, 0.92, -1.84, 1.84, -2.76, 2.76]),
    ...row(-3.6, 1.08, [-0.46, 0.46, -1.38, 1.38, -2.3, 2.3]),
    ...row(1.75, -0.42, [-1.42, -0.5, 0.5, 1.42], true),
  ]
  scene.add(guests([{ at: V(0, 0, 0), towards: V(0, 0, 30), size: 1.02 }], uTime, { chairs: true, controls: hers }), guests(others, uTime, { chairs: true, controls: theirs }))
  const steps = new THREE.Mesh(
    mergeGeometries([1.75, 0, -1.2, -2.4, -3.6].map((z, k) => new THREE.BoxGeometry(9, 0.36, 1.2).translate(0, (k ? k - 1 : -1.17) * 0.36 - 0.18, z))),
    new THREE.MeshLambertMaterial({ color: '#4c0f1b' }),
  )
  const curtain = new THREE.PlaneGeometry(11, 6, 160, 1),
    p = curtain.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 8 + Math.sin(p.getX(i) * 3)) * 0.16)
  curtain.computeVertexNormals()
  const lamp = new THREE.SpotLight('#ffdca0', 0, 12, 0.36, 0.7, 0.6),
    warm = new THREE.HemisphereLight('#ffb878', '#3a0a12', 0.2),
    ray = beam('#ffcf86', 5.4, 1.15)
  lamp.position.set(0.5, 5, 2.4)
  lamp.target.position.set(0, 0.8, 0)
  ray.position.set(0, 5.2, -0.2)
  scene.add(steps, new THREE.Mesh(curtain.translate(0, 3, -5), new THREE.MeshLambertMaterial({ color: '#8a1428' })), lamp, lamp.target, warm, ray)
  const camera = new THREE.PerspectiveCamera(30, 0.83, 0.1, 40)
  // Sets everything for one picture. t is how far the story has come.
  const stage = t => {
    const rise = smoothstep(t, 0.2, 0.46),
      reach = smoothstep(t, 0.5, 0.68),
      full = smoothstep(t, 0.66, 0.98)
    uTime.value = 40 + t * 9
    hers.uFront.value = rise * 0.015
    hers.uArms.value[0].set(reach * (0.94 + 0.05 * Math.sin(t * 70)), reach * (0.88 + 0.06 * Math.cos(t * 60)))
    hers.uArms.value[1].copy(hers.uArms.value[0])
    theirs.uFront.value = full * 1.05
    hers.uRadius.value = lerp(3.4, 6.5, rise) + full * 9
    lamp.intensity = 5 + rise * 34
    warm.intensity = 0.25 + rise * 0.5 + full * 1.9
    ray.material.uniforms.uOn.value = 0.3 + rise * 0.8
    camera.position.set(lerp(-1.5, 0.5, t), lerp(0.95, 1.5, rise) + full * 0.75, lerp(4.4, 5.1, rise) + full * 1.9)
    camera.lookAt(0, lerp(0.72, 0.98, rise) + reach * 0.16 - full * 0.05, -full)
  }
  return { scene, camera, stage }
}

async function flipBook(renderer, plenty, breathe) {
  const [w, h] = plenty ? [340, 410] : [224, 270],
    target = new THREE.WebGLRenderTarget(w * GRID, h * GRID, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, samples: 4 }),
    { scene, camera, stage } = rehearsal()
  await breathe()
  // Drawing into a picture needs its own version of every material, so the target has to be set for this.
  renderer.setRenderTarget(target)
  const ready = renderer.compileAsync(scene, camera)
  renderer.setRenderTarget(null)
  await ready
  target.scissorTest = true
  for (let i = 0; i < COUNT; i++) {
    for (const part of [target.viewport, target.scissor]) part.set((i % GRID) * w, (GRID - 1 - Math.floor(i / GRID)) * h, w, h)
    stage(i / (COUNT - 1))
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    await breathe()
  }
  return target.texture
}

const R = 4.7
export async function tunnel(renderer, plenty, breathe) {
  const [from, to] = portals,
    group = new THREE.Group()
  const pictures = await flipBook(renderer, plenty, breathe)
  const path = new THREE.CatmullRomCurve3(track.slice(from - 9, to + 10).filter((_, i) => i % 6 === 0).map(f => f.p.clone().add(V(0, 1.2, 0))))
  const wall = new THREE.Mesh(
    new THREE.TubeGeometry(path, 140, R, 40),
    new THREE.MeshStandardMaterial({ color: '#5a1a1c', roughness: 0.62, side: THREE.DoubleSide }),
  )
  wall.material.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = uv;')
    // Rows of cut stone, warmed by the pictures.
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWall;')
      .replace(
        '#include <color_fragment>',
        `vec2 brick = vec2(vWall.x * 96., vWall.y * 30.); brick.x += step(1., mod(brick.y, 2.)) * .5;
        vec2 e = abs(fract(brick) - .5) * vec2(1.7, 1.);
        float tone = fract(sin(dot(floor(brick), vec2(12.9, 78.2))) * 437.), worn = fract(sin(dot(floor(brick * 9.), vec2(3.1, 7.7))) * 91.);
        // Rounded edges and an uneven face, so the headlamps catch every stone.
        float bump = (1. - smoothstep(.3, .5, max(e.x - .35, e.y))) * .05 + tone * .025 + worn * .006;
        diffuseColor.rgb *= (.55 + .7 * tone + .12 * worn) * (.3 + .7 * smoothstep(.0, .045, bump));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a1 = cross(dy, normal), a2 = cross(normal, dx);
        float det = dot(dx, a1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(bump) * a1 + dFdy(bump) * a2));`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .6, .32) * (.16 + .75 * max(0., dot(normal, normalize(vec3(.3, .8, .5)))));')
  }
  group.add(wall)

  const pages = [],
    frames = [],
    lamps = []
  for (let i = 0; i < COUNT; i++) {
    const f = track[Math.round(from + 14 + ((to - from - 28) * (i + 0.5)) / COUNT)]
    for (const side of [-1, 1]) {
      const page = new THREE.PlaneGeometry(1.95, 2.35),
        uv = page.attributes.uv
      for (let k = 0; k < uv.count; k++)
        uv.setXY(k, ((i % GRID) + uv.getX(k)) / GRID, 1 - (Math.floor(i / GRID) + 1 - uv.getY(k)) / GRID)
      const at = f.p.clone().addScaledVector(f.right, side * 3.35).addScaledVector(f.up, 1.75)
      // Turned a little towards the rider, so each one can be read on the way in.
      const face = f.right.clone().multiplyScalar(-side).addScaledVector(f.ahead, -0.75).normalize(),
        flat = f.up.clone().cross(face).normalize()
      const place = new THREE.Matrix4().makeBasis(flat, f.up, face).setPosition(at)
      pages.push(page.applyMatrix4(place))
      // A gilt frame, and a small shaded lamp over it.
      for (const [fw, fh, x, y] of [[2.2, 0.13, 0, 1.23], [2.2, 0.13, 0, -1.23], [0.13, 2.4, 1.03, 0], [0.13, 2.4, -1.03, 0]])
        frames.push(new THREE.BoxGeometry(fw, fh, 0.12).translate(x, y, 0.02).applyMatrix4(place))
      frames.push(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 1.46, 0.2).applyMatrix4(place))
      lamps.push(at.clone().addScaledVector(f.up, 1.45))
    }
  }
  await breathe()
  // Timber arches hold the roof up between the pictures.
  const ribs = []
  for (let i = from + 4; i < to; i += Math.round((to - from) / 9)) {
    const f = track[i],
      place = new THREE.Matrix4().compose(f.p.clone().add(V(0, 1.2, 0)), f.turn, V(1, 1, 1))
    ribs.push(new THREE.TorusGeometry(R - 0.12, 0.2, 8, 48).applyMatrix4(place))
    for (let k = 1; k < 12; k++) lamps.push(V(Math.cos((k / 12) * Math.PI) * (R - 0.4), Math.sin((k / 12) * Math.PI) * (R - 0.4), 0).applyMatrix4(place))
  }
  group.add(
    new THREE.Mesh(mergeGeometries(pages), new THREE.MeshBasicMaterial({ map: pictures, color: new THREE.Color(1.5, 1.4, 1.3), side: THREE.DoubleSide, fog: false })),
    new THREE.Mesh(mergeGeometries(frames), new THREE.MeshStandardMaterial({ color: '#c08d46', roughness: 0.35, metalness: 0.8, emissive: '#3a1c08' })),
    new THREE.Mesh(mergeGeometries(ribs), new THREE.MeshStandardMaterial({ color: '#4a2012', roughness: 0.7, emissive: '#1a0804' })),
    bulbs(lamps, 0.6),
  )

  for (const [i, out] of [[from, -1], [to, 1]]) {
    const f = track[i],
      ring = [],
      blocks = [],
      tones = []
    // Two rings of cut stone, with one tall keystone at the top.
    for (const [r, n, long, deep] of [[R + 0.62, 21, 1.35, 1.7], [R + 1.55, 27, 0.7, 1.25]])
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5) / n) * Math.PI * 2 + Math.PI / 2,
          key = k === n - 1 && long > 1 ? 0.5 : 0,
          stone = new RoundedBoxGeometry(long + key + hash(k, 51) * 0.16, ((Math.PI * 2 * r) / n) * 0.965, deep + key + hash(k, 52) * 0.22, 2, 0.09)
        blocks.push(stone.rotateZ(a - Math.PI / n).translate(Math.cos(a - Math.PI / n) * r, Math.sin(a - Math.PI / n) * r, 0))
        const c = new THREE.Color('#8f5a3e').multiplyScalar(0.55 + hash(k, 53) * 0.6)
        for (let i = 0; i < stone.attributes.position.count; i++) tones.push(c.r, c.g, c.b)
      }
    const mouth = mergeGeometries(blocks).setAttribute('color', new THREE.Float32BufferAttribute(tones, 3)),
      frame = new THREE.Mesh(mouth, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.4 }))
    frame.castShadow = frame.receiveShadow = true
    frame.position.copy(track[i + out * 7].p).add(V(0, 1.2, 0))
    frame.quaternion.copy(f.turn)
    for (let k = 0; k <= 26; k++) {
      const a = (k / 26) * Math.PI * 1.3 - 0.47
      ring.push(V(Math.cos(a) * (R + 0.3), Math.sin(a) * (R + 0.3), -out * 0.2 * -5))
    }
    frame.add(bulbs(ring, 0.8))
    group.add(frame)
  }
  return group
}
