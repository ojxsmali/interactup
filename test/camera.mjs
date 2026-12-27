// Runs the camera features on fake camera videos, and makes a poster. Usage: node test/camera.mjs [url]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const url = process.argv[2] ?? 'http://localhost:5199',
  out = 'test/output/',
  bad = []

async function open(name, source, filter) {
  const video = resolve(`${out}${name}.mjpeg`)
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    ...source,
    '-t',
    '3',
    '-r',
    '15',
    '-vf',
    filter,
    '-q:v',
    '3',
    video,
  ])
  const b = await chromium.launch({
    channel: 'msedge',
    args: [
      '--use-angle=d3d11',
      '--ignore-gpu-blocklist',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${video}`,
    ],
  })
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`))
  p.on(
    'console',
    m => ['error', 'warning'].includes(m.type()) && console.log(`${name} says: ${m.text().slice(0, 160)}`),
  )
  // Speech-to-text would listen to the real room, so it is off here.
  await p.addInitScript(() => {
    delete window.webkitSpeechRecognition
    delete window.SpeechRecognition
  })
  await p.goto(url)
  await p.waitForTimeout(1000)
  return p
}

async function arms() {
  const p = await open(
    'arms',
    ['-stream_loop', '-1', '-i', 'public/clips/inspire-talk.mp4'],
    'scale=640:-2,pad=640:480:0:60',
  )
  await p.evaluate(() =>
    scrollTo({ top: document.querySelector('.track').offsetHeight - innerHeight, behavior: 'instant' }),
  )
  await p.waitForTimeout(1200)
  await p.click('[data-act=copy]')
  await p.click('[data-act=camera]')
  await p.waitForSelector('.mirror', { timeout: 25000 }).catch(() => bad.push('arms: camera did not start'))
  await p.waitForTimeout(3500)
  await p.screenshot({ path: out + 'arms.png' })
  await p.click('[data-act=back]')
  await p.context().browser().close()
}

async function eyes() {
  const p = await open(
    'eyes',
    ['-loop', '1', '-i', 'public/team/nikhil.webp'],
    'scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2',
  )
  await p.click('[data-act=start]')
  await p.check('[data-eyes]')
  await p.click('[data-act=speak]')
  await p.waitForSelector('[data-view=live]', { timeout: 25000 })
  await p.waitForTimeout(6000)
  await p.click('[data-act=stop]')
  await p.waitForSelector('[data-view=done]')
  const text = (await p.innerText('[data-view=done] dl')).replace(/\s+/g, ' ')
  console.log('result:', text)
  const eyes = Number(text.match(/Eye contact (\d+)%/)?.[1])
  if (!(eyes >= 80)) bad.push(`eyes: a face looking straight ahead scored ${eyes}`)
  await p.fill('[name=poster-name]', 'Ojas Mali')
  await p.click('[data-act=poster]')
  await p.waitForSelector('[data-made] img')
  const data = await p.evaluate(async () => {
    const blob = await fetch(document.querySelector('[data-made] img').src).then(r => r.blob())
    return new Promise(done => {
      const r = new FileReader()
      r.onload = () => done(r.result.split(',')[1])
      r.readAsDataURL(blob)
    })
  })
  writeFileSync(out + 'poster.png', Buffer.from(data, 'base64'))
  await p.waitForTimeout(700)
  await p.screenshot({ path: out + 'poster-dialog.png' })
  await p.context().browser().close()
}

// A smile on camera should be enough, without touching the button.
async function smile() {
  const p = await open(
    'smile',
    ['-loop', '1', '-i', process.env.SMILE ?? 'public/team/nikhil.webp'],
    'scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2',
  )
  await p.evaluate(() => document.querySelector('.finale [data-act=kind]').click())
  await p.click('[data-act=camera]', { timeout: 9000 })
  await p
    .waitForSelector('.line', { timeout: 25000 })
    .catch(() => bad.push('smile: the camera did not see it'))
  await p.context().browser().close()
}

await Promise.all([arms(), eyes(), smile()])
console.log(bad.length ? 'ERRORS\n' + bad.join('\n') : 'camera ok')
