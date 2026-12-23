// The crowd that copies you, the roller coaster, the clips and the poster. Usage: node test/new.mjs [url]
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:5199',
  out = 'test/output/',
  bad = []
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
async function run(name, opts) {
  const p = await (await b.newContext(opts)).newPage()
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`))
  p.on('console', m => m.type() === 'error' && bad.push(`${name}: ${m.text().slice(0, 500)}`))
  p.on('response', r => r.status() >= 400 && bad.push(`${name}: ${r.status()} ${r.url()}`))
  await p.goto(url)
  await p.waitForTimeout(1000)
  await p.evaluate(() => {
    const t = document.querySelector('.track')
    scrollTo({ top: t.offsetHeight - innerHeight, behavior: 'instant' })
  })
  await p.waitForTimeout(1200)
  await p.click('[data-act=copy]')
  await p.waitForTimeout(1500)
  const { width, height } = p.viewportSize()
  await p.mouse.move(width * 0.5, height * 0.98)
  await p.waitForTimeout(1500)
  await p.mouse.move(width * 0.5, height * 0.05)
  await p.waitForTimeout(480)
  await p.screenshot({ path: `${out}${name}-copy.png` })
  await p.click('[data-act=back]')
  await p.waitForTimeout(500)
  const ride = await p.evaluate(() => {
    const r = document.querySelector('.ride')
    return { top: r.offsetTop, len: r.offsetHeight - innerHeight }
  })
  await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), ride.top)
  await p.waitForTimeout(1500)
  for (const [i, at] of [0.24, 0.47, 0.5, 0.54, 0.6, 0.97].entries()) {
    await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), ride.top + ride.len * at)
    await p.waitForTimeout(1900)
    await p.screenshot({ path: `${out}${name}-ride${i}.png` })
  }
  console.log(
    name,
    'ride fps',
    await p.evaluate(
      () =>
        new Promise(r => {
          let c = 0
          const s = performance.now()
          ;(function f() {
            c++
            performance.now() - s > 1200 ? r(Math.round(c / 1.2)) : requestAnimationFrame(f)
          })()
        }),
    ),
  )
  await p.evaluate(() =>
    document.querySelector('.circle').scrollIntoView({ behavior: 'instant', block: 'center' }),
  )
  await p.waitForTimeout(1200)
  if (!(await p.locator('.circle video').evaluate(v => v.currentTime > 0.2)))
    bad.push(`${name}: clip is not playing`)
  await p.screenshot({ path: `${out}${name}-clip.png` })
}
await Promise.all([
  run('d', { viewport: { width: 1440, height: 900 } }),
  run('m', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
])
await b.close()
console.log(bad.length ? 'ERRORS\n' + [...new Set(bad)].join('\n') : 'new ok')
