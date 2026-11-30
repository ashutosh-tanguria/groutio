import { STEP } from './simulation'

export class FixedClock {
  private accumulator = 0

  advance(delta: number, update: () => void) {
    this.accumulator += Math.min(Math.max(delta, 0), STEP * 5)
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
