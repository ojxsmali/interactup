const W = 1080,
  H = 1350,
  EDGE = 70

function lines(ctx, text, width) {
  const out = ['']
  for (const word of text.split(' ')) {
    const longer = `${out.at(-1)} ${word}`.trim()
    if (ctx.measureText(longer).width > width && out.at(-1)) out.push(word)
    else out[out.length - 1] = longer
  }
  return out
}

// A shareable festival poster with the hall exactly as the speaker left it.
export async function drawPoster({ name, standing, topic, photo }) {
  await Promise.all([
    document.fonts.load('600 100px "Bodoni Moda Variable"'),
    document.fonts.load('600 40px "Anek Latin Variable"'),
  ])
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#14060a'
  ctx.fillRect(0, 0, W, H)

  if (photo) {
    const top = 600,
      h = H - top,
      scale = Math.max(W / photo.width, h / photo.height),
      w = photo.width * scale
    ctx.drawImage(photo, (W - w) / 2, H - photo.height * scale, w, photo.height * scale)
    const fade = ctx.createLinearGradient(0, top, 0, top + 260)
    fade.addColorStop(0, '#14060a')
    fade.addColorStop(1, '#14060a00')
    ctx.fillStyle = '#14060a'
    ctx.fillRect(0, 0, W, top)
    ctx.fillStyle = fade
    ctx.fillRect(0, top, W, 260)
  }

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#cda45e'
  ctx.font = '600 100px "Bodoni Moda Variable"'
  const size = Math.min(210, (100 * (W - EDGE * 2)) / ctx.measureText(name).width)
  ctx.font = `600 ${size}px "Bodoni Moda Variable"`
  ctx.fillText(name, EDGE, 270)

  ctx.fillStyle = '#f5eddf'
  ctx.font = '600 62px "Bodoni Moda Variable"'
  ctx.fillText(`got ${standing} people`, EDGE, 405)
  ctx.fillText('on their feet.', EDGE, 475)
  ctx.font = '600 40px "Anek Latin Variable"'
  lines(ctx, topic, W - EDGE * 2).forEach((line, i) => ctx.fillText(line, EDGE, 545 + i * 48))

  ctx.fillStyle = '#14060a'
  ctx.fillRect(0, H - 132, W, 132)
  ctx.fillStyle = '#ecd6a6'
  ctx.fillText('InteractUp speaker booth', EDGE, H - 68)
  ctx.textAlign = 'right'
  ctx.fillText('30 seconds. Your turn.', W - EDGE, H - 68)
  ctx.strokeStyle = '#cda45e'
  ctx.lineWidth = 2
  ctx.strokeRect(32, 32, W - 64, H - 64)
  return new Promise(done => canvas.toBlob(done, 'image/png'))
}

// The print you buy at the exit of a ride: their photo in a card frame.
export async function drawRidePhoto(view) {
  await document.fonts.load('600 40px "Anek Latin Variable"')
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H + 60 }),
    ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f5eddf'
  ctx.fillRect(0, 0, W, H + 60)
  ctx.drawImage(view, 50, 50, W - 100, H - 170)
  ctx.fillStyle = '#4e0c1b'
  ctx.font = '600 74px "Bodoni Moda Variable"'
  ctx.fillText('Stage fear is a ride.', 50, H - 20)
  ctx.font = '600 34px "Anek Latin Variable"'
  ctx.fillText('InteractUp', 52, H + 32)
  ctx.textAlign = 'right'
  ctx.fillText(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), W - 52, H + 32)
  return new Promise(done => canvas.toBlob(done, 'image/png'))
}
