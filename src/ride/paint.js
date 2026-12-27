import * as THREE from 'three'

// Every surface in the ride is made here in code: cracked stone, stony soil, needles, leaves and roof tiles.
const NOISE = `
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p, vec2 per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h2(mod(i, per)), h2(mod(i + vec2(1., 0.), per)), f.x), mix(h2(mod(i + vec2(0., 1.), per)), h2(mod(i + 1., per)), f.x), f.y); }
  float fbm(vec2 p, vec2 per) { float s = 0., a = .5; for (int k = 0; k < 6; k++) { s += a * n2(p, per); p *= 2.; per *= 2.; a *= .5; } return s; }
  // Nearest and second nearest stone, and a random number for the nearest one.
  vec3 stones(vec2 p, vec2 per, out vec2 off) { vec2 i = floor(p), f = fract(p); vec3 best = vec3(9., 9., 0.);
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
      vec2 g = vec2(x, y), id = mod(i + g, per), o = g + vec2(h2(id), h2(id + 31.7)) - f; float d = dot(o, o);
      if (d < best.x) { best = vec3(d, best.x, h2(id + 7.3)); off = o; } else if (d < best.y) best.y = d; }
    return vec3(sqrt(best.xy), best.z); }`

const HEIGHTS = {
  rock: `
    vec2 bend = vec2(fbm(vUv * 4., vec2(4.)), fbm(vUv * 4. + 40., vec2(4.))) - .5, off, small;
    vec3 a = stones(vUv * vec2(4., 6.) + bend * 1.5, vec2(4., 6.), off);
    vec3 b = stones(vUv * vec2(11., 17.) + bend * 2.6, vec2(11., 17.), small);
    float turn = a.z * 6.28, turn2 = b.z * 6.28;
    float block = a.z * .5 + dot(off, vec2(cos(turn), sin(turn))) * .55;
    float chip = b.z * .5 + dot(small, vec2(cos(turn2), sin(turn2))) * .5;
    float layers = n2(vec2(vUv.x * 3., vUv.y * 38. + bend.x * 9.), vec2(3., 38.));
    h = block * .42 + chip * .17 + layers * .13 + fbm(vUv * 9., vec2(9.)) * .34;
    h += (n2(vUv * 96., vec2(96.)) - .5) * .07;
    h -= .19 * (1. - smoothstep(.0, .07, a.y - a.x)) * smoothstep(.35, .6, a.z + bend.x) + .08 * (1. - smoothstep(.0, .1, b.y - b.x));`,
  soil: `
    vec2 off; h = fbm(vUv * 7., vec2(7.)) * .5 + n2(vUv * 90., vec2(90.)) * .07;
    for (int k = 0; k < 3; k++) {
      float per = k == 0 ? 9. : k == 1 ? 21. : 44.;
      vec3 s = stones(vUv * per, vec2(per), off);
      float r = s.z * .62 - .2;
      h += (k == 0 ? .55 : k == 1 ? .34 : .17) * sqrt(max(0., r * r - s.x * s.x) * step(0., r)) * 1.7;
    }`,
}

