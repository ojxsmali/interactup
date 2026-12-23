// The opening story, as a function of how far you have scrolled (0 to 1).
export const ramp = (p, a, b) => {
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const BEATS = [
  [-1, 0.07],
  [0.13, 0.25],
  [0.29, 0.43],
  [0.47, 0.64],
  [0.68, 0.82],
  [0.87, 2],
]
export const LAST_BEAT = BEATS.length - 1
export const beatAt = p => BEATS.findIndex(([a, b]) => p >= a && p < b)

export function storyAt(p) {
  const bloom = ramp(p, 0.66, 0.88)
  return {
    curtain: ramp(p, 0.03, 0.17), // 0 is shut, 1 is open
    camera: Math.max(0, (p - 0.14) / 0.86),
    hero: ramp(p, 0.43, 0.5), // one kind face
    radius: bloom * 100, // light spreading out from that face
    front: ramp(p, 0.71, 0.93), // people getting up
    warm: bloom, // canopy, bulbs, petals
    fear: 0.4 + ramp(p, 0.1, 0.3) * 0.6 - ramp(p, 0.45, 0.65), // heartbeat strength
  }
}
