import { STEP } from './classic'

export class FixedClock {
  private accumulator = 0

  constructor(private readonly maxSteps = 5) {}

  advance(delta: number, update: () => void) {
    this.accumulator += Math.min(Math.max(delta, 0), STEP * this.maxSteps)
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP
      update()
    }
    return this.accumulator / STEP
  }

  reset() {
    this.accumulator = 0
  }
}
