import { encode, type Clip, type FramePoint } from './recorder'
import { withWebmDuration } from './webm'

export const aspectSizes = { portrait: [540, 960], square: [720, 720], landscape: [960, 540] } as const
export type Aspect = keyof typeof aspectSizes
export type Crop = 'fit' | 'center' | 'player' | 'adjust'
export type ReelOptions = {
  aspect: Aspect; crop: Crop; x: number; y: number; caption: string; brand: boolean; audio: boolean
}
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function playerAt(framing: FramePoint[], seconds: number) {
  const index = Math.max(1, framing.findIndex(point => point.seconds >= seconds))
  const end = seconds > framing.at(-1)!.seconds ? framing.at(-1)! : framing[index] ?? framing[0]
  const start = seconds > end.seconds ? end : framing[index - 1]
  const weight = end.seconds > start.seconds ? clamp((seconds - start.seconds) / (end.seconds - start.seconds), 0, 1) : 0
  return { x: start.x + (end.x - start.x) * weight, y: start.y + (end.y - start.y) * weight }
}

export function composition(width: number, height: number, sourceWidth: number, sourceHeight: number,
  options: Pick<ReelOptions, 'crop' | 'x' | 'y'>, player?: { x: number; y: number }) {
  const fit = options.crop === 'fit'
  const scale = (fit ? Math.min : Math.max)(width / sourceWidth, height / sourceHeight)
  const w = sourceWidth * scale
  const h = sourceHeight * scale
  const x = options.crop === 'player' ? player?.x ?? .5 : options.crop === 'adjust' ? options.x : .5
  const y = options.crop === 'player' ? player?.y ?? .5 : options.crop === 'adjust' ? options.y : .5
  return { w, h, x: fit ? (width - w) / 2 : clamp(width / 2 - w * x, width - w, 0),
    y: fit ? (height - h) / 2 : clamp(height / 2 - h * y, height - h, 0) }
}

export function drawReel(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, options: ReelOptions, clip: Clip) {
  const { width, height } = ctx.canvas
  const background = ctx.createLinearGradient(0, 0, width, height)
  background.addColorStop(0, '#213e31')
  background.addColorStop(1, '#101d17')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)
  if (video.readyState >= 2) {
    const point = options.crop === 'player' && clip.framing?.length ? playerAt(clip.framing, video.currentTime) : undefined
    const box = composition(width, height, video.videoWidth, video.videoHeight, options, point)
    ctx.drawImage(video, box.x, box.y, box.w, box.h)
  }
  const pad = Math.floor(width * .075)
  if (options.brand) {
    ctx.font = `bold ${Math.floor(width * .062)}px system-ui, GroutHindi`
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#17231bed'
    ctx.fillRect(pad - 10, pad - 7, ctx.measureText('GROUT.IO').width + 20, width * .082)
    ctx.fillStyle = '#f8d583'
    ctx.fillText('GROUT.IO', pad, pad)
  }
  if (options.caption.trim()) {
    const font = Math.floor(width * .06)
    ctx.font = `bold ${font}px system-ui, GroutHindi`
    const words = options.caption.trim().split(/\s+/)
    const lines: string[] = []
    let line = ''
    for (const word of words) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > width - pad * 2) {
        lines.push(line)
        line = word
      } else line = next
    }
    if (line) lines.push(line)
    const shown = lines.slice(0, 3)
    if (lines.length > shown.length) shown[shown.length - 1] += '…'
    const lineHeight = font * 1.5
    const y = height - pad - shown.length * lineHeight
    ctx.fillStyle = '#101d17e8'
    ctx.fillRect(pad - 10, y - 10, width - 2 * pad + 20, shown.length * lineHeight + 16)
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#fff5de'
    shown.forEach((caption, i) => ctx.fillText(caption, pad, y + i * lineHeight, width - pad * 2))
  }
}

function waitFor(video: HTMLVideoElement, event: 'loadeddata', signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const listeners = new AbortController()
    const done = (error?: unknown) => {
      listeners.abort()
      signal.removeEventListener('abort', abort)
      if (error) reject(error)
      else resolve()
    }
    const abort = () => done(signal.reason)
    if (signal.aborted) { abort(); return }
    signal.addEventListener('abort', abort, { once: true })
    video.addEventListener(event, () => done(), { signal: listeners.signal })
    video.addEventListener('error', () => done(new Error('This video could not be decoded.')), { signal: listeners.signal })
  })
}

export async function exportReel(clip: Clip, options: ReelOptions, progress: (value: number) => void, signal: AbortSignal) {
  if (/[\u0900-\u097f]/.test(options.caption)) await document.fonts.load('24px GroutHindi', options.caption)
  signal.throwIfAborted()
  const url = URL.createObjectURL(clip.blob)
  const video = document.createElement('video')
  video.playsInline = true
  const canvas = document.createElement('canvas')
  const [width, height] = aspectSizes[options.aspect]
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })!
  let audio: AudioContext | undefined
  let track: MediaStreamTrack | undefined
  let recorder: ReturnType<typeof encode> | undefined
  let raf = 0
  let completed = false
  const job = new AbortController()
  const abort = () => job.abort(signal.reason)
  if (signal.aborted) abort()
  signal.addEventListener('abort', abort, { once: true })
  const timeout = window.setTimeout(() => job.abort(new Error('Video export ran out of time.')), 80_000)
  const background = () => { if (document.hidden) job.abort(new Error('Keep this page visible while exporting.')) }
  document.addEventListener('visibilitychange', background, { signal: job.signal })
  try {
    if (options.audio && clip.audio) {
      audio = new AudioContext()
      const stream = audio.createMediaStreamDestination()
      audio.createMediaElementSource(video).connect(stream)
      track = stream.stream.getAudioTracks()[0]
      await audio.resume()
      if (audio.state !== 'running') throw new Error('Game audio could not start. Try exporting with audio off.')
    } else video.muted = true
    const ready = waitFor(video, 'loadeddata', job.signal)
    video.src = url
    await ready
    drawReel(ctx, video, options, clip)
    recorder = encode(canvas, 30, 2_500_000, track)
    const encoder = recorder
    const playback = new Promise<void>((resolve, reject) => {
      const signal = job.signal
      if (signal.aborted) { reject(signal.reason); return }
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      video.addEventListener('ended', () => resolve(), { once: true, signal })
      video.addEventListener('error', () => reject(new Error('The source video stopped playing.')), { once: true, signal })
      const render = () => {
        if (signal.aborted) return
        drawReel(ctx, video, options, clip)
        progress(clamp(video.currentTime / clip.seconds, 0, .99))
        raf = requestAnimationFrame(render)
      }
      void video.play().then(render, reject)
    })
    await Promise.race([playback, encoder.done.then(() => { throw new Error('The encoder stopped early.') })])
    encoder.stop()
    const blob = await encoder.done
    job.signal.throwIfAborted()
    completed = true
    progress(1)
    return await withWebmDuration(blob, video.currentTime || clip.seconds)
  } finally {
    if (!completed) recorder?.cancel()
    job.abort()
    signal.removeEventListener('abort', abort)
    window.clearTimeout(timeout)
    cancelAnimationFrame(raf)
    video.pause()
    video.removeAttribute('src')
    video.load()
    track?.stop()
    if (audio) void audio.close().catch(() => {})
    URL.revokeObjectURL(url)
  }
}
