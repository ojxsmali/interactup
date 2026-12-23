// Scrolls through the opening story and photographs each beat. Usage: node test/story.mjs
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:5199'
const out = 'test/output/',
  bad = []
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
async function run(name, opts) {
  const p = await (await b.newContext(opts)).newPage()
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`))
  p.on(
    'console',
    m =>
      ['error', 'warning'].includes(m.type()) &&
      !/GPU stall/.test(m.text()) &&
      bad.push(`${name}: ${m.text().slice(0, 600)}`),
  )
  await p.goto(url)
  await p.waitForTimeout(1500)
  for (const [i, at] of [0, 0.2, 0.36, 0.56, 0.75, 1].entries()) {
    await p.evaluate(a => {
      const t = document.querySelector('.track')
      scrollTo({ top: a * (t.offsetHeight - innerHeight), behavior: 'instant' })
    }, at)
    await p.waitForTimeout(1900)
    if (
      (await p.locator('.beat.on').count()) !== 1 ||
      !(await p
        .locator('.beat')
        .nth(i)
        .evaluate(e => e.classList.contains('on')))
    )
      bad.push(`${name}: wrong beat at ${at}`)
    await p.screenshot({ path: `${out}${name}-story${i}.png` })
  }
  const fps = await p.evaluate(
    () =>
      new Promise(r => {
        let c = 0
        const s = performance.now()
        ;(function f() {
          c++
          performance.now() - s > 1500 ? r(Math.round(c / 1.5)) : requestAnimationFrame(f)
        })()
      }),
  )
  console.log(name, 'fps', fps, JSON.stringify(await p.evaluate(() => window.__scene?.info?.())))
  await p.locator('.beat.on [data-act=start]').click()
  await p.waitForTimeout(1500)
  if ((await p.evaluate(() => document.querySelector('.stage').dataset.state)) !== 'ready')
    bad.push(`${name}: booth did not open`)
  await p.screenshot({ path: `${out}${name}-story6.png` })
  await p.click('.brand')
  await p.waitForTimeout(300)
  if ((await p.evaluate(() => document.querySelector('.stage').dataset.state + scrollY)) !== 'idle0')
    bad.push(`${name}: logo did not restart the story`)
}
await run('d', { viewport: { width: 1440, height: 900 } })
await run('m', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
await b.close()
console.log(bad.length ? 'ERRORS\n' + [...new Set(bad)].join('\n') : 'story ok')
