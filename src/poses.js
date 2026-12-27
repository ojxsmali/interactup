// The shape the name takes in each part of the page.
// A pose is [top, bottom] for each of the ten letters, from 0 (the rail) to 100 (the floor).
import { ramp } from './story.js'

const hang = lengths => ({ floor: 0, letters: lengths.map(length => [0, length]) })
const stand = heights => ({ floor: 1, letters: heights.map(height => [100 - height, 100]) })

export const SHUT = hang(Array(10).fill(100))
export const CURTAIN = hang([100, 86, 74, 66, 61, 61, 66, 74, 86, 100])

// A train of letters going over the hills. `through` is how far along the ride you are.
function wave(through) {
  const letters = Array.from({ length: 10 }, (_, i) => {
    const top = 20 + 20 * Math.sin(i * 0.75 - through * 22)
    return [top, top + 60]
  })
  return { floor: 1, letters }
}

const small = stand(Array(10).fill(44))
const oneFace = stand([44, 44, 44, 44, 44, 100, 44, 44, 44, 44])
const oneRow = stand([44, 44, 58, 76, 92, 100, 92, 76, 58, 44])
const everyone = stand(Array(10).fill(100))

export const STORY = [
  { at: [0.05, 0.16], pose: small }, // everyone is looking at you
  { at: [0.44, 0.52], pose: oneFace },
  { at: [0.64, 0.76], pose: oneRow },
  { at: [0.8, 0.92], pose: everyone },
]

export const SECTIONS = [
  { id: 'streak', pose: stand([44, 50, 56, 62, 68, 75, 81, 87, 94, 100]) }, // a little taller every day
  { id: 'ride', pose: wave },
  {
    id: 'circles', // flags on the rope
    pose: { floor: 0, letters: [0, 14, 25, 33, 37, 37, 33, 25, 14, 0].map(sag => [sag, sag + 63]) },
  },
  { id: 'contests', pose: stand([48, 48, 48, 74, 100, 100, 100, 62, 62, 62]) }, // the podium
  {
    id: 'events', // posters pinned up anyhow
    pose: {
      floor: 0,
      letters: [0, 26, 8, 38, 0, 30, 12, 36, 4, 22].map((top, i) => [top, top + (i % 2 ? 60 : 72)]),
    },
  },
  { id: 'india', pose: stand([58, 100, 74, 92, 62, 86, 54, 70, 50, 64]) }, // cities on the map
  { id: 'partner', pose: stand([100, 88, 76, 64, 54, 54, 64, 76, 88, 100]) }, // two sides meet
  { id: 'team', pose: stand([72, 86, 78, 94, 82, 100, 88, 76, 92, 80]) }, // a group photo
  { id: 'questions', pose: stand([50, 50, 50, 50, 50, 50, 50, 58, 78, 100]) }, // a voice going up at the end
  { id: 'finale', pose: everyone },
]

const mix = (a, b, t) => a + (b - a) * t
export const blend = (from, to, t) => ({
  floor: mix(from.floor, to.floor, t),
  letters: from.letters.map(([top, bottom], i) => [
    mix(top, to.letters[i][0], t),
    mix(bottom, to.letters[i][1], t),
  ]),
})

// `arrived` holds how far each section has come into view, 0 to 1, in the order of SECTIONS.
export function poseAt(story, arrived, through) {
  let pose = CURTAIN
  for (const stop of STORY) pose = blend(pose, stop.pose, ramp(story, ...stop.at))
  SECTIONS.forEach((stop, i) => {
    const target = typeof stop.pose === 'function' ? stop.pose(through) : stop.pose
    pose = blend(pose, target, ramp(arrived[i], 0, 1))
  })
  return pose
}
