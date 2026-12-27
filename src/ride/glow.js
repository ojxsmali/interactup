import * as THREE from 'three'

export const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const GOLD = '#e0ab5c',
  CREAM = '#fff0d0'

let texture
export function dot() {
  if (texture) return texture
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }),
    x = c.getContext('2d', { willReadFrequently: true }),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.25, '#fffc')
  g.addColorStop(1, '#fff0')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return (texture = new THREE.CanvasTexture(c))
}

export function bulbs(points, size, color = '#f0c47c') {
  return new THREE.Points(
    points.isBufferGeometry ? points : new THREE.BufferGeometry().setFromPoints(points),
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

// Lights that move or blink on their own. `path` is GLSL that may change `at` and `on`.
export function liveBulbs(points, size, color, uniforms, path) {
  const geo = new THREE.BufferGeometry().setFromPoints(points)
  geo.setAttribute('rnd', new THREE.Float32BufferAttribute(points.map(Math.random), 1))
  const lights = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) }, uMap: { value: dot() } },
      vertexShader: `attribute float rnd; uniform float uTime, uDawn, uTall; varying float vOn;
        void main() {
          vec3 at = position; float on = 1., size = ${size.toFixed(2)};
          ${path}
          vOn = on;
          vec4 eye = modelViewMatrix * vec4(at, 1.);
          gl_PointSize = size * uTall / max(1., -eye.z);
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader:
        'uniform vec3 uColor; uniform sampler2D uMap; varying float vOn; void main() { gl_FragColor = vec4(uColor * 1.6, texture2D(uMap, gl_PointCoord).a * vOn); }',
    }),
  )
  lights.frustumCulled = false
  return lights
}

// Words painted on a canvas. fit is how much of the width they may use.
export function lettering(text, { board = false, weight = 600, color = '#f5eddf', size = 140 } = {}) {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 256 }),
    x = c.getContext('2d', { willReadFrequently: true })
  if (board) {
    x.fillStyle = '#220810'
    x.fillRect(0, 0, 1024, 256)
    x.strokeStyle = '#cda45e'
    x.lineWidth = 5
    x.strokeRect(14, 14, 996, 228)
  }
  x.textAlign = 'center'
  x.fillStyle = color
  x.font = `${weight} 120px "Bodoni Moda Variable"`
  x.font = `${weight} ${Math.min(size, (120 * 880) / x.measureText(text).width)}px "Bodoni Moda Variable"`
  x.fillText(text, 512, 172)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}
