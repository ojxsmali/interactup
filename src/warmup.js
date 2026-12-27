const pause = ms => new Promise(done => setTimeout(done, ms))

// The first time Chromium paints a new gradient, shadow or mask it stops for up to 0.1 s.
// So every section is painted once, too faint to see, while the visitor is still reading behind the curtain.
export async function warmUp() {
  if (!navigator.userAgentData) return // only Chromium has this, and only Chromium needs it
  for (const section of document.querySelectorAll('main > section:not(:first-child), footer')) {
    const copy = section.cloneNode(true)
    for (const el of copy.querySelectorAll('img, video, canvas, dialog')) el.remove()
    for (const el of copy.querySelectorAll('[style]')) el.style.opacity = el.style.transform = ''
    for (const el of [copy, ...copy.querySelectorAll('[id], [name]')]) {
      el.removeAttribute('id')
      el.removeAttribute('name')
    }
    const box = document.createElement('div')
    box.className = 'warmup'
    box.inert = true
    box.append(copy)
    document.body.append(box)
    await pause(180)
    box.remove()
  }
}
