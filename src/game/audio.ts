import type { GameEvent } from './core/simulation'

const cues = {
  power: [[220, 540, .24, .15], [440, 880, .3, .11, .08]],
  'power-end': [[410, 210, .17, .08]],
  'power-step': [[96, 45, .18, .12]],
  paint: [[190, 76, .075, .05]],
  repair: [[430, 570, .13, .085], [680, 880, .18, .08, .065]],
  refill: [[530, 660, .11, .07]],
  dash: [[170, 48, .15, .105]],
  empty: [[112, 96, .085, .055]],
  countdown: [[340, 365, .13, .085]],
  start: [[435, 580, .15, .095], [650, 870, .26, .09, .07]],
  capture: [[295, 390, .14, .115], [392, 590, .19, .10, .065], [590, 790, .27, .085, .125]],
  upgrade: [[523, 659, .18, .09], [659, 783, .21, .085, .075], [783, 1046, .32, .08, .15]],
  cut: [[270, 105, .19, .11], [150, 77, .27, .065, .07]],
  hit: [[160, 320, .12, .09], [420, 525, .16, .075, .06]],
  respawn: [[230, 525, .18, .09]],
  pickup: [[540, 890, .155, .10]],
  break: [[130, 45, .21, .10]],
  rebuild: [[340, 570, .13, .085], [510, 710, .18, .07, .06]],
  build: [[280, 425, .12, .09], [550, 690, .12, .06, .05]],
  smash: [[160, 47, .17, .15], [94, 42, .21, .085, .038]],
  restore: [[395, 698, .19, .075], [680, 880, .15, .06, .08]],
  shove: [[70, 170, .12, .085], [230, 88, .14, .05, .05]],
  salvage: [[500, 260, .13, .07]],
  finish: [[392, 485, .19, .10], [495, 590, .21, .09, .11], [590, 783, .36, .08, .22]],
} as const satisfies Record<GameEvent['kind'] | 'hit', ReadonlyArray<readonly [number, number, number, number, number?]>>

export class GameAudio {
  muted = false
  private context: AudioContext | undefined
  private output: GainNode | undefined
  private readonly next = new Map<keyof typeof cues, number>()
  private voices = 0

  unlock() {
    if (this.muted || typeof AudioContext === 'undefined') return
    if (!this.context) {
      this.context = new AudioContext()
      this.output = this.context.createGain()
      this.output.connect(this.context.destination)
    }
    void this.context.resume().catch(() => {})
  }

  play(kind: keyof typeof cues) {
    const context = this.context
    if (this.muted || !context || context.state !== 'running' || !this.output) return
    const now = context.currentTime
    if (now < (this.next.get(kind) ?? 0)) return
    this.next.set(kind, now + (kind === 'paint' ? .115 : .15))
    for (const [start, end, duration, volume, delay = 0] of cues[kind]) {
      if (this.voices >= 16) break
      const time = now + delay
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = ['paint', 'dash', 'break', 'cut', 'smash', 'shove'].includes(kind) ? 'triangle' : 'sine'
      oscillator.frequency.setValueAtTime(start, time)
      oscillator.frequency.exponentialRampToValueAtTime(end, time + duration * .8)
      gain.gain.setValueAtTime(.001, time)
      gain.gain.linearRampToValueAtTime(volume, time + .014)
      gain.gain.exponentialRampToValueAtTime(.001, time + duration)
      oscillator.connect(gain).connect(this.output)
      this.voices++
      oscillator.onended = () => { this.voices--; oscillator.disconnect(); gain.disconnect() }
      oscillator.start(time)
      oscillator.stop(time + duration)
    }
  }

  dispose() {
    if (this.context) void this.context.close().catch(() => {})
  }
}
