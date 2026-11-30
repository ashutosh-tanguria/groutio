export interface ResultCard {
  name: string
  mode: string
  rank?: number
  territory?: number
  score: number
  combo: number
  repairs: number
  destroyed: number
  powers: string[]
  record?: string
  caption: string
  metrics?: [string, string][]
}

export function drawResultCard(canvas: HTMLCanvasElement, card: ResultCard, portrait: boolean) {
  const width = canvas.width = 1080
  const height = canvas.height = portrait ? 1500 : 1080
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const ink = '#24343a'
  const teal = '#188d7a'
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const text = (line: string, x: number, y: number, size: number, color = ink, weight = 800, max = 904) => {
    ctx.font = `${weight} ${size}px system-ui, sans-serif`
    ctx.fillStyle = color
    ctx.fillText(line, x, y, max)
  }
  fill(ink, 0, 0, width, height)
  fill('#fff0d5', 24, 24, width - 48, height - 48)
  for (let z = 0; z < (portrait ? 7 : 4); z++) for (let x = 0; x < 9; x++) {
    if ((x + 2 * z) % 5 < 3) fill((x + z) % 2 ? '#d1e4c5' : '#f1cbb0', 52 + x * 110, height - 72 - z * 48, 103, 40)
  }
  fill('#24493f', 58, 62, 964, 184)
  fill('#ffca55', 58, 237, 964, 9)
  text('GROUT', 91, 165, 85, '#fff0d5', 950)
  text('.IO', 430, 165, 85, '#ffca55', 950)
  text('GROUT BHAR DENGE!', 96, 216, 25, '#fff0d5')
  text(card.mode.toUpperCase(), 86, 319, 32, teal, 850)
  text(card.name, 84, 406, 65, ink, 950)
  const data = card.metrics ?? [
    ['SCORE', card.score.toLocaleString('en-IN')],
    ...(card.territory === undefined ? [] : [['TURF', `${card.territory.toFixed(2)}%`]]),
    ...(card.rank === undefined ? [] : [['RANK', `#${card.rank}`]]),
    ['COMBO', `×${card.combo}`], ['REPAIRS', String(card.repairs)], ['STRUCTURES BROKEN', String(card.destroyed)],
  ]
  data.forEach(([label, value], i) => {
    const left = 85 + i % 3 * 310
    const top = 452 + Math.floor(i / 3) * (portrait ? 171 : 134)
    fill(i % 2 ? '#f6dc9e' : '#d4e9cb', left, top, 295, 117)
    text(label, left + 15, top + 33, 19, ink, 850, 270)
    text(value, left + 15, top + 93, 50, ink, 950, 270)
  })
  const end = portrait ? 930 : 753
  const powerLine = card.powers.join(' · ')
  const wrapped = powerLine.length > 92 ? [powerLine.slice(0, powerLine.lastIndexOf(' · ', 90)), powerLine.slice(powerLine.lastIndexOf(' · ', 90) + 3)] : [powerLine]
  wrapped.forEach((line, i) => text(line, 87, end + i * 27, 23, teal))
  if (card.record) text(card.record, 87, end + 61, 27, ink)
  text(card.caption, 87, end + 123, 33, ink, 900)
}

export async function resultImage(card: ResultCard, portrait: boolean) {
  const canvas = document.createElement('canvas')
  drawResultCard(canvas, card, portrait)
  const image = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob)
    else reject(new Error('Could not create the result image'))
  }, 'image/png'))
  return new File([image], `grout-result-${portrait ? 'portrait' : 'square'}.png`, { type: 'image/png' })
}

export function downloadCard(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
