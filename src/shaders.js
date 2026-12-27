import * as THREE from 'three'

// Compiles every shader in the background, so the first picture does not stop the page.
export function compileAll(composer, bloom, scene, camera) {
  const { renderer } = composer,
    lens = new THREE.Scene(),
    card = new THREE.PlaneGeometry()
  for (const m of [bloom.materialHighPassFilter, ...bloom.separableBlurMaterials, bloom.compositeMaterial, bloom.blendMaterial])
    lens.add(new THREE.Mesh(card, m))
  // The target is set while they compile, because a material depends on what it draws into.
  renderer.setRenderTarget(composer.renderTarget1)
  const ready = [scene, lens].map(part => renderer.compileAsync(part, camera))
  renderer.setRenderTarget(null)
  return Promise.all(ready)
}
