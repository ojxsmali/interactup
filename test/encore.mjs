// Plays the last-row replay and the kind-face ending. Usage: node test/encore.mjs [url]
// Needs test/output/voice.wav, which look.mjs makes.
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const url = process.argv[2] ?? 'http://localhost:5199',
  out = 'test/output/',
  bad = []
const b = await chromium.launch({
  channel: 'msedge',
  args: [
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${resolve(out + 'voice.wav')}`,
  ],
})
async function open(name, opts) {
  const p = await (await b.newContext(opts)).newPage()
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`))
  p.on(
    'console',
    m => ['error', 'warning'].includes(m.type()) && bad.push(`${name}: ${m.text().slice(0, 300)}`),
  )
  await p.addInitScript(() => {
    delete window.webkitSpeechRecognition
    delete window.SpeechRecognition
    // Listens to what the page plays, so a silent replay fails the test.
    const start = AudioBufferSourceNode.prototype.start
    window.played = []
    AudioBufferSourceNode.prototype.start = function (...a) {
      const d = this.buffer.getChannelData(0)
      window.played.push({
        seconds: this.buffer.duration,
        loud: d.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
      })
      return start.apply(this, a)
    }
  })
  await p.goto(url)
  await p.waitForTimeout(1200)
  const shot = (n, scale) => p.screenshot({ path: `${out}${name}-${n}.png`, scale })
  return { p, shot, check: (ok, what) => ok || bad.push(`${name}: ${what}`) }
}
const fps = p =>
  p.evaluate(
    () =>
      new Promise(r => {
        let c = 0
        const s = performance.now()
        ;(function f() {
          c++
          performance.now() - s > 1000 ? r(c) : requestAnimationFrame(f)
        })()
      }),
  )

async function kind(p, shot, check) {
  await p.waitForTimeout(3900)
  await shot('kind-walk')
  await p.waitForSelector('[data-act=give]')
  await p.waitForTimeout(500)
  await shot('kind-frozen')
  await p.keyboard.down('Space')
  await p.waitForTimeout(2300)
  await shot('kind-give')
  await p.waitForSelector('.line', { timeout: 6000 })
  await p.keyboard.up('Space')
  await p.waitForTimeout(3500)
  await shot('kind-speak')
  await p.waitForTimeout(3500)
  await shot('kind-bloom')
  await p.waitForSelector('[data-act=join]', { timeout: 15000 })
  await p.waitForTimeout(600)
  await shot('kind-end')
  await p.click('[data-act=back]')
  await p.waitForTimeout(1500)
  check(await p.evaluate(() => document.querySelector('.stage').dataset.state === 'idle'), 'did not go back')
  await shot('home')
}

async function talk() {
  const { p, shot, check } = await open('talk', { viewport: { width: 1440, height: 900 } })
  await p.click('[data-act=start]')
  await p.click('[data-act=speak]')
  await p.waitForTimeout(8000)
  await p.click('[data-act=stop]')
  await p.waitForTimeout(700)
  await shot('result')
  await p.click('[data-act=replay]')
  for (const [i, wait] of [700, 700, 700, 1600, 3000].entries()) {
    await p.waitForTimeout(wait)
    await shot(`replay${i}`)
  }
  console.log('replay fps', await fps(p))
  const sound = await p.evaluate(() => window.played.find(s => s.seconds > 6))
  check(sound?.loud > 0.05, `the replay should play your voice, got ${JSON.stringify(sound)}`)
  await p.waitForSelector('[data-act=kind]', { timeout: 9000 })
  await p.waitForTimeout(500)
  await shot('replay-over')
  await p.click('[data-act=kind]')
  await kind(p, shot, check)
}

async function phone() {
  const { p, shot, check } = await open('phone', {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }))
  await p.waitForTimeout(900)
  await shot('footer')
  await p.click('.finale [data-act=kind]')
  await kind(p, shot, check)
}

async function noMic() {
  const { p, shot, check } = await open('nomic', {
    viewport: { width: 1280, height: 720 },
    reducedMotion: 'reduce',
  })
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'))
  })
  await p.click('[data-act=start]')
  await p.click('[data-act=speak]')
  await p.click('[data-act=hold]')
  await p.waitForTimeout(200)
  await p.keyboard.down('Space')
  await p.waitForTimeout(5000)
  await p.keyboard.up('Space')
  await p.click('[data-act=stop]')
  await p.click('[data-act=replay]')
  await p.waitForTimeout(3000)
  await shot('replay')
  check(/standing/.test(await p.innerText('[data-view=replay]')), 'the crowd did not replay without a mic')
  await p.click('[data-act=result]')
  await p.waitForSelector('[data-view=done]')
}

const jobs = await Promise.allSettled([talk(), phone(), noMic()])
for (const j of jobs) if (j.reason) bad.push(j.reason.message.slice(0, 400))
await b.close()
console.log(bad.length ? 'ERRORS\n' + [...new Set(bad)].join('\n') : 'encore ok')
