// Drives the real page in Edge with a fake microphone. Usage: node test/look.mjs [url]
import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const url = process.argv[2] ?? 'http://localhost:5199'
const out = 'test/output/'
const wav = resolve(out + 'voice.wav')

// 6 s of voice-like tone, then 3 s of silence, looped by the browser.
const rate = 48000,
  n = rate * 9,
  buf = Buffer.alloc(44 + n * 2)
buf.write('RIFF', 0)
buf.writeUInt32LE(36 + n * 2, 4)
buf.write('WAVEfmt ', 8)
buf.writeUInt32LE(16, 16)
buf.writeUInt16LE(1, 20)
buf.writeUInt16LE(1, 22)
buf.writeUInt32LE(rate, 24)
buf.writeUInt32LE(rate * 2, 28)
buf.writeUInt16LE(2, 32)
buf.writeUInt16LE(16, 34)
buf.write('data', 36)
buf.writeUInt32LE(n * 2, 40)
for (let i = 0; i < n; i++) {
  const t = i / rate,
    on = t < 6 ? 0.5 + 0.5 * Math.sin(t * 20) : 0
  buf.writeInt16LE((Math.sin(t * 1100) + Math.sin(t * 2300) * 0.6) * on * 9000, 44 + i * 2)
}
writeFileSync(wav, buf)

const gl = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']
const errors = []
const watch = (p, name) => {
  p.on('pageerror', e => errors.push(`${name}: ${e.message}`))
  p.on('console', m => m.type() === 'error' && errors.push(`${name}: ${m.text()}`))
}
const talk = await chromium.launch({
  channel: 'msedge',
  args: [
    ...gl,
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${wav}`,
  ],
})
const mute = await chromium.launch({ channel: 'msedge', args: gl })

async function desktop() {
  const p = await talk.newPage({ viewport: { width: 1440, height: 900 } })
  watch(p, 'desktop')
  // Speech-to-text ignores the fake mic and would listen to the real room, so it is switched off here.
  await p.addInitScript(() => {
    delete window.webkitSpeechRecognition
    delete window.SpeechRecognition
  })
  await p.goto(url)
  await p.waitForTimeout(2500)
  await p.screenshot({ path: out + 'desktop.png' })
  const fps = await p.evaluate(
    () =>
      new Promise(r => {
        let c = 0
        const s = performance.now()
        ;(function f() {
          c++
          performance.now() - s > 2000 ? r(Math.round(c / 2)) : requestAnimationFrame(f)
        })()
      }),
  )
  console.log('desktop fps', fps, await p.evaluate(() => window.__scene?.info?.()))
  await p.click('[data-act=start]')
  await p.waitForTimeout(500)
  await p.screenshot({ path: out + 'ready.png' })
  await p.click('[data-act=speak]')
  await p.waitForTimeout(14000)
  await p.screenshot({ path: out + 'live.png' })
  console.log('live', await p.textContent('[data-count]'), 'clock', await p.textContent('[data-clock]'))
  await p.waitForSelector('[data-view=done]:not([hidden])', { timeout: 25000 })
  await p.waitForTimeout(1200)
  await p.screenshot({ path: out + 'done.png' })
  console.log('result', (await p.innerText('[data-view=done]')).replace(/\n+/g, ' | '))
  const lit = await p.locator('main .bulbs .on').count(),
    saved = await p.evaluate(() => localStorage.getItem('interactup-days'))
  if (lit !== 1 || JSON.parse(saved ?? '[]').length !== 1)
    errors.push(`a real talk should light and save one bulb: ${lit} ${saved}`)
  await p.reload()
  await p.waitForTimeout(500)
  if ((await p.locator('main .bulbs .on').count()) !== 1) errors.push('bulb was lost after a reload')
  console.log('bulbs ok')
}

async function mobile() {
  const c = await mute.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const p = await c.newPage()
  watch(p, 'mobile')
  await p.goto(url)
  await p.waitForTimeout(2500)
  await p.screenshot({ path: out + 'mobile.png' })
  await p.click('[data-act=start]')
  await p.waitForTimeout(400)
  await p.screenshot({ path: out + 'mobile-ready.png' })
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'))
  })
  await p.click('[data-act=speak]')
  await p.waitForTimeout(800)
  await p.screenshot({ path: out + 'mobile-blocked.png' })
  await p.click('[data-act=hold]')
  await p.waitForTimeout(300)
  await p.keyboard.down('Space')
  await p.waitForTimeout(6000)
  await p.screenshot({ path: out + 'mobile-live.png' })
  if (await p.locator('main .bulbs .on').count()) errors.push('playing without a mic should not light a bulb')
  await p.keyboard.up('Space')
  await p.click('[data-act=stop]')
  await p.waitForTimeout(1200)
  await p.screenshot({ path: out + 'mobile-done.png' })
  for (const w of [360, 390, 768, 1024, 1920]) {
    await p.setViewportSize({ width: w, height: 800 })
    const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (o > 0) errors.push(`overflow ${o}px at ${w}`)
  }
}

await Promise.all([desktop(), mobile()])
await Promise.all([talk.close(), mute.close()])
console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'no errors')
