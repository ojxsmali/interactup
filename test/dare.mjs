// A friend's challenge link, the talk that answers it, and the group it suggests. Usage: node test/dare.mjs [url]
// Needs test/output/voice.wav, which look.mjs makes.
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const url = process.argv[2] ?? 'http://localhost:5199',
  out = 'test/output/',
  bad = []
const TOPIC = 'Explain cricket to an alien.'

async function open(name, opts, hash) {
  // A browser each: a screenshot of one page holds up every other page in the same browser.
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
  const p = await (await b.newContext(opts)).newPage()
  const check = (ok, what) => ok || bad.push(`${name}: ${what}`)
  p.on('pageerror', e => bad.push(`${name}: ${e.message}`))
  p.on('console', m => ['error', 'warning'].includes(m.type()) && bad.push(`${name}: ${m.text().slice(0, 300)}`))
  await p.addInitScript(() => {
    delete window.webkitSpeechRecognition
    delete window.SpeechRecognition
  })
  await p.goto(url + hash)
  await p.waitForTimeout(2200)
  await p.screenshot({ path: `${out}dare-${name}-1-open.png` })
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check(over <= 0, `${over}px of sideways scroll`)
  return { b, p, check, shot: n => p.screenshot({ path: `${out}dare-${name}-${n}.png` }) }
}
const topicOf = p => p.innerText('[data-topic]')

async function beaten(name, opts) {
  const { b, p, check, shot } = await open(name, opts, '/#topic=5&stood=900&from=Satej')
  const first = await p.innerText('.beat.on')
  check(first.includes('Satej got 900') && first.includes(TOPIC), `the opening says: ${first}`)
  await p.locator('.beat.on [data-act=start]').click()
  check((await topicOf(p)) === TOPIC, 'the booth has another topic')
  await p.click('[data-act=speak]')
  await p.waitForFunction(() => /behind you/.test(document.querySelector('.caption')?.textContent), null, { timeout: 28000 })
  await shot('2-passed')
  await p.waitForSelector('[data-view=done]', { timeout: 32000 })
  await p.waitForTimeout(1500)
  await shot('3-result')
  check(/Satej had 900. You beat that by/.test(await p.innerText('.versus')), 'the result does not say who won')
  check(await p.locator('.match h3').isVisible(), 'no group was suggested')
  const clip = await p.locator('.match video').evaluate(v => v.readyState > 1)
  check(clip, "the group's clip did not load")
  await p.fill('[name=poster-name]', 'Ojas')
  const text = new URL(await p.getAttribute('[data-act=dare]', 'href')).searchParams.get('text')
  const sent = new URLSearchParams(new URL(text.match(/http\S+$/)[0]).hash.slice(1))
  const stood = (await p.innerText('.result h2 .loud')).replace(/\D/g, '')
  check(sent.get('topic') === '5' && sent.get('stood') === stood && sent.get('from') === 'Ojas', `sent ${text}`)
  console.log(name, '|', text)
  await p.locator('[data-act=dare]').scrollIntoViewIfNeeded()
  await p.waitForTimeout(300)
  await shot('4-result-end')
  await p.locator('.result [data-act=start]').click()
  check((await topicOf(p)) === TOPIC, 'going again changed the topic')
  await p.click('[data-act=topic]')
  await p.click('[data-act=speak]')
  await p.waitForSelector('[data-view=live]')
  check(!(await p.locator('.rival').count()), 'the challenge stayed after picking another topic')
  await b.close()
}

async function lost(name, opts) {
  const { b, p, check, shot } = await open(name, opts, '/#topic=5&stood=6000&from=<img src=x onerror=alert(1)>')
  check((await p.innerText('.beat.on')).includes('<img src=x'), 'the name should be shown as plain text')
  await p.locator('.beat.on [data-act=start]').click()
  await p.click('[data-act=speak]')
  await p.waitForTimeout(8000)
  await p.click('[data-act=stop]')
  await p.waitForTimeout(1200)
  await shot('3-result')
  check(/short/.test(await p.innerText('.versus')), 'the result does not say how far behind')
  await b.close()
}

async function noScore(name, opts) {
  const { b, p, check } = await open(name, opts, '/#topic=0')
  check((await p.innerText('.beat.on')).includes('Your friend dares you'), 'a link without a score reads wrong')
  await p.evaluate(() => (location.hash = '#topic=5&stood=900&from=Satej'))
  await p.waitForTimeout(2500)
  check((await p.innerText('.beat.on')).includes('Satej got 900'), 'a link pasted into an open tab was ignored')
  await b.close()
}

const desktop = { viewport: { width: 1440, height: 900 } },
  phone = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
const jobs = await Promise.allSettled([
  beaten('d', desktop),
  beaten('m', phone),
  lost('laptop', { viewport: { width: 1366, height: 768 } }),
  noScore('topic', phone),
])
for (const j of jobs) if (j.reason) bad.push(j.reason.message.slice(0, 400))
console.log(bad.length ? 'ERRORS\n' + [...new Set(bad)].join('\n') : 'dare ok')
process.exit()
