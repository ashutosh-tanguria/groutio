import { CELLS, WIDTH, HEIGHT, createTerrain, neighbors } from './map'

export class Territory {
  readonly blocked: Uint8Array
  readonly owner = new Uint8Array(CELLS)
  readonly trail = new Uint8Array(CELLS)
  readonly pressure = new Uint8Array(CELLS)
  readonly pressureUntil = new Float32Array(CELLS)
  readonly protectedUntil = new Float32Array(CELLS)
  readonly changedAt = new Float32Array(CELLS).fill(-1)
  readonly counts: Uint16Array
  readonly claimable: number
  readonly dirty = new Set<number>()
  private readonly before = new Uint8Array(CELLS)
  private readonly after = new Uint8Array(CELLS)
  private readonly queue = new Int16Array(CELLS)
  private readonly contested = new Set<number>()

  constructor(teams: number, bounds?: { left: number; right: number; top: number; bottom: number }) {
    this.blocked = createTerrain()
    if (bounds) for (let cell = 0; cell < CELLS; cell++) {
      const x = cell % WIDTH
      const z = Math.floor(cell / WIDTH)
      if (x < bounds.left || x > bounds.right || z < bounds.top || z > bounds.bottom) this.blocked[cell] = 1
    }
    this.claimable = CELLS - this.blocked.reduce((sum, value) => sum + value, 0)
    this.counts = new Uint16Array(teams + 1)
    this.counts[0] = this.claimable
  }

  claim(cell: number, id: number, time: number, shield = 0, delay = 0) {
    if (this.blocked[cell] !== 0 || this.owner[cell] === id) return false
    this.counts[this.owner[cell]]--
    this.owner[cell] = id
    this.counts[id]++
    this.protectedUntil[cell] = time + shield
    this.changedAt[cell] = time + delay
    this.clearPressure(cell)
    this.dirty.add(cell)
    return true
  }

  markTrail(cell: number, id: number) {
    this.trail[cell] = id
    this.dirty.add(cell)
  }

  clearTrail(path: number[]) {
    for (const cell of path) this.markTrail(cell, 0)
    path.length = 0
  }

  pressureTile(cell: number, id: number, time: number) {
    if (this.pressure[cell] === id && time < this.pressureUntil[cell]) return true
    this.pressure[cell] = id
    this.pressureUntil[cell] = time + .8
    this.contested.add(cell)
    this.dirty.add(cell)
    return false
  }

  clearPressure(cell: number) {
    if (!this.contested.delete(cell)) return
    this.pressure[cell] = 0
    this.dirty.add(cell)
  }

  expirePressure(time: number) {
    for (const cell of this.contested) {
      if (time >= this.pressureUntil[cell]) this.clearPressure(cell)
    }
  }

  closeLoop(id: number, path: number[]) {
    this.flood(this.before, id, false)
    this.flood(this.after, id, true)
    const captured = new Set(path)
    for (let cell = 0; cell < CELLS; cell++) {
      if (!this.blocked[cell] && this.before[cell] && !this.after[cell] && this.owner[cell] !== id) captured.add(cell)
    }
    return captured
  }

  private flood(seen: Uint8Array, id: number, includeTrail: boolean) {
    seen.fill(0)
    let end = 0
    const visit = (cell: number) => {
      if (cell < 0 || seen[cell] || this.owner[cell] === id || includeTrail && this.trail[cell] === id) return
      seen[cell] = 1
      this.queue[end++] = cell
    }
    // Nonclaimable ground stays open to the flood. Walls alone cannot complete a loop.
    for (let x = 0; x < WIDTH; x++) {
      visit(x)
      visit((HEIGHT - 1) * WIDTH + x)
    }
    for (let z = 1; z < HEIGHT - 1; z++) {
      visit(z * WIDTH)
      visit(z * WIDTH + WIDTH - 1)
    }
    for (let start = 0; start < end; start++) {
      for (const cell of neighbors[this.queue[start]]) visit(cell)
    }
  }
}
