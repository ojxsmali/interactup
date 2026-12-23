const COOLDOWN = 1.2 // seconds, which also keeps the light flashes slow enough to be safe

// Tells a clap (sudden, gone at once) and a shout (loud, held) apart from normal talking.
export function createEars() {
  let quietFor = 1,
    spike = 0,
    loudFor = 0,
    rest = 0
  return (level, dt) => {
    rest -= dt
    loudFor = level > 0.7 ? loudFor + dt : 0
    if (spike > 0) {
      spike -= dt
      if (level < 0.25) {
        spike = 0
        if (rest <= 0) {
          rest = COOLDOWN
          return 'clap'
        }
      }
    } else if (quietFor > 0.15 && level > 0.5) spike = 0.16
    quietFor = level < 0.15 ? quietFor + dt : 0
    if (loudFor > 0.3 && rest <= 0) {
      rest = COOLDOWN
      return 'shout'
    }
    return null
  }
}
