import test from 'node:test'
import assert from 'node:assert/strict'
import { analyse, nextCrowd, splitFillers } from '../src/stats.js'

const base = { transcript: '', talkMs: 20000, longestSilenceMs: 900, peak: 0.5, heardWords: true }

test('crowd rises while talking, holds in a short pause, drops in a long one', () => {
  assert.ok(nextCrowd(0.5, true, 0, 1) > 0.5)
  assert.equal(nextCrowd(0.5, false, 0.8, 1), 0.5)
  assert.ok(nextCrowd(0.5, false, 2, 1) < 0.5)
  assert.equal(nextCrowd(1, true, 0, 1), 1)
  assert.equal(nextCrowd(0, false, 9, 1), 0)
})

test('pace and fillers come from the transcript', () => {
  const r = analyse({ ...base, transcript: 'um I basically love chai and you know mornings' })
  assert.equal(r.pace, 18)
  assert.equal(r.fillers, 3)
  assert.equal(r.standing, 3000)
})

test('no transcript means unknown, never zero', () => {
  const r = analyse({ ...base, heardWords: false })
  assert.equal(r.pace, null)
  assert.equal(r.fillers, null)
})

test('fillers inside other words are left alone', () => {
  assert.equal(analyse({ ...base, transcript: 'the umbrella hummed' }).fillers, 0)
})

test('splitting loses no text', () => {
  const s = 'so um this is actually fine'
  assert.equal(
    splitFillers(s)
      .map(p => p.t)
      .join(''),
    s,
  )
})

test('a day counts once, and a gap pauses the streak instead of resetting it', async () => {
  const { addDay, dayOf, streakText } = await import('../src/streak.js')
  assert.deepEqual(addDay(['2026-12-20'], '2026-12-20'), ['2026-12-20'])
  const days = addDay(['2026-12-01'], '2026-12-20')
  assert.equal(days.length, 2)
  assert.equal(dayOf(new Date(2026, 11, 5, 23, 59)), '2026-12-05')
  assert.match(streakText(days, '2026-12-20'), /^2 days.*tomorrow/)
  assert.match(streakText(days, '2026-12-21'), /still off/)
  assert.match(streakText(Array(30).fill('x'), 'y'), /whole string/)
})

test('a contest past its deadline is never shown as open', async () => {
  const { contestStatus, partnerMessage } = await import('../src/rules.js')
  const end = '2026-12-24T00:00:00+05:30'
  assert.deepEqual(contestStatus(end, new Date('2026-12-24T00:00:00+05:30')), {
    open: false,
    deadline: 'Registration closed',
  })
  assert.equal(contestStatus(end, new Date('2026-12-23T18:00:00+05:30')).deadline, 'Closes in 6 h')
  assert.equal(contestStatus('2027-01-31T06:48:18+05:30', new Date(end)).deadline, 'Closes 31 Jan')
  assert.equal(partnerMessage('Ask', '', []), 'Hi InteractUp. Ask. Can we talk?')
  assert.equal(
    partnerMessage('Ask', 'KTHM', ['Live projects']),
    'Hi InteractUp, this is KTHM. Ask. We are interested in: live projects. Can we talk?',
  )
})

test('a clap, a shout and normal talking are told apart', async () => {
  const { createEars } = await import('../src/ears.js')
  const hear = levels => {
    const ears = createEars()
    return levels.map(v => ears(v, 0.033)).filter(Boolean)
  }
  const hush = Array(8).fill(0.02)
  assert.deepEqual(hear([...hush, 0.9, 0.5, 0.1, ...hush]), ['clap'])
  assert.deepEqual(hear([...hush, ...Array(20).fill(0.85)]), ['shout'])
  assert.deepEqual(
    hear([
      ...hush,
      ...Array(60)
        .fill(0)
        .map((_, i) => 0.35 + 0.2 * Math.sin(i / 2)),
    ]),
    [],
  )
})

test('claps cannot flash the lights more than once a second', async () => {
  const { createEars } = await import('../src/ears.js')
  const ears = createEars()
  const beat = [0.9, 0.1, 0.02, 0.02, 0.02, 0.02, 0.02, 0.02]
  const found = Array.from({ length: 12 }, () => beat)
    .flat()
    .map(v => ears(v, 0.033))
    .filter(Boolean)
  assert.ok(found.length <= 3, found.length + ' in 3.2 seconds')
})