// Bakes one surface on the graphics card. Red and green hold the slope, blue the height, alpha how deep a gap is.
async function bake(renderer, height, steep, size) {
  const target = options => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, ...options }),
    raw = target({ type: THREE.HalfFloatType, format: THREE.RGBAFormat }),
    done = target({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }),
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
    eye = new THREE.Camera()
  const pass = async (to, body, uniforms) => {
    quad.material = new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D uRaw; ${NOISE} void main() { ${body} }`,
    })
    // The target is set while it compiles, because the material depends on what it draws into.
    renderer.setRenderTarget(to)
    const ready = renderer.compileAsync(quad, eye)
    renderer.setRenderTarget(null)
    await ready
    renderer.setRenderTarget(to)
    renderer.render(quad, eye)
    renderer.setRenderTarget(null)
    quad.material.dispose()
  }
  await pass(raw, `float h; ${height} gl_FragColor = vec4(h);`, {})
  await pass(
    done,
    `vec2 e = vec2(${(1 / size).toFixed(8)}, 0.);
     #define H(o) texture2D(uRaw, vUv + o).r
     vec2 slope = vec2(H(-e.xy) - H(e.xy), H(-e.yx) - H(e.yx)) * ${steep.toFixed(1)};
     float around = 0.; for (int k = 0; k < 12; k++) { float a = float(k) * .5236; around += H(vec2(cos(a), sin(a)) * (k % 2 == 0 ? .012 : .03)); }
     float h = H(vec2(0.));
     gl_FragColor = vec4(slope / sqrt(1. + dot(slope, slope)) * .5 + .5, clamp(h, 0., 1.), clamp(.5 + (h - around / 12.) * 2.2, 0., 1.));`,
    { uRaw: { value: raw.texture } },
  )
  raw.dispose()
  quad.geometry.dispose()
  return done.texture
}

export async function surfaces(renderer, plenty) {
  const size = plenty ? 1024 : 512
  return { uRock: { value: await bake(renderer, HEIGHTS.rock, size / 42, size) }, uSoil: { value: await bake(renderer, HEIGHTS.soil, size / 34, size) } }
}

// Stone, soil and snow for anything standing in the world: the land, the boulders and the arches.
// `kind` 1 is land, which has soil on its level parts. Anything else is bare stone.
export function stony(material, { maps, light, kind = 0, doors, extra = '' }) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, maps, { uDawn: light.uDawn, uPool: light.uPool }, doors && { uDoors: { value: doors } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${kind ? 'attribute float shade;' : ''} varying vec3 vAt, vFace; varying float vShade;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        mat4 place = modelMatrix;
        #ifdef USE_INSTANCING
          place = place * instanceMatrix;
        #endif
        vAt = (place * vec4(position, 1.)).xyz; vFace = mat3(place) * normal; vShade = ${kind ? 'shade' : '1.'};`,
      )
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAt, vFace; varying float vShade; uniform float uDawn; uniform vec2 uPool; uniform sampler2D uRock, uSoil; ${doors ? 'uniform vec3 uDoors[2];' : ''}
        float wet;
        ${NOISE}
        float blot(vec2 p) { return n2(p, vec2(4096.)) * .65 + n2(p * 2.7 + 5., vec2(4096.)) * .35; }`,
      )
      .replace(
        '#include <color_fragment>',
        `${doors ? 'for (int i = 0; i < 2; i++) if (distance(vAt, uDoors[i]) < 5.6 && vAt.y > uDoors[i].y - 2.3) discard;' : ''}
        vec3 face = normalize(vFace), w = pow(abs(face), vec3(5.)); w /= w.x + w.y + w.z;
        float away = distance(vAt, cameraPosition), big = blot(vAt.xz * .045), mid = blot(vAt.xz * .21 + vAt.y * .13);
        // Two sizes of the same stone, so the pattern never shows that it repeats.
        #define SIDES(map, k) (texture2D(map, vAt.zy * k) * w.x + texture2D(map, vAt.xz * k + .37) * w.y + texture2D(map, vAt.xy * k + .71) * w.z)
        #define SLOPE(map, k) (vec3(0., (texture2D(map, vAt.zy * k).yx - .5)) * w.x + vec3(texture2D(map, vAt.xz * k + .37).x - .5, 0., texture2D(map, vAt.xz * k + .37).y - .5) * w.y + vec3(texture2D(map, vAt.xy * k + .71).xy - .5, 0.) * w.z)
        vec4 far4 = SIDES(uRock, .031), near4 = SIDES(uRock, .13);
        float close = smoothstep(26., 5., away); vec4 grain = SIDES(uRock, .57);
        float gap = far4.a * .4 + near4.a * .6, bump = far4.b * .6 + near4.b * .4; gap += (grain.a - .5) * .7 * close; bump += (grain.b - .5) * .3 * close;
        // Bands of old sea floor: oxblood, rust, ochre and a few pale ones, tilted a little and broken up.
        float bed = vAt.y * .34 + vAt.x * .012 - vAt.z * .008 + (blot(vAt.xz * .03 + 9.) - .5) * 4. + (bump - .5) * .9, seam = fract(bed);
        float band = h2(vec2(floor(bed), 3.)), next = h2(vec2(floor(bed) + 1., 3.));
        band = mix(band, next, smoothstep(.72, 1., seam));
        vec3 rock = mix(vec3(.052, .011, .017), vec3(.27, .072, .05), smoothstep(.05, .6, band));
        rock = mix(rock, vec3(.45, .2, .1), smoothstep(.62, .95, band));
        rock *= (.42 + 1.15 * bump) * (.72 + .5 * mid);
        rock *= mix(1., .55, smoothstep(.1, .0, abs(seam - .86)) * .8);
        vec3 lean = (SLOPE(uRock, .031) * 1.25 + SLOPE(uRock, .13) * 1.05) * smoothstep(260., 40., away) + SLOPE(uRock, .031) * .8 + SLOPE(uRock, .57) * close * .8;
        float level = smoothstep(.66, .86, face.y + (bump - .5) * .22 + (mid - .5) * .12), rough = .88;
        ${
          kind
            ? `vec4 dirt = texture2D(uSoil, vAt.xz * .17) * .55 + texture2D(uSoil, vAt.xz * .043 + .3) * .45;
        vec3 tilt = vec3(texture2D(uSoil, vAt.xz * .17).x - .5, 0., texture2D(uSoil, vAt.xz * .17).y - .5) * 1.5 + vec3(texture2D(uSoil, vAt.xz * .043 + .3).x - .5, 0., texture2D(uSoil, vAt.xz * .043 + .3).y - .5) * 1.1;
        // Bare earth, dry gold grass and dark leaf litter in patches.
        vec3 soil = mix(vec3(.06, .02, .017), vec3(.21, .1, .045), dirt.b * 1.1);
        float grown = smoothstep(.42, .62, big + (dirt.b - .5) * .5);
        soil = mix(soil, mix(vec3(.13, .062, .02), vec3(.43, .235, .075), dirt.b * .7 + mid * .4), grown);
        soil = mix(soil, vec3(.085, .014, .02) * (.6 + dirt.b), smoothstep(.56, .72, blot(vAt.xz * .09 + 31.)) * .75);
        soil *= .55 + .85 * dirt.a;
        rock = mix(rock, soil, level); lean = mix(lean, tilt, level); gap = mix(gap, dirt.a, level);`
            : ''
        }
        ${extra}
        float cold = smoothstep(33., 47., vAt.y + (big - .5) * 26. + (bump - .5) * 9.) * smoothstep(.42, .68, face.y + (gap - .5) * .5 + (bump - .5) * .3);
        rock = mix(rock, vec3(.86, .77, .67) * (.82 + .3 * bump), cold); lean *= 1. - cold * .72; gap = mix(gap, .62, cold); rough = mix(rough, .62, cold);
        wet = smoothstep(2.2, -.3, vAt.y + (mid - .5) * 2.) * smoothstep(100., 72., distance(vAt.xz, uPool));
        rock *= mix(1., .4, wet); rough = mix(rough, .34, wet);
        rock *= smoothstep(-.08, .6, gap) * 1.2 * vShade;
        diffuseColor.rgb = rock;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(face + lean), 0.)).xyz);')
      // Reflections only where it is wet. Dry stone in this light has none.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= .12 + wet * .45; reflectedLight.indirectDiffuse *= vShade;')
  }
  return material
}

