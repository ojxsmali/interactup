// The roller coaster: nothing floats, nothing blocks the track, it runs smoothly and by itself, the brake and
// the doubts answer to the pointer, and the photo turns up at the end. Usage: node test/ride.mjs [url]
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:5199',
  out = 'test/output/',
  bad = []
async function run(name, opts, letGo) {
  // A browser each: a screenshot of one page holds up every other page in the same browser.
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
  const p = await (await b.newContext(opts)).newPage(),
    check = (ok, what) => ok || bad.push(`${name}: ${what}`)
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`))
  p.on('console', m => ['error', 'warning'].includes(m.type()) && bad.push(`${name}: ${m.text().slice(0, 400)}`))
  await p.goto(url)
  await p.waitForTimeout(1500)
  const at = () =>
    p.evaluate(() => {
      const r = document.querySelector('.ride')
      return (scrollY - r.offsetTop) / (r.offsetHeight - innerHeight)
    })
  const go = v =>
    p.evaluate(v => {
      const r = document.querySelector('.ride')
      scrollTo({ top: r.offsetTop + (r.offsetHeight - innerHeight) * v, behavior: 'instant' })
    }, v)
  await go(-0.35)
  await p.waitForTimeout(4500)
  await go(0)
  await p.waitForTimeout(700)
  if (letGo) {
    // A small pull on the brake springs back and goes nowhere.
    const lever = await p.locator('.brake').boundingBox()
    await p.mouse.move(lever.x + 30, lever.y + 30)
    await p.mouse.down()
    await p.mouse.move(lever.x + 30, lever.y + 52, { steps: 4 })
    await p.mouse.up()
    await p.waitForTimeout(700)
    check((await at()) < 0.005, 'a half pull on the brake started the ride')
    await p.click('[data-act=letgo]')
    await p.waitForTimeout(4000)
    const a = await at()
    check(a > 0.04 && a < 0.16, `letting go moved the ride to ${a.toFixed(2)}`)
    await p.mouse.move(700, 450)
    await p.mouse.wheel(0, -200)
    await p.waitForTimeout(900)
    const c = await at()
    await p.waitForTimeout(900)
    check(Math.abs((await at()) - c) < 0.01, 'scrolling did not take back control')
  }
  if (letGo) {
    // Press a doubt and it breaks. The pointer turns into a hand over one.
    await go(0.42)
    await p.waitForTimeout(1500)
    const onDoubt = () => p.evaluate(() => document.querySelector('.seat canvas').style.cursor === 'pointer')
    let found = false
    for (let y = 80; y < 700 && !found; y += 30)
      for (let x = 60; x < 1400 && !found; x += 60) {
        await p.mouse.move(x, y)
        found = await onDoubt()
      }
    check(found, 'no doubt to press')
    await p.mouse.down()
    await p.mouse.up()
    await p.waitForTimeout(300)
    check(/^1 of \d+ doubts broken$/.test(await p.textContent('.doubts')), 'pressing a doubt did not break it')
    await p.mouse.move(700, 450)
  }
  // The whole ride at an even speed, timing every frame.
  const frames = await p.evaluate(
    () =>
      new Promise(done => {
        const r = document.querySelector('.ride'),
          from = r.offsetTop,
          far = r.offsetHeight - innerHeight,
          began = performance.now(),
          list = []
        let last = began
        ;(function step(now) {
          const k = (now - began) / 22000
          list.push([now - last, k])
          last = now
          scrollTo({ top: from + far * Math.min(1, k), behavior: 'instant' })
          k < 1.05 ? requestAnimationFrame(step) : done(list.slice(2))
        })(began)
      }),
  )
  frames.sort(([x], [y]) => x - y)
  const [worst, spot] = frames.at(-1),
    [middle] = frames[frames.length >> 1]
  console.log(name, 'ride fps', Math.round(1000 / middle), 'slowest frame', Math.round(worst), 'ms at', spot.toFixed(2))
  check(worst < 60, `the ride froze for ${Math.round(worst)} ms`)
  await p.waitForTimeout(900)
  check(await p.locator('.snap.on img').evaluate(i => i.naturalWidth === 1080).catch(() => false), 'no ride photo at the end')
  await p.screenshot({ path: `${out}${name}-ride-end.png` })
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('.snap a')])
  await file.saveAs(`${out}${name}-ride-photo.png`)
  await p.click('.skip-ride')
  await p.waitForTimeout(1900)
  check((await at()) > 1, 'skipping did not leave the ride')
  await b.close()
}
await Promise.all([
  run('d', { viewport: { width: 1440, height: 900 } }, true),
  run('m', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
])

const { ground, portals } = await import('../src/ride/land.js')
const { track, where, when } = await import('../src/ride/track.js')
let tight = 99,
  spot = 0
track.forEach(({ p, right }, i) => {
  if ((i > portals[0] - 8 && i < portals[1] + 8) || i > where.curtain) return
  for (const side of [-1.6, 0, 1.6]) {
    const room = p.y - ground(p.x + right.x * side, p.z + right.z * side)
    if (room < tight) [tight, spot] = [room, i]
  }
})
console.log('least room under the rails', tight.toFixed(1), 'm at', when(spot).toFixed(2))
if (tight < 1) bad.push('the land comes through the track')
console.log(bad.length ? 'ERRORS\n' + [...new Set(bad)].join('\n') : 'ride ok')
