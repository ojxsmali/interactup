// The built page: readable without JavaScript, no jump on load, and every search file served.
// Usage: npm run build, npm run preview, then node test/seo.mjs [url]
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:4173',
  bad = []
const check = (ok, what) => ok || bad.push(what)
const html = await (await fetch(url)).text()
const types = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1])['@graph'].map(g => g['@type'])
check(types.join() === 'Organization,WebPage,FAQPage,ItemList', `structured data is ${types}`)
for (const file of ['robots.txt', 'sitemap.xml', 'llms.txt', 'share.jpg']) {
  const r = await fetch(new URL(file, url))
  check(r.ok && !r.headers.get('content-type').includes('html'), `${file} is missing`)
}
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const plain = await (await b.newContext({ javaScriptEnabled: false })).newPage()
await plain.goto(url)
for (const text of ['What is InteractUp?', 'Theatre Group', 'Be a Co-Founder', '6,000+'])
  check(await plain.getByText(text).count(), `"${text}" needs JavaScript`)
check(await plain.locator('h1').isVisible(), 'the headline needs JavaScript')

for (const reducedMotion of ['no-preference', 'reduce']) {
  const p = await (await b.newContext({ reducedMotion })).newPage()
  p.on('pageerror', e => bad.push(`${reducedMotion}: ${e.message}`))
  p.on('console', m => m.type() === 'error' && bad.push(`${reducedMotion}: ${m.text()}`))
  await p.addInitScript(() => {
    window.jump = 0
    new PerformanceObserver(l => l.getEntries().forEach(e => (jump += e.value))).observe({ type: 'layout-shift', buffered: true })
  })
  await p.goto(url)
  await p.waitForTimeout(2500)
  check((await p.evaluate(() => jump)) < 0.02, `${reducedMotion}: the page jumps on load`)
  check(await p.locator('h1').isVisible(), `${reducedMotion}: the page stays hidden`)
  check((await p.locator('.ride.still').count()) === (reducedMotion === 'reduce' ? 1 : 0), `${reducedMotion}: wrong kind of ride`)
}
await b.close()
console.log(bad.length ? 'ERRORS\n' + bad.join('\n') : 'seo ok')
