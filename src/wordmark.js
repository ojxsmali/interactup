// The InteractUp name, drawn letter by letter so that every letter can be any height without getting thinner.
const STEM = 11.5
const THIN = 4.6
const HAIR = THIN * 1.3
const GAP = 5.5
const WIDTHS = { I: 1, N: 2.9, T: 2.7, E: 2.3, R: 2.7, A: 3.1, C: 2.6, U: 2.8, P: 2.6 }
const KERN = { IN: 0.1, NT: -0.15, TE: -0.2, ER: 0.2, RA: -0.55, AC: -0.45, CT: -0.2, TU: -0.05, UP: 0.1 }
const NAME = [...'INTERACTUP']

const box = (x0, y0, x1, y1) => `M${x0} ${y0}H${x1}V${y1}H${x0}z`

function bowl(w, h, low) {
  const r = Math.min(w * 0.62, (h - low) / 2)
  const rx = Math.max(r - STEM, 0.1)
  const ry = r - THIN
  const x = w - r
  const inner = w - STEM
  return (
    `M0 0H${x}A${r} ${r} 0 0 1 ${w} ${r}V${h - low - r}A${r} ${r} 0 0 1 ${x} ${h - low}H0V${h - low - THIN}H${x}` +
    `A${rx} ${ry} 0 0 0 ${inner} ${h - low - r}V${r}A${rx} ${ry} 0 0 0 ${x} ${THIN}H0z`
  )
}

const SHAPES = {
  I: (w, h) => box(0, 0, w, h),
  N: (w, h) =>
    box(0, 0, HAIR, h) + box(w - HAIR, 0, w, h) + `M0 0H${STEM * 1.15}L${w} ${h}H${w - STEM * 1.15}z`,
  T: (w, h) => box(0, 0, w, THIN) + box((w - STEM) / 2, 0, (w + STEM) / 2, h),
  E: (w, h) =>
    box(0, 0, STEM, h) +
    box(0, 0, w, THIN) +
    box(0, h * 0.56 - THIN / 2, w * 0.88, h * 0.56 + THIN / 2) +
    box(0, h - THIN, w, h),
  P: (w, h) => box(0, 0, STEM, h) + bowl(w, h, h * 0.4),
  R: (w, h) => {
    const top = h * 0.56 - THIN / 2
    return (
      box(0, 0, STEM, h) +
      bowl(w * 0.96, h, h * 0.44) +
      `M${w * 0.22} ${top}H${w * 0.22 + STEM * 1.05}L${w * 1.06} ${h}H${w * 1.06 - STEM * 1.12}z`
    )
  },
  A: (w, h) => {
    const left = w / 2 - THIN * 0.7
    const right = w / 2 + THIN * 0.7
    return (
      `M${left} 0H${right}L${w} ${h}H${w - STEM * 1.1}z` +
      `M${left} 0H${right}L${THIN * 1.25} ${h}H0z` +
      box(w * 0.17, h * 0.7, w * 0.75, h * 0.7 + THIN)
    )
  },
  C: (w, h) => {
    const r = w / 2
    const rx = (w - STEM - HAIR) / 2
    const ry = r - THIN
    const cut = Math.min(h * 0.3, r * 1.5)
    const thin = w - HAIR
    return (
      `M${w} ${cut}V${r}A${r} ${r} 0 0 0 0 ${r}V${h - r}A${r} ${r} 0 0 0 ${w} ${h - r}V${h - cut}H${thin}V${h - r}` +
      `A${rx} ${ry} 0 0 1 ${STEM} ${h - r}V${r}A${rx} ${ry} 0 0 1 ${thin} ${r}V${cut}z`
    )
  },
  U: (w, h) => {
    const r = w / 2
    const rx = (w - STEM - HAIR) / 2
    return (
      `M0 0H${STEM}V${h - r}A${rx} ${r - THIN} 0 0 0 ${w - HAIR} ${h - r}V0H${w}V${h - r}` +
      `A${r} ${r} 0 0 1 0 ${h - r}z`
    )
  },
}

let pen = 0
export const LETTERS = NAME.map((letter, i) => {
  const x = pen
  const w = WIDTHS[letter] * STEM
  pen += w * (letter === 'R' ? 1.06 : 1) + GAP + STEM * (KERN[letter + NAME[i + 1]] ?? 0)
  return { x, draw: height => SHAPES[letter](w, height) }
})
const width = pen - GAP
export const RAIL = { x: -5, y: -9, width: width + 10, height: 4 }
export const FLOOR = { ...RAIL, y: 105, width: 0 }
export const VIEW_BOX = `-5 -9 ${width + 10} 118`
