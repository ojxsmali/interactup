// Practice days live in this browser only. Missing a day pauses the count, it never resets,
// which is the rule InteractUp uses for its own streaks.
export const BULBS = 30
export const MIN_TALK = 10
const KEY = 'interactup-days'

export const dayOf = date => date.toLocaleDateString('en-CA')
export const addDay = (days, today) => (days.includes(today) ? days : [...days, today])

export function streakText(days, today) {
  const n = days.length,
    done = days.includes(today)
  if (!n) return 'No bulbs lit yet. Your first one takes 30 seconds.'
  if (n >= BULBS) return `${n} days of practice. The whole string is lit. Now try a real stage.`
  const count = `${n} ${n === 1 ? 'day' : 'days'} of practice.`
  return done
    ? `${count} Today's bulb is on. The next one waits for tomorrow.`
    : `${count} Today's bulb is still off.`
}

export function readDays() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(d) ? d : []
  } catch {
    return []
  }
}

// Returns false when the browser refuses to store anything, so the page can say so.
export function saveDays(days) {
  try {
    localStorage.setItem(KEY, JSON.stringify(days))
    return true
  } catch {
    return false
  }
}
