import type { GameEvent } from './core/simulation'

const cues = {
  'grout-stroke': [[570, 505, .12, .044]],
  transform: [[498, 658, .21, .075], [659, 986, .37, .06, .1]],
  reaction: [[349, 438, .13, .065], [440, 372, .15, .047, .12]],
  ui: [[390, 530, .075, .07]],
  spray: [[155, 81, .14, .028]],
  dialogue: [[255, 315, .08, .035], [218, 260, .10, .028, .08]],
  loss: [[352, 320, .24, .07], [296, 216, .36, .08, .15]],
  achievement: [[587, 784, .14, .071], [784, 1175, .27, .055, .08]],
  secret: [[392, 604, .14, .11], [660, 1045, .22, .10, .10]],
  world: [[277, 420, .25, .13], [420, 552, .21, .09, .12]],
  'world-impact': [[145, 54, .25, .12]],
  'world-action': [[449, 730, .19, .13], [740, 985, .24, .09, .09]],
  festival: [[268, 220, .13, .11], [395, 440, .17, .06, .11], [164, 80, .15, .11, .28]],
  buffalo: [[140, 92, .25, .10], [108, 82, .25, .08, .18]],
  engine: [[47, 74, .2, .10], [68, 55, .22, .09, .16]],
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
} as const satisfies Record<GameEvent['kind'] | 'hit' | 'festival' | 'buffalo' | 'engine' | 'ui' | 'spray' | 'dialogue' | 'loss' | 'achievement', ReadonlyArray<readonly [number, number, number, number, number?]>>

export const audioDefaults = { volume: .8, music: .28, effects: .85, dialogue: .65, ambient: .3 }
export type AudioMix = typeof audioDefaults
type Soundtrack = 'classic' | 'sandbox' | 'brainrot' | 'asmr'
const themes = {
  classic: { beat: .29, notes: [196, 0, 294, 247, 220, 0, 330, 262] },
  sandbox: { beat: .48, notes: [196, 0, 247, 294, 0, 220, 247, 0] },
  brainrot: { beat: .19, notes: [147, 220, 0, 196, 262, 165, 0, 220] },
  asmr: { beat: .72, notes: [131, 196, 262, 0, 165, 247, 294, 0] },
} satisfies Record<Soundtrack, { beat: number; notes: number[] }>

export class GameAudio {
  private silent = false
  private mix: AudioMix = audioDefaults
  private context: AudioContext | undefined
  private output: GainNode | undefined
  private readonly next = new Map<keyof typeof cues, number>()
  private voices = 0
  private beat = 0
  private nextBeat = 0
  private nextAmbient = 0
  private soundtrack?: Soundtrack

  get muted() { return this.silent }
  set muted(value: boolean) {
    this.silent = value
    this.setOutput()
  }

  configure(mix: AudioMix) {
    this.mix = mix
    this.setOutput()
  }

  private setOutput() {
    if (this.output && this.context) this.output.gain.setTargetAtTime(this.silent ? 0 : this.mix.volume, this.context.currentTime, .018)
  }

  unlock() {
    if (this.muted || typeof AudioContext === 'undefined') return
    try {
      if (!this.context) {
        this.context = new AudioContext()
        this.output = this.context.createGain()
        this.output.gain.value = this.mix.volume
        this.output.connect(this.context.destination)
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch { /* gameplay and subtitles remain available without audio */ }
  }

  captureOutput() {
    this.unlock()
    const context = this.context
    const output = this.output
    if (!context || !output) return
    try {
      const destination = context.createMediaStreamDestination()
      const [track] = destination.stream.getAudioTracks()
      if (!track) return
      output.connect(destination)
      let released = false
      return { track, release: () => {
        if (released) return
        released = true
        output.disconnect(destination)
        track.stop()
      } }
    } catch { return }
  }

  play(kind: keyof typeof cues, pan = 0) {
    const context = this.context
    const level = kind === 'dialogue' ? this.mix.dialogue : this.mix.effects
    if (this.muted || !level || !context || context.state === 'closed') return
    const now = context.currentTime
    if (now < (this.next.get(kind) ?? 0)) return
    this.next.set(kind, now + (kind === 'spray' ? .16 : kind === 'paint' ? .115 : .15))
    const shape = ['spray', 'paint', 'dash', 'break', 'cut', 'smash', 'shove'].includes(kind) ? 'triangle' : 'sine'
    for (const [start, end, duration, volume, delay = 0] of cues[kind]) {
      this.note(start, end, duration, volume * level, now + delay, shape, pan)
    }
  }

  tick(soundtrack?: Soundtrack) {
    if (this.soundtrack !== soundtrack) {
      this.soundtrack = soundtrack
      this.beat = this.nextBeat = this.nextAmbient = 0
    }
    const context = this.context
    if (!soundtrack || !context || context.state !== 'running' || this.muted || !this.mix.volume) return
    const now = context.currentTime
    const { beat, notes } = themes[soundtrack]
    if (this.mix.music && now >= this.nextBeat) {
      const index = this.beat++ % notes.length
      const pitch = notes[index]
      this.nextBeat = now + beat
      if (pitch) {
        this.note(pitch, pitch, beat * (soundtrack === 'asmr' ? 2.5 : 1.2), .085 * this.mix.music, now)
        if (index % 4 === 0) this.note(pitch / 2, pitch / 2, beat * 1.5, .058 * this.mix.music, now)
      }
    }
    if (this.mix.ambient && now >= this.nextAmbient) {
      this.nextAmbient = now + (soundtrack === 'asmr' ? 3.9 : 5.3)
      this.note(440, 510, .37, .012 * this.mix.ambient, now, 'sine', -.55)
      this.note(587, 690, .53, .009 * this.mix.ambient, now + .23, 'sine', .38)
    }
  }

  private note(start: number, end: number, duration: number, level: number, time: number, type: OscillatorType = 'sine', pan = 0) {
    const context = this.context
    if (!context || !this.output || this.voices >= 16 || level <= .001) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const stereo = pan && typeof context.createStereoPanner === 'function' ? context.createStereoPanner() : undefined
    oscillator.type = type
    oscillator.frequency.setValueAtTime(start, time)
    oscillator.frequency.exponentialRampToValueAtTime(end, time + duration * .8)
    gain.gain.setValueAtTime(.001, time)
    gain.gain.linearRampToValueAtTime(level, time + .014)
    gain.gain.exponentialRampToValueAtTime(.001, time + duration)
    oscillator.connect(gain)
    if (stereo) {
      stereo.pan.value = Math.max(-1, Math.min(1, pan))
      gain.connect(stereo).connect(this.output)
    } else gain.connect(this.output)
    this.voices++
    oscillator.onended = () => { this.voices--; oscillator.disconnect(); gain.disconnect(); stereo?.disconnect() }
    oscillator.start(time)
    oscillator.stop(time + duration)
  }

  suspend() {
    this.tick()
    if (this.context?.state === 'running') void this.context.suspend().catch(() => {})
  }

  dispose() {
    if (this.context) void this.context.close().catch(() => {})
  }
}
