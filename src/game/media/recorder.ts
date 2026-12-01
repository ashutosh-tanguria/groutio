import { withWebmDuration } from './webm'

export const recordingPresets = {
  light: { height: 480, fps: 24, bitrate: 1_500_000 },
  balanced: { height: 720, fps: 30, bitrate: 3_000_000 },
  high: { height: 1080, fps: 30, bitrate: 6_000_000 },
}

export type Quality = keyof typeof recordingPresets
export type FramePoint = { seconds: number; x: number; y: number }
export type Clip = {
  blob: Blob
  seconds: number
  width: number
  height: number
  audio: boolean
  created: number
  mode: string
  match: string
  caption?: string
  highlight?: string
  highlightScore?: number
  suggestedFraming?: 'fit' | 'player'
  framing?: FramePoint[]
  gameRange?: [number, number]
}

export const maxClipBytes = 48 * 1024 * 1024
const formats = {
  audio: ['video/mp4;codecs=avc1.42001f,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/mp4', 'video/webm'],
  silent: ['video/mp4;codecs=avc1.42001f', 'video/webm;codecs=vp8', 'video/mp4', 'video/webm'],
}

export function recordingMime(audio: boolean, support: (type: string) => boolean) {
  return formats[audio ? 'audio' : 'silent'].find(support)
}

export function canRecord() {
  return typeof HTMLCanvasElement.prototype.captureStream === 'function' && typeof MediaRecorder !== 'undefined'
    && !!recordingMime(false, type => MediaRecorder.isTypeSupported(type))
}

export function mediaFile(blob: Blob, name: string) {
  const type = blob.type.split(';')[0]
  const extension = type === 'video/mp4' ? 'mp4' : 'webm'
  return new File([blob], `${name}.${extension}`, { type })
}

/** One encoder and one independently playable container per take. */
export function encode(canvas: HTMLCanvasElement, fps: number, bitrate: number, audio?: MediaStreamTrack) {
  const stream = canvas.captureStream(fps)
  if (audio) stream.addTrack(audio)
  let recorder: MediaRecorder | undefined
  const release = () => stream.getVideoTracks().forEach(track => track.stop())
  for (const type of formats[audio ? 'audio' : 'silent']) {
    if (!MediaRecorder.isTypeSupported(type)) continue
    try { recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bitrate }); break } catch { /* try the next container */ }
  }
  if (!recorder) {
    release()
    throw new Error('This browser could not open a video encoder.')
  }
  const active = recorder
  let size = 0
  let failure = ''
  const chunks: Blob[] = []
  const done = new Promise<Blob>((resolve, reject) => {
    active.ondataavailable = event => {
      size += event.data.size
      if (size > maxClipBytes) {
        failure = 'Recording reached its size limit. Try a lower quality.'
        if (active.state !== 'inactive') active.stop()
      } else if (event.data.size) chunks.push(event.data)
    }
    active.onerror = () => { failure = 'The video encoder stopped unexpectedly.' }
    active.onstop = () => {
      release()
      if (failure || !chunks.length) reject(new Error(failure || 'No video was recorded.'))
      else resolve(new Blob(chunks, { type: active.mimeType }))
      chunks.length = 0
    }
  })
  try { active.start(1000) } catch (error) { release(); throw error }
  return {
    done,
    stop: () => { if (active.state !== 'inactive') active.stop() },
    cancel: () => {
      failure = 'Recording discarded.'
      release()
      if (active.state !== 'inactive') active.stop()
    },
  }
}

export class GameRecorder {
  private video = document.createElement('canvas')
  private context = this.video.getContext('2d', { alpha: false })!
  private encoder?: ReturnType<typeof encode>
  private started = 0
  private lastFrame = 0
  private reducedRate = false
  private nextFrame = 0
  private frames: FramePoint[] = []
  private lastPoint = -1
  private finished = false
  private busy = false
  private cancelled = false
  private since = performance.now()
  private slow = 0
  private recent?: Clip
  private duration = 0
  private gameRange: [number, number] = [0, 0]

  constructor(private config: { quality: Quality; rolling: number; audio?: MediaStreamTrack; mode: string; match: string },
    private update: (state: { seconds: number; available: boolean; active: boolean; warning?: string }) => void,
    private complete: (clip?: Clip) => void, private releaseAudio: () => void) {}