test('arms are read from the shoulder and wrist', async () => {
  const { armsUp } = await import('../src/body.js')
  const points = []
  points[11] = { x: 0.6, y: 0.5 }
  points[15] = { x: 0.6, y: 0.1, visibility: 1 }
  points[12] = { x: 0.4, y: 0.5 }
  points[16] = { x: 0.4, y: 0.9, visibility: 1 }
  assert.deepEqual(armsUp(points, 4 / 3), { left: 1, right: 0 })
  points[15].visibility = 0.1
  assert.equal(armsUp(points, 4 / 3).left, 0)
})

test('looking away is not eye contact', async () => {
  const { isLooking } = await import('../src/body.js')
  const facing = angle => [0, 0, 0, 0, 0, 0, 0, 0, Math.sin(angle), 0, Math.cos(angle)]
  assert.equal(isLooking([], facing(0)), true)
  assert.equal(isLooking([], facing(0.8)), false)
  assert.equal(isLooking([{ categoryName: 'eyeLookDownLeft', score: 0.9 }], facing(0)), false)
})

test('a smile is read from both corners of the mouth', async () => {
  const { smileOf } = await import('../src/body.js')
  const face = (left, right) => [
    { categoryName: 'mouthSmileLeft', score: left },
    { categoryName: 'mouthSmileRight', score: right },
  ]
  assert.equal(smileOf(face(0, 0)), 0)
  assert.equal(smileOf(face(0.8, 0.6)), 0.7)
  assert.equal(smileOf([]), 0)
})

test('a pause only counts after a good stretch of talking, and does not last for ever', async () => {
  const { createPause } = await import('../src/ears.js')
  const pause = createPause()
  const run = (talking, seconds) => {
    let held = 0
    for (let i = 0; i < seconds * 10; i++) held += pause(talking, 0.1)
    return held / 10
  }
  run(true, 2)
  assert.equal(run(false, 2), 0, 'too early')
  run(true, 2.5)
  assert.equal(run(false, 0.4), 0, 'a breath is not a pause')
  run(true, 2)
  const held = run(false, 6)
  assert.ok(held > 2.7 && held < 3.2, `held for ${held}`)
  assert.equal(pause(true, 0.1), false)
})

test('the hall fills slowly at first and is full at the end', async () => {
  const { standing, BREAKS, OPENS } = await import('../src/stats.js')
  assert.equal(standing(0), 0)
  assert.equal(standing(1), 1)
  assert.ok(standing(0.5) < 0.5)
  assert.ok(BREAKS < OPENS)
})

test('every kind of talk is matched with a real group', async () => {
  const { CIRCLES } = await import('../src/content.js')
  const groupFor = talk => analyse({ ...base, ...talk }).group
  assert.equal(groupFor({ talkMs: 2000 }), 'Connect Circle')
  assert.equal(groupFor({ longestSilenceMs: 6000 }), 'Fluency Sessions')
  assert.equal(groupFor({ transcript: 'um uh basically actually chai' }), 'Fluency Sessions')
  assert.equal(groupFor({ transcript: 'word '.repeat(90) }), 'Theatre Group')
  assert.equal(groupFor({ talkMs: 9000 }), 'Theatre Group')
  assert.equal(groupFor({}), 'Student Community')
  const names = CIRCLES.map(c => c.name)
  for (const g of ['Connect Circle', 'Fluency Sessions', 'Theatre Group', 'Student Community', 'InspireTalk'])
    assert.ok(names.includes(g), g)
})

test('a challenge survives the trip through a link', async () => {
  const { dareLink, readDare } = await import('../src/dare.js')
  globalThis.location = { origin: 'https://x.test' }
  const dare = { topic: 'Explain cricket to an alien.', stood: 3560, from: 'Ojas & Satej' }
  assert.deepEqual(readDare(new URL(dareLink(dare)).hash), dare)
  delete globalThis.location
})

test('an edited challenge link cannot invent a topic or an impossible crowd', async () => {
  const { readDare } = await import('../src/dare.js')
  for (const hash of ['', '#circles', '#stood=50', '#topic=99', '#topic=length', '#topic=-1'])
    assert.equal(readDare(hash), null, hash)
  for (const stood of ['6001', '-5', '1.5', 'many', '']) assert.equal(readDare(`#topic=1&stood=${stood}`).stood, 0)
  assert.equal(readDare('#topic=1').from, 'Your friend')
  assert.equal(readDare(`#topic=1&from=${'a'.repeat(80)}`).from.length, 24)
})

test('the result says who won', async () => {
  const { versus } = await import('../src/dare.js')
  const dare = { from: 'Ojas', stood: 3560 }
  assert.equal(versus(dare, 3800), 'Ojas had 3,560. You beat that by 240.')
  assert.equal(versus(dare, 1200), 'Ojas had 3,560. You were 2,360 short.')
  assert.match(versus(dare, 3560), /tie/)
})
