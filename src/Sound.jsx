import { useSyncExternalStore } from 'react'
import { heartSound, onSoundChange, soundIsOn, wantSound } from './audio.js'

export default function Sound({ className }) {
  const on = useSyncExternalStore(onSoundChange, soundIsOn, soundIsOn)
  return (
    <button
      className={className}
      data-act="sound"
      aria-pressed={on}
      onClick={() => {
        wantSound(!on)
        if (!on) heartSound(0.8)
      }}
    >
      {on ? 'Sound off' : 'Turn on the sound'}
    </button>
  )
}
