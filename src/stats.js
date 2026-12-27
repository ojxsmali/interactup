export const CROWD = 6000
export const SECONDS = 30

// Courage goes from 0 to 1 while you talk. These are the points where the hall changes.
export const BREAKS = 0.3 // the shadow shatters
export const OPENS = 0.62 // the roof opens
// A few people get up first, then whole blocks at a time.
export const standing = courage => courage * courage

const FILLERS = /\b(um+|uh+|erm+|hmm+|basically|actually|literally|you know|i mean|kind of|sort of)\b/gi

// Courage rises while you talk and drifts back down after a real silence.
export function nextCrowd(level, talking, silentFor, dt) {
  if (talking) return Math.min(1, level + dt / 22)
  if (silentFor > 1.2) return Math.max(0, level - dt / 30)
  return level
}

export function analyse({ transcript, talkMs, longestSilenceMs, peak, heardWords, seenMs = 0, lookMs = 0 }) {
  const text = transcript.trim()
  const words = text ? text.split(/\s+/).length : 0
  const fillers = text.match(FILLERS) ?? []
  const wordsKnown = heardWords && words > 0
  return {
    standing: Math.round(peak * CROWD),
    talk: Math.min(SECONDS, Math.round(talkMs / 1000)),
    silence: Math.round(longestSilenceMs / 100) / 10,
    pace: wordsKnown ? Math.round((words * 60) / SECONDS) : null,
    fillers: wordsKnown ? fillers.length : null,
    eyes: seenMs > 2000 ? Math.round((lookMs / seenMs) * 100) : null,
    text,
    ...coach({ talkMs, longestSilenceMs, wordsKnown, words, fillers: fillers.length }),
  }
}

// One thing to try next time, and the InteractUp group that practises it.
function coach({ talkMs, longestSilenceMs, wordsKnown, words, fillers }) {
  if (talkMs < 3000)
    return {
      tip: 'The mic barely heard you. Move closer and start with your own name.',
      group: 'Connect Circle',
      why: 'To warm up with a few people',
    }
  if (longestSilenceMs > 5000)
    return {
      tip: 'You had one long gap. Next time, repeat your last sentence while you think of the next one.',
      group: 'Fluency Sessions',
      why: 'To close the gaps',
    }
  if (wordsKnown && fillers >= 4)
    return {
      tip: 'Swap your filler words for a short pause. A pause sounds confident.',
      group: 'Fluency Sessions',
      why: 'To lose the filler words',
    }
  if (wordsKnown && words * 2 > 170)
    return {
      tip: 'You were quick. Slow down on the one line you want people to remember.',
      group: 'Theatre Group',
      why: 'To slow down and own the stage',
    }
  if (talkMs < 15000)
    return {
      tip: 'Good start. Pick one real story next time and you will fill the 30 seconds.',
      group: 'Theatre Group',
      why: 'To learn how to tell a story',
    }
  return {
    tip: 'You held the room. Go again with a harder topic, or try it in front of real people.',
    group: 'Student Community',
    why: 'To compete in front of real people',
  }
}

// Splits text so the page can mark the fillers without building HTML from speech.
export function splitFillers(text) {
  const parts = []
  let last = 0
  for (const m of text.matchAll(FILLERS)) {
    if (m.index > last) parts.push({ t: text.slice(last, m.index), f: false })
    parts.push({ t: m[0], f: true })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ t: text.slice(last), f: false })
  return parts
}
