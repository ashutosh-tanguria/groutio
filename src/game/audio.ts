export class GameAudio {
  muted = false
  private context: AudioContext | undefined
  private nextPaint = 0

  unlock() {
    if (this.muted || typeof AudioContext === 'undefined') return
    this.context ??= new AudioContext()
    void this.context.resume().catch(() => {})
  }

  play(kind: 'paint' | 'repair' | 'refill' | 'dash' | 'empty' | 'start') {
    const context = this.context
    if (this.muted || !context || context.state !== 'running') return
    const time = context.currentTime
    if (kind === 'paint') {
      if (time < this.nextPaint) return
      this.nextPaint = time + .115
    }
    const notes = {
      paint: [190, 76, .075, .07],
      repair: [430, 860, .19, .13],
      refill: [530, 660, .11, .08],
      dash: [170, 48, .15, .11],
      empty: [112, 96, .085, .055],
      start: [290, 585, .24, .12],
    } as const
    const [start, end, duration, volume] = notes[kind]
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = kind === 'paint' || kind === 'dash' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(start, time)
    oscillator.frequency.exponentialRampToValueAtTime(end, time + duration * .8)
    gain.gain.setValueAtTime(.001, time)
    gain.gain.linearRampToValueAtTime(volume, time + .014)
    gain.gain.exponentialRampToValueAtTime(.001, time + duration)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(time)
    oscillator.stop(time + duration)
  }

  dispose() {
    if (this.context) void this.context.close().catch(() => {})
  }
}
