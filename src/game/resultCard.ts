import { textFor, type Locale } from '../i18n'
export interface ResultCard {
  name: string
  mode: string
  theme: 'brainrot' | 'asmr' | 'classic' | 'challenge'
  outcome: string
  powers: string[]
  record?: string
  caption: string
  metrics: [string, string][]
  images?: { before: HTMLCanvasElement; after?: HTMLCanvasElement }
}

const themes = {
  brainrot: { ink: '#381d2e', paper: '#fff0d7', cover: '#663548', accent: '#ffaf79', cells: ['#f7c8ba', '#f7df9a'] },
  asmr: { ink: '#22423b', paper: '#f1f2e2', cover: '#376358', accent: '#b9debb', cells: ['#d4e9cb', '#f3e6bb'] },
  classic: { ink: '#24343a', paper: '#fff0d5', cover: '#24493f', accent: '#ffca55', cells: ['#d4e9cb', '#f6dc9e'] },
  challenge: { ink: '#232f45', paper: '#f7f0e0', cover: '#344e76', accent: '#ffd78c', cells: ['#d9e5ef', '#f1dfb6'] },
}
export function drawResultCard(canvas: HTMLCanvasElement, card: ResultCard, portrait: boolean, locale: Locale = 'en') {
  const { label, t } = textFor(locale)
  const width = canvas.width = 1080
  const height = canvas.height = portrait ? 1500 : 1080
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const { ink, paper, cover, accent, cells } = themes[card.theme]
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const text = (line: string, x: number, y: number, size: number, color = ink, weight = 800, max = 904) => {
    ctx.font = `${weight} ${size}px system-ui, GroutHindi, sans-serif`
    ctx.fillStyle = color
    ctx.fillText(line, x, y, max)
  }
  fill(ink, 0, 0, width, height)
  fill(paper, 24, 24, width - 48, height - 48)
  for (let z = 0; z < (portrait ? 7 : 4); z++) for (let x = 0; x < 9; x++) {
    if ((x + 2 * z) % 5 < 3) fill(cells[(x + z) % 2], 52 + x * 110, height - 72 - z * 48, 103, 40)
  }
  fill(cover, 58, 62, 964, 184)
  fill(accent, 58, 237, 964, 9)
  text('GROUT', 91, 165, 85, paper, 950)
  text('.IO', 91 + ctx.measureText('GROUT').width, 165, 85, accent, 950)
  text(t('Grout Bhar Denge!').toLocaleUpperCase(locale), 96, 216, 25, paper)
  text(card.mode.split(' · ').map(label).join(' · ').toLocaleUpperCase(locale), 86, 314, 34, cover, 850)
  text(card.name, 84, 397, 65, ink, 950, 625)
  text(label(card.outcome), 720, 390, 34, cover, 900, 275)
  card.metrics.forEach(([metric, value], i) => {
    const left = 85 + i % 3 * 310
    const top = 452 + Math.floor(i / 3) * (portrait ? 171 : 134)
    fill(cells[i % 2], left, top, 295, 117)
    text(label(metric), left + 15, top + 33, 19, ink, 850, 270)
    text(label(value), left + 15, top + 93, 50, ink, 950, 270)
  })
  let end = portrait ? 930 : 753
  if (card.images?.after) {
    const top = portrait ? 643 : 621
    const h = portrait ? 306 : 230
    for (const [i, shot] of [card.images.before, card.images.after].entries()) {
      const left = 85 + i * 465
      fill(cover, left, top, 445, h)
      const scale = Math.min(445 / shot.width, h / shot.height)
      const w = shot.width * scale
      const height = shot.height * scale
      ctx.drawImage(shot, left + (445 - w) / 2, top + (h - height) / 2, w, height)
      fill(cover, left, top + h - 38, 115, 38)
      text(t(i ? 'END' : 'START'), left + 12, top + h - 11, 22, paper)
    }
    end = top + h - 2
  }
  const powerLine = card.powers.map(label).join(' · ')
  const wrapped = powerLine.length > 92 ? [powerLine.slice(0, powerLine.lastIndexOf(' · ', 90)), powerLine.slice(powerLine.lastIndexOf(' · ', 90) + 3)] : [powerLine]
  wrapped.forEach((line, i) => text(line, 87, end + i * 27, 23, cover))
  if (card.record) text(label(card.record), 87, end + 61, 27, ink)
  text(label(card.caption), 87, end + 123, 33, ink, 900)
}

export async function resultImage(card: ResultCard, portrait: boolean, locale: Locale = 'en') {
  const canvas = document.createElement('canvas')
  if (locale === 'hi' || /[\u0900-\u097f]/.test(card.name)) await document.fonts.load('24px GroutHindi', 'ग्राउट')
  drawResultCard(canvas, card, portrait, locale)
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