  frame = (source: HTMLCanvasElement, now: number, point: () => { x: number; y: number }, gameTime: number) => {
    if (this.finished || this.busy || !source.width || !source.height) return
    const preset = recordingPresets[this.config.quality]
    if (!this.encoder) {
      const scale = Math.min(1, preset.height / source.height, preset.height * 16 / 9 / source.width)
      this.video.width = Math.max(2, Math.round(source.width * scale / 2) * 2)
      this.video.height = Math.max(2, Math.round(source.height * scale / 2) * 2)
      this.started = now
      this.lastFrame = now
      this.nextFrame = now
      this.lastPoint = -1
      this.frames = []
      this.duration = 0
      this.gameRange = [gameTime, gameTime]
      this.draw(source)
      try {
        this.encoder = encode(this.video, preset.fps, preset.bitrate, this.config.audio)
        void this.encoder.done.catch(error => {
          if (!this.finished && !this.busy) this.end(undefined, error.message)
        })
      } catch {
        if (this.config.audio) {
          this.releaseAudio()
          this.config.audio = undefined
          this.update({ seconds: 0, available: !!this.recent, active: true, warning: 'Game audio unavailable. Recording silent video.' })
        } else this.end(undefined, 'Video recording could not start.')
        return
      }
    }
    const seconds = (now - this.started) / 1000
    const frameTime = now - this.lastFrame
    this.lastFrame = now
    this.slow = Math.max(0, this.slow + (frameTime > 32 ? Math.min(100, frameTime) : -frameTime * 2))
    if (this.slow >= 800 && !this.reducedRate) {
      this.reducedRate = true
      this.update({ seconds, available: !!this.recent || seconds >= 2, active: true,
        warning: 'Capture is sampling fewer frames to keep the game responsive.' })
      if (this.config.rolling) this.config.quality = 'light'
    }
    const fps = this.reducedRate ? Math.min(15, preset.fps) : preset.fps
    if (now + .25 < this.nextFrame) return
    this.nextFrame = Math.max(this.nextFrame + 1000 / fps, now)
    this.duration = seconds
    this.gameRange[1] = gameTime
    const bounds = this.draw(source)
    if (seconds - this.lastPoint >= .2) {
      this.lastPoint = seconds
      const player = point()
      if (Number.isFinite(player.x) && Number.isFinite(player.y)) this.frames.push({ seconds,
        x: (bounds.x + player.x * bounds.width) / this.video.width,
        y: (bounds.y + player.y * bounds.height) / this.video.height })
    }
    if (now - this.since >= 500) {
      this.since = now
      this.update({ seconds, available: !!this.recent || seconds >= 2, active: true })
    }
    if (this.slow >= 3500) {
      this.finish('Capture stopped after sustained slow frames.')
    } else if (seconds >= (this.config.rolling || 60)) {
      if (this.config.rolling) void this.rotate()
      else this.finish('Recording reached the 60-second limit.')
    }
  }

  private draw(source: HTMLCanvasElement) {
    const scale = Math.min(this.video.width / source.width, this.video.height / source.height)
    const width = source.width * scale
    const height = source.height * scale
    const x = (this.video.width - width) / 2
    const y = (this.video.height - height) / 2
    if (x > 0 || y > 0) {
      this.context.fillStyle = '#15221d'
      this.context.fillRect(0, 0, this.video.width, this.video.height)
    }
    this.context.drawImage(source, x, y, width, height)
    return { x, y, width, height }
  }

  private async rotate() {
    this.busy = true
    try {
      this.recent = await this.finalize() ?? this.recent
      if (this.finished) this.end(this.recent)
    } catch (error) {
      this.end(this.recent, error instanceof Error ? error.message : 'Video could not be finalized.')
    } finally { this.busy = false }
  }

  async latest() {
    if (!this.config.rolling || this.finished) return
    // Keep the completed segment available while a new one is encoded.
    if (this.duration < 2 || this.busy) return this.recent
    await this.rotate()
    return this.recent
  }

  private async finalize() {
    const encoder = this.encoder
    this.encoder = undefined
    if (!encoder) return
    encoder.stop()
    const blob = await encoder.done
    if (this.duration < .5) return
    return { blob: await withWebmDuration(blob, this.duration), seconds: this.duration, width: this.video.width, height: this.video.height,
      audio: !!this.config.audio, created: Date.now(), mode: this.config.mode, match: this.config.match,
      framing: this.frames, gameRange: this.gameRange } satisfies Clip
  }

  finish(warning?: string) {
    if (this.finished) return
    this.finished = true
    if (this.busy) return
    void this.finalize().then(clip => this.end(clip ?? this.recent, warning),
      error => this.end(this.recent, error.message))
  }

  cancel() {
    this.finished = this.cancelled = true
    this.encoder?.cancel()
    this.recent = undefined
    this.releaseAudio()
  }

  private end(clip?: Clip, warning?: string) {
    if (this.cancelled) return
    this.finished = true
    this.releaseAudio()
    this.update({ seconds: clip?.seconds ?? 0, available: !!clip, active: false, warning })
    this.complete(clip)
  }
}
