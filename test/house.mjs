// The quick way in, the doors, the countdown, the map and the curtain call. Usage: node test/house.mjs [url]
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:5199',
  out = 'test/output/',
  bad = []
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
async function run(name, opts) {
  const p = await (await b.newContext(opts)).newPage(),
    check = (ok, what) => ok || bad.push(`${name}: ${what}`),
    top = id => p.evaluate(i => Math.round(document.getElementById(i).getBoundingClientRect().top), id)
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`))
  p.on('console', m => m.type() === 'error' && bad.push(`${name}: ${m.text().slice(0, 400)}`))
  await p.goto(url)
  await p.waitForTimeout(2600)
  await p.screenshot({ path: `${out}${name}-ways.png` })

  await p.click('[data-way="a founder"]')
  await p.waitForTimeout(500)
  await p.screenshot({ path: `${out}${name}-change.png` })
  await p.waitForTimeout(1900)
  check(Math.abs(await top('circles')) < 110, 'the founder way did not land on the circles')
  check((await p.locator('.bay:not(.dark)').count()) === 4, 'the founder way should light 4 doors')
  check(await p.locator('.bay.open:not(.dark)').count(), 'the open door is not one of the lit ones')
  check((await p.locator('.change').evaluate(e => getComputedStyle(e).visibility)) === 'hidden', 'curtain left closed')
  check((await p.evaluate(() => document.activeElement.id)) === 'circles', 'focus did not follow')

  await p.locator('#contests').scrollIntoViewIfNeeded()
  const secs = () => p.locator('.flaps b').nth(3).innerText()
  const before = await secs()
  await p.waitForTimeout(1300)
  check((await secs()) !== before, 'the countdown is not running')

  await p.locator('.india-words').scrollIntoViewIfNeeded()
  await p.evaluate(() => document.querySelector('.cities').scrollIntoView({ behavior: 'instant', block: 'end' }))
  await p.waitForTimeout(4200)
  const box = await p.locator('.india canvas').boundingBox()
  for (const tag of await p.locator('[data-city]').all()) {
    const at = await tag.boundingBox()
    check(at.x >= 0 && at.x + at.width <= p.viewportSize().width && at.y > box.y, 'a city name is off the map')
  }
  const pune = await p.locator('[data-city="3"]').boundingBox()
  const cx = box.x + box.width * 0.75,
    cy = box.y + box.height * 0.3
  await p.mouse.move(cx, cy)
  await p.mouse.down()
  await p.mouse.move(cx + 120, cy, { steps: 6 })
  await p.waitForTimeout(500)
  const turned = await p.locator('[data-city="3"]').boundingBox()
  await p.mouse.up()
  check(Math.hypot(turned.x - pune.x, turned.y - pune.y) > 15, 'dragging did not turn the map')
  await p.waitForTimeout(1500)
  await p.click('[data-city="4"]')
  check((await p.textContent('.work')).startsWith('Kolkata'), 'the city did not change the words')
  await p.click('[data-track="4"]')
  await p.waitForTimeout(1200)
  await p.screenshot({ path: `${out}${name}-map.png` })
  const fps = await p.evaluate(
    () =>
      new Promise(r => {
        let c = 0
        const s = performance.now()
        ;(function f() {
          c++
          performance.now() - s > 1200 ? r(Math.round(c / 1.2)) : requestAnimationFrame(f)
        })()
      }),
  )
  console.log(name, 'map fps', fps)

  await p.locator('.lineup').scrollIntoViewIfNeeded()
  await p.mouse.move(2, 2) // the light follows the pointer, so keep it off the line
  const who = () => p.innerText('.bow strong')
  await p.waitForTimeout(600)
  const first = await who()
  await p.waitForTimeout(3600)
  check((await who()) !== first, 'the spotlight does not move along the line')
  const vedika = p.locator('.lineup button', { hasText: 'Vedika' })
  await (opts.hasTouch ? vedika.tap() : vedika.click())
  await p.waitForTimeout(3700)
  check((await who()) === 'Vedika', 'the spotlight did not stay with the person chosen')
  await p.screenshot({ path: `${out}${name}-bow.png` })
}
await Promise.all([
  run('d', { viewport: { width: 1440, height: 900 } }),
  run('m', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
])
await b.close()
console.log(bad.length ? 'ERRORS\n' + [...new Set(bad)].join('\n') : 'house ok')
