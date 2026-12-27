// Keyboard only, with reduced motion on.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const p = await (
  await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
).newPage()
const bad = []
p.on('pageerror', e => bad.push(e.message))
await p.goto(process.argv[2] ?? 'http://localhost:5199')
await p.waitForTimeout(800)
const seen = []
for (let i = 0; i < 140; i++) {
  await p.keyboard.press('Tab')
  const s = await p.evaluate(() => {
    const a = document.activeElement
    return a === document.body
      ? ''
      : ((a.matches('.door') && a.querySelector('span').innerText) || a.innerText || a.ariaLabel || a.name || a.value || a.tagName).trim().split('\n')[0]
  })
  if (!s) break
  seen.push(s)
  if (s === 'Theatre Group') {
    await p.keyboard.press('Enter')
    if ((await p.textContent('[data-circle] h3')) !== s) bad.push('Enter did not open a door')
  }
}
for (const need of [
  'Take the mic for 30 seconds',
  'International',
  'a founder',
  'Kolkata',
  'Nayna',
  'Valuation Vanguard',
  'Send this on WhatsApp',
  'What do I get for winning?',
  'Take the mic',
  'Message the team',
])
  if (!seen.includes(need)) bad.push('not reachable by keyboard: ' + need)
await b.close()
console.log('keys:', seen.length, 'stops |', bad.length ? bad : 'ok')
