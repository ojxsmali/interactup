// Taps and drags the mic and crowd, and checks the page moves and recovers.
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
// The speech service listens to this computer's real mic, not the fake one
await p.addInitScript(() => {
  delete window.webkitSpeechRecognition
  delete window.SpeechRecognition
})
const errors = []
p.on('pageerror', e => errors.push(e.message))
await p.goto('http://localhost:5199')
await p.waitForTimeout(1500)
const shot = n => p.screenshot({ path: `test/output/${n}.png` })
await p.mouse.move(1220, 620)
console.log(
  'mic is hoverable:',
  await p.evaluate(() => document.querySelector('.scene').classList.contains('on-mic')),
)
await p.mouse.click(1220, 620)
await p.waitForTimeout(450)
await shot('poke-wave')
await p.mouse.down()
await p.mouse.move(1010, 660, { steps: 8 })
await p.waitForTimeout(350)
await shot('poke-drag')
await p.mouse.up()
await p.mouse.move(500, 700)
await p.mouse.down()
await p.mouse.move(900, 700, { steps: 8 })
await p.waitForTimeout(500)
await shot('poke-crowd')
await p.mouse.up()
await p.click('[data-act=start]')
const seen = new Set()
for (let i = 0; i < 5; i++) {
  seen.add(await p.textContent('h2[data-topic]'))
  await p.click('[data-act=topic]')
}
console.log('topics seen in 5 presses:', seen.size, '| errors:', errors.length ? errors : 'none')
await b.close()
