import { afterEach, expect, it, vi } from 'vitest'
import { encode } from '../../src/game/media/recorder'

class FakeRecorder {
  static latest: FakeRecorder
  static isTypeSupported(type: string) { return type.startsWith('video/webm') }
  readonly mimeType = 'video/webm'
  state: RecordingState = 'inactive'
  ondataavailable?: (event: { data: Blob }) => void
  onerror?: () => void
  onstop?: () => void

  constructor() { FakeRecorder.latest = this }
  start() { this.state = 'recording' }
  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob(['tail']) })
    this.onstop?.()
  }
}

afterEach(() => vi.unstubAllGlobals())

function setup() {
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  const stop = vi.fn()
  const stream = { getVideoTracks: () => [{ stop }], addTrack: vi.fn() }
  const canvas = { captureStream: () => stream } as unknown as HTMLCanvasElement
  return { job: encode(canvas, 24, 1_500_000), stop }
}

it('collects chunks from one container and releases its video track on stop', async () => {
  const { job, stop } = setup()
  FakeRecorder.latest.ondataavailable?.({ data: new Blob(['header']) })
  job.stop()
  const blob = await job.done
  expect(await blob.text()).toBe('headertail')
  expect(blob.type).toBe('video/webm')
  expect(stop).toHaveBeenCalledOnce()
})

it('rejects recording errors and discarded takes and stops the tracks', async () => {
  const failure = setup()
  FakeRecorder.latest.onerror?.()
  failure.job.stop()
  await expect(failure.job.done).rejects.toThrow('stopped unexpectedly')
  expect(failure.stop).toHaveBeenCalled()

  const discarded = setup()
  discarded.job.cancel()
  await expect(discarded.job.done).rejects.toThrow('discarded')
  expect(discarded.stop).toHaveBeenCalled()
})
