// Screenshots each section and exercises its controls. Usage: node test/page.mjs
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:5199'
const out = 'test/output/',
  errors = []
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const ids = ['streak', 'events', 'circles', 'contests', 'india', 'partner', 'team', 'questions']
async function run(name, opts) {
  const c = await b.newContext(opts),
    p = await c.newPage()
  p.on('pageerror', e => errors.push(`${name}: ${e.message}`))
  p.on('console', m => m.type() === 'error' && errors.push(`${name}: ${m.text()}`))
  p.on('response', r => r.status() >= 400 && errors.push(`${name}: ${r.status()} ${r.url()}`))
  await p.addInitScript(() =>
    localStorage.setItem(
      'interactup-days',
      JSON.stringify(['2026-12-01', '2026-12-02', '2026-12-09', '2026-12-10']),
    ),
  )
  await p.goto(url)
  await p.waitForTimeout(800)
  const check = (ok, what) => ok || errors.push(`${name}: ${what}`)
  check((await p.locator('main .bulbs .on').count()) === 4, 'saved days should light 4 bulbs')
  const sheet = p.locator('.sheet').nth(4)
  await sheet.scrollIntoViewIfNeeded()
  await p.waitForTimeout(2600) // the posters are still landing before this
  if (name === 'd') {
    const from = await sheet.boundingBox(),
      cx = from.x + from.width / 2,
      cy = from.y + from.height / 2
    await p.mouse.move(cx, cy)
    await p.mouse.down()
    for (let i = 1; i < 9; i++) {
      await p.mouse.move(cx - i * 45, cy + i * 6)
      await p.waitForTimeout(12)
    }
    await p.mouse.up()
    const free = await sheet.boundingBox()
    await p.waitForTimeout(1600)
    const end = await sheet.boundingBox(),
      w = await p.locator('.wall').boundingBox()
    check(from.x - end.x > 200, 'poster was not dragged')
    check(Math.abs(end.x - free.x) > 5, 'poster did not keep moving after release')
    check(end.x >= w.x - 12 && end.x + end.width <= w.x + w.width + 12, 'poster left the wall')
    check(!(await p.locator('[data-poster]').isVisible()), 'throwing a poster should not open it')
  }
  await sheet.click()
  await p.waitForTimeout(600)
  check(
    await p.locator('[data-poster] img').evaluate(i => i.naturalWidth > 0 && i.src.includes('volvo')),
    'poster did not open',
  )
  await p.screenshot({ path: `${out}${name}-poster.png` })
  await p.keyboard.press('Escape')
  check(!(await p.locator('[data-poster]').isVisible()), 'Escape did not close the poster')
  await p.click('[data-goal=build]')
  check((await p.locator('.bay:not(.dark)').count()) === 4, 'goal filter should leave 4 doors lit')
  await p.locator('.door', { hasText: 'Start-Up Group' }).click()
  check((await p.textContent('[data-circle] h3')) === 'Start-Up Group', 'door did not open')
  await p.locator('.bands summary').nth(1).click()
  await p.waitForTimeout(600)
  check((await p.locator('.bands details[open]').count()) === 1, 'only one contest should be open')
  await p.fill('[name=org]', 'KTHM College, Nashik')
  await p.locator('[data-picks] .choice').nth(1).click()
  const href = decodeURIComponent(await p.getAttribute('[data-send]', 'href'))
  check(href.includes('KTHM College, Nashik') && href.includes('live projects'), 'message is wrong: ' + href)
  await p.locator('[data-partner]').scrollIntoViewIfNeeded()
  await p.locator('.letter').scrollIntoViewIfNeeded()
  await p.waitForTimeout(500)
  await p.screenshot({ path: `${out}${name}-form.png` })
  await p.locator('.faq summary').first().click()
  for (const id of ids) {
    await p.evaluate(i => document.getElementById(i).scrollIntoView({ behavior: 'instant' }), id)
    await p.waitForTimeout(700)
    await p.screenshot({ path: `${out}${name}-${id}.png` })
  }
  await p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }))
  await p.waitForTimeout(500)
  await p.screenshot({ path: `${out}${name}-foot.png` })
  if (await p.locator('.menu').isVisible()) {
    await p.click('.menu')
    await p.waitForTimeout(600)
    await p.screenshot({ path: `${out}${name}-menu.png` })
    await p.click('#nav a[href="#team"]')
    check(!(await p.locator('#nav').isVisible()), 'menu stayed open')
  }
  await p.click('[data-act=encore]')
  await p.waitForTimeout(900)
  check(
    await p.evaluate(() => scrollY < 5 && document.querySelector('.stage').dataset.state === 'ready'),
    'encore did not return to the stage',
  )
  for (const w of name === 'd' ? [1920, 1280, 1024, 901] : [360, 390, 768]) {
    await p.setViewportSize({ width: w, height: 800 })
    await p.waitForTimeout(100)
    const o = await p.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    check(o <= 0, `sideways overflow ${o}px at ${w}`)
  }
}
await Promise.all([
  run('d', { viewport: { width: 1440, height: 900 } }),
  run('m', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }),
])
await b.close()
console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'all checks passed')
