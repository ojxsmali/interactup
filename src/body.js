// What the camera models see, turned into simple answers. The numbers come from MediaPipe.
const EYES_OFF = [
  'eyeLookOutLeft',
  'eyeLookOutRight',
  'eyeLookUpLeft',
  'eyeLookUpRight',
  'eyeLookDownLeft',
  'eyeLookDownRight',
]

// Facing the screen with the eyes near the middle counts as eye contact.
// `matrix` is the column-major head pose, so 8 to 10 is the way the face points.
export function isLooking(shapes, matrix) {
  const turned = Math.abs(Math.atan2(matrix[8], matrix[10])) > 0.45
  const tilted = Math.abs(Math.asin(matrix[9])) > 0.5
  const off = shapes.some(s => EYES_OFF.includes(s.categoryName) && s.score > 0.65)
  return !turned && !tilted && !off
}

// How wide the smile is, 0 to 1.
export function smileOf(shapes) {
  const score = name => shapes.find(s => s.categoryName === name)?.score ?? 0
  return (score('mouthSmileLeft') + score('mouthSmileRight')) / 2
}

const LEFT = [11, 15],
  RIGHT = [12, 16] // shoulder, wrist

// How high each arm is: 0 hangs down, 1 points straight up.
export function armsUp(points, aspect) {
  const raise = ([shoulder, wrist]) => {
    const s = points[shoulder],
      w = points[wrist]
    if (w.visibility < 0.4) return 0
    return Math.abs(Math.atan2((w.x - s.x) * aspect, w.y - s.y)) / Math.PI
  }
  return { left: raise(LEFT), right: raise(RIGHT) }
}
