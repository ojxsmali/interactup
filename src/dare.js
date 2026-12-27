import { CROWD } from './stats.js'
import { TOPICS } from './topics.js'

export const NAME_LENGTH = 24

// Everything sits after the #, a part of the link that browsers never send to a server.
export function dareLink({ topic, stood, from }) {
  const q = new URLSearchParams({ topic: TOPICS.indexOf(topic) })
  if (stood) q.set('stood', stood)
  if (from) q.set('from', from)
  return `${location.origin}/#${q}`
}

// Anyone can edit a link, so only a topic we know and a crowd that fits the hall get through.
export function readDare(hash) {
  const q = new URLSearchParams(hash.slice(1))
  const topic = q.has('topic') && TOPICS[Number(q.get('topic'))]
  if (!topic) return null
  const stood = Number(q.get('stood'))
  return {
    topic,
    stood: Number.isInteger(stood) && stood > 0 && stood <= CROWD ? stood : 0,
    from: q.get('from')?.trim().slice(0, NAME_LENGTH) || 'Your friend',
  }
}

export function versus({ from, stood }, mine) {
  const had = `${from} had ${stood.toLocaleString('en-IN')}.`
  const gap = Math.abs(mine - stood).toLocaleString('en-IN')
  if (mine > stood) return `${had} You beat that by ${gap}.`
  if (mine < stood) return `${had} You were ${gap} short.`
  return `${had} So did you. It's a tie.`
}