// Painted by the processor. On the graphics card the first brush strokes of each kind stop the page for 0.1 s.
const canvas = (w, h = w) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
  return [c, c.getContext('2d', { willReadFrequently: true })]
}
const picture = (c, repeat) => {
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}
const between = (a, b) => a + Math.random() * (b - a)
const grey = v => `rgb(${v} ${v} ${v})`

// One pine branch seen from above, stem on the left. Grey, so each tree can have its own colour.
export function needles() {
  const [c, x] = canvas(256)
  x.lineCap = 'round'
  const twig = (ax, ay, bx, by, long, thick) => {
    const n = Math.round(Math.hypot(bx - ax, by - ay) / 2.1),
      way = Math.atan2(by - ay, bx - ax)
    x.strokeStyle = '#4a3a30'
    x.lineWidth = thick
    x.beginPath()
    x.moveTo(ax, ay)
    x.lineTo(bx, by)
    x.stroke()
    for (let i = 0; i <= n; i++)
      for (const side of [-1, 1]) {
        const t = i / n,
          px = ax + (bx - ax) * t,
          py = ay + (by - ay) * t,
          a = way + side * between(0.45, 0.95),
          l = long * between(0.7, 1.15) * (1 - t * 0.35)
        x.strokeStyle = grey(Math.round(between(95, 240)))
        x.lineWidth = between(1.1, 2.1)
        x.beginPath()
        x.moveTo(px, py)
        x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l)
        x.stroke()
      }
  }
  for (let k = 0; k < 8; k++)
    for (const side of [-1, 1]) {
      const t = 0.08 + k * 0.105,
        l = (112 * (1 - t) ** 0.75 + 8) * between(0.72, 1.06)
      twig(t * 250, 128, t * 250 + l * 0.8, 128 + side * l * 0.8, 13, 2)
    }
  twig(2, 128, 246, 128, 18, 5)
  return picture(c)
}

// A spray of small round leaves.
export function leaves() {
  const [c, x] = canvas(256)
  for (let i = 0; i < 210; i++) {
    const a = Math.random() * 6.28,
      r = Math.sqrt(Math.random()) * 108
    x.save()
    x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r)
    x.rotate(Math.random() * 6.28)
    x.fillStyle = grey(Math.round(between(120, 250)))
    x.beginPath()
    x.ellipse(0, 0, between(7, 12), between(5, 8), 0, 0, 7)
    x.fill()
    x.strokeStyle = '#0003'
    x.beginPath()
    x.moveTo(-9, 0)
    x.lineTo(9, 0)
    x.stroke()
    x.restore()
  }
  return picture(c)
}

