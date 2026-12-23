const DAY = 86400000

// Works out what to say about a deadline, so the page never advertises a closed contest as open.
export function contestStatus(closes, now) {
  const end = new Date(closes),
    left = end - now
  if (left <= 0) return { open: false, deadline: 'Registration closed' }
  if (left < DAY) return { open: true, deadline: `Closes in ${Math.max(1, Math.round(left / 3600000))} h` }
  const date = end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
  return { open: true, deadline: `Closes ${date}` }
}

export function partnerMessage(ask, who, picks) {
  const from = who ? `Hi InteractUp, this is ${who}.` : 'Hi InteractUp.'
  const list = picks.length ? ` We are interested in: ${picks.join(', ').toLowerCase()}.` : ''
  return `${from} ${ask}.${list} Can we talk?`
}
