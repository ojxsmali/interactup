// The 30-second talk: the shadow, the frozen pause and the stadium. Usage: node test/talk.mjs [url]
import { chromium } from 'playwright-core'

const url = process.argv[2] ?? 'http://localhost:5199',
  out = 'test/output/',
  bad = []
const b = await chromium.launch({
  channel: 'msedge',
  args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream'],
})

async function run(name, opts) {
  const p = await (await b.newContext(opts)).newPage()
  // The speech service listens to this computer's real mic, not the fake one
  await p.addInitScript(() => {
    delete window.webkitSpeechRecognition
    delete window.SpeechRecognition
  })
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`))
  p.on(
    'console',
    m => ['error', 'warning'].includes(m.type()) && bad.push(`${name}: ${m.text().slice(0, 400)}`),
  )
  const cue = () => p.innerText('.side .caption')
  const count = async () => Number((await p.innerText('[data-count]')).replace(/\D/g, ''))
  const check = (ok, what) => ok || bad.push(`${name}: ${what}`)
  const shot = n => p.screenshot({ path: `${out}${name}-talk-${n}.png` })
  await p.goto(url)
  await p.waitForTimeout(1200)
  // The hold button gives exact control over when the voice is on.
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'))
  })
  await p.click('[data-act=start]')
  await p.waitForTimeout(1500)
  await shot('0-ready')
  await p.click('[data-act=speak]')
  await p.click('[data-act=hold]')
  const began = Date.now()
  const at = s => p.waitForTimeout(Math.max(0, began + s * 1000 - Date.now()))
  const talk = on => (on ? p.keyboard.down('Space') : p.keyboard.up('Space'))
  await at(2.2)
  await shot('1-shadow')
  check(/silence/.test(await cue()), 'no warning from the shadow')
  await talk(true)
  await at(7.2)
  await shot('2-cracks')
  await at(9.3)
  await shot('3-break')
  await at(10.3)
  await shot('4-gold')
  await at(14)
  await talk(false)
  await at(15.6)
  await shot('5-freeze')
  check(/waiting/.test(await cue()), 'the pause did not land')
  const held = await count()
  await at(17)
  await shot('6-freeze')
  check((await count()) === held, 'the crowd should wait through a pause')
  await talk(true)
  await at(19.5)
  await shot('7-grown')
  check((await count()) > held, 'the crowd should go on after a pause')
  // The count leaves the page at 30 s, so the last look at it has to come well before that.
  for (const [i, s] of [22, 23.5, 25, 27.5].entries()) {
    await at(s)
    await shot(`8-open${i}`)
  }
  const fps = await p.evaluate(
    () =>
      new Promise(r => {
        let c = 0
        const s = performance.now()
        ;(function f() {
          c++
          performance.now() - s > 700 ? r(Math.round(c / 0.7)) : requestAnimationFrame(f)
        })()
      }),
  )
  console.log(name, 'stadium fps', fps, 'standing', await count())
  await p.waitForSelector('[data-view=done]', { timeout: 5000 })
  await talk(false)
  await p.waitForTimeout(1200)
  await shot('9-done')
  await p.click('[data-act=replay]')
  await p.waitForTimeout(4500)
  await shot('9-replay')
  await p.click('[data-act=result]')
  await p.waitForTimeout(3500)
  await p.click('[data-act=start]')
  await p.waitForTimeout(1500)
  await shot('9-again')
}

const jobs = await Promise.allSettled([
  run('d', { viewport: { width: 1440, height: 900 } }),
  run('calm', { viewport: { width: 1024, height: 700 }, reducedMotion: 'reduce' }),
  run('m', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
])
for (const j of jobs) if (j.reason) bad.push(j.reason.message.slice(0, 400))
await b.close()
console.log(bad.length ? 'ERRORS\n' + [...new Set(bad)].join('\n') : 'talk ok')