// Everything a house needs on one sheet. Left to right: roof tiles, plaster, cut stone, planks.
export function masonry() {
  const [c, x] = canvas(1024, 256),
    cell = (k, base, draw) => {
      x.save()
      x.translate(k * 256, 0)
      x.beginPath()
      x.rect(0, 0, 256, 256)
      x.clip()
      x.fillStyle = base
      x.fillRect(0, 0, 256, 256)
      draw()
      x.restore()
    }
  cell(0, '#2a2020', () => {
    for (let row = 15; row >= 0; row--)
      for (let k = -1; k < 9; k++) {
        const left = k * 32 + (row % 2) * 16,
          y = row * 16,
          shine = x.createLinearGradient(0, y - 4, 0, y + 22),
          tone = between(140, 235)
        shine.addColorStop(0, grey(tone * 0.5))
        shine.addColorStop(0.75, grey(tone))
        shine.addColorStop(1, grey(tone * 1.05))
        x.fillStyle = shine
        x.beginPath()
        x.roundRect(left + 1, y - 6, 30, 26, [0, 0, 13, 13])
        x.fill()
        x.strokeStyle = '#0009'
        x.lineWidth = 2.5
        x.stroke()
      }
  })
  cell(1, '#cfcac4', () => {
    for (let i = 0; i < 900; i++) {
      x.fillStyle = Math.random() < 0.5 ? '#0000000d' : '#ffffff14'
      x.beginPath()
      x.ellipse(Math.random() * 256, Math.random() * 256, between(3, 26), between(2, 9), between(-0.4, 0.4), 0, 7)
      x.fill()
    }
  })
  cell(2, '#1c1818', () => {
    for (let row = 0; row < 8; row++)
      for (let at = -(row % 2) * 22; at < 256; ) {
        const w = between(28, 58)
        x.fillStyle = grey(between(95, 200))
        x.beginPath()
        x.roundRect(at + 2, row * 32 + 2, w - 4, 28, 7)
        x.fill()
        x.fillStyle = '#fff2'
        x.fillRect(at + 6, row * 32 + 4, w - 12, 5)
        at += w
      }
  })
  cell(3, '#8f8780', () => {
    for (let k = 0; k < 8; k++) {
      x.fillStyle = grey(between(110, 190))
      x.fillRect(k * 32 + 1.5, 0, 29, 256)
      for (let g = 0; g < 9; g++) {
        x.fillStyle = '#0002'
        x.fillRect(k * 32 + between(3, 27), 0, 1.3, 256)
      }
    }
  })
  return picture(c)
}

// Mist that lies in the valleys, and air that lights up when you look towards the sunrise.
// Only the ride uses this kind of fog, so nothing in the hall changes.
const SUNRISE = 'normalize(vec3(.3, .13, -1.))'
export function valleyMist() {
  const { ShaderChunk } = THREE
  if (ShaderChunk.fog_vertex.includes('vFogWay')) return
  ShaderChunk.fog_pars_vertex = ShaderChunk.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n#ifdef FOG_EXP2\nvarying vec3 vFogWay;\n#endif')
  ShaderChunk.fog_vertex = ShaderChunk.fog_vertex.replace(
    'vFogDepth = - mvPosition.z;',
    'vFogDepth = - mvPosition.z;\n#ifdef FOG_EXP2\nvFogWay = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif',
  )
  ShaderChunk.fog_pars_fragment = ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n#ifdef FOG_EXP2\nvarying vec3 vFogWay;\n#endif')
  ShaderChunk.fog_fragment = `
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        float fogFar = length(vFogWay), fogRise = vFogWay.y * .085;
        float fogLow = exp(-max(cameraPosition.y - 1., 0.) * .085) * (abs(fogRise) < .01 ? 1. : (1. - exp(-fogRise)) / fogRise) * fogFar * fogDensity * 1.15;
        float fogFactor = 1. - exp(-fogDensity * fogDensity * fogFar * fogFar - min(fogLow, 4.) * .5);
        vec3 fogTint = fogColor * (1. + 1.5 * pow(max(dot(vFogWay / fogFar, ${SUNRISE}), 0.), 5.) * smoothstep(.25, .6, fogColor.r));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogTint, fogFactor);
      #else
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
      #endif
    #endif`
}
