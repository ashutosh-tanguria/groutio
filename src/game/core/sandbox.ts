import { STEP } from './classic'
import { CELLS, cellAt, cellX, cellZ, depots, potholes } from './map'
import type { Worker } from './simulation'

export const sandboxTools = ['grout', 'wreck', 'wall', 'bridge', 'ramp', 'platform', 'crate', 'barrel', 'salvage'] as const
export type SandboxTool = typeof sandboxTools[number]
export const cameraViews = ['isometric', 'third-person', 'free'] as const
export type CameraView = typeof cameraViews[number]
export interface SandboxOptions { unlimited: boolean; gravity: number; locals: boolean; rival: boolean }
export const DEFAULT_SANDBOX: SandboxOptions = { unlimited: true, gravity: 12, locals: false, rival: false }
export const costs = { wall: 6, bridge: 15, ramp: 8, platform: 8, crate: 4, barrel: 4 } as const
export const MAX_PROPS = 24
export const MAX_DEBRIS = 72
export const RAMP_HEIGHT = .65
const MAX_HISTORY = 48
const RANGE = 5.4
const CRATE = .32
const drain = new Set(Array.from({ length: 6 }, (_, i) => cellAt(19, 15 + i)))
export const drainCells = [...drain]
const reserved = new Set([...depots.map(({ x, z }) => cellAt(x, z)), ...potholes.map(([x, z]) => cellAt(x, z))])

type Build = 'wall' | 'bridge' | 'ramp' | 'platform'
export interface Piece {
  kind: Build
  turn: number
  tint: number
  strength: number
  assembly: number
  anchor: number
  base: number
  placed?: boolean
}
export interface Prop { kind: 'crate' | 'barrel'; x: number; z: number; vx: number; vz: number; spin: number }
export interface Debris {
  x: number; y: number; z: number; vx: number; vy: number; vz: number
  size: number; spin: number; tint: number; life: number
}
type Edit =
  | { cells: number[]; before: (Piece | undefined)[]; after: (Piece | undefined)[]; spent: number }
  | { prop: Prop; added: boolean; spent: number }
export interface Target { cells: number[]; turn: number; valid: boolean }
export type WorkshopEvent = 'build' | 'smash' | 'restore' | 'shove' | 'salvage'
type Emit = (kind: WorkshopEvent, x: number, z: number) => void

const headings = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
const colors = { wall: 0xe18457, bridge: 0xd9a354, ramp: 0x62a6b4, platform: 0x439c91 }
const ruin = (piece: Piece) => piece.strength === 0

export class Sandbox {
  readonly options: SandboxOptions
  readonly pieces: (Piece | undefined)[] = Array.from({ length: CELLS })
  readonly props: Prop[] = []
  readonly debris: Debris[] = Array.from({ length: MAX_DEBRIS }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, spin: 0, tint: 0, life: 0,
  }))
  readonly dirty = new Set<number>()
  built = 0
  structuresBuilt = 0
  ownBroken = 0
  broken = 0
  target: Target | undefined
  private assembly = 0
  private debrisIndex = 0
  private readonly history: Edit[] = []

  constructor(options: SandboxOptions, private readonly blocked: Uint8Array, private readonly random: () => number) {
    this.options = { ...DEFAULT_SANDBOX }
    this.configure(options)
    for (const [x, z] of [[13, 14], [14, 14], [15, 14], [16, 14], [13, 15], [16, 15], [13, 16], [16, 16]]) {
      const tint = [0xde8056, 0xeab875, 0xd56250][(x + z) % 3]
      this.pieces[cellAt(x, z)] = this.piece('wall', 0, tint)
    }
    this.pieces[cellAt(11, 19)] = this.piece('ramp', 1)
    this.pieces[cellAt(12, 19)] = this.piece('platform', 1)
    for (const [x, z, kind] of [[12.5, 16.5, 'crate'], [12.5, 15.5, 'crate'], [15.5, 16.5, 'barrel'], [17.5, 17.5, 'barrel']] as const) {
      this.props.push({ kind, x, z, vx: 0, vz: 0, spin: 0 })
    }
  }

  clearStarter() {
    this.pieces.fill(undefined)
    this.props.length = 0
  }

  get undoDepth() { return this.history.length }

  configure(options: SandboxOptions) {
    Object.assign(this.options, options, { gravity: Number.isFinite(options.gravity) ? Math.max(2, Math.min(24, options.gravity)) : 12 })
  }

  coursePiece(cell: number, kind: Build, turn = 0) {
    this.set(cell, this.piece(kind, turn, undefined, undefined, 0, cell))
  }

  private piece(kind: Build, turn: number, tint = colors[kind], assembly = ++this.assembly, base = 0, anchor = -1): Piece {
    return { kind, turn, tint, strength: kind === 'wall' ? 2 : 1, assembly, base, anchor }
  }

  surface(x: number, z: number): number {
    const cell = cellAt(x, z)
    if (this.blocked[cell] !== 0) return Infinity
    const piece = this.pieces[cell]
    if (piece && !ruin(piece)) {
      if (piece.kind === 'wall') return Infinity
      if (piece.kind === 'platform') return piece.base + RAMP_HEIGHT
      if (piece.kind === 'ramp') {
        const [dx, dz] = headings[piece.turn]
        return piece.base + RAMP_HEIGHT * (.5 + (x - cellX(cell)) * dx + (z - cellZ(cell)) * dz)
      }
      return 0
    }
    return drain.has(cell) ? Infinity : 0
  }

  walkable(x: number, z: number, y: number, radius: number) {
    return this.surface(x - radius, z - radius) <= y + .28 && this.surface(x + radius, z - radius) <= y + .28
      && this.surface(x - radius, z + radius) <= y + .28 && this.surface(x + radius, z + radius) <= y + .28
  }

  resolveTarget(actor: Worker, actors: Worker[], tool: SandboxTool, rotation: number, x?: number, z?: number): Target {
    const explicit = x !== undefined && z !== undefined
    const distance = explicit ? Math.hypot(x - actor.x, z - actor.z) : 2
    let cell = cellAt(x ?? actor.x + actor.aimX * 2, z ?? actor.z + actor.aimZ * 2)
    if (!explicit && (tool === 'grout' || tool === 'wreck' || tool === 'salvage')) {
      for (let d = .45; d <= RANGE; d += .25) {
        const hit = cellAt(actor.x + actor.aimX * d, actor.z + actor.aimZ * d)
        if (this.blocked[hit] !== 0) break
        if (!this.pieces[hit] && !this.propAt(hit)) continue
        cell = hit
        break
      }
    }
    const turn = ((Math.trunc(rotation) % 4) + 4) % 4
    if (distance > RANGE || this.blocked[cell] !== 0 || !this.clearTarget(actor, cell)) return { cells: [cell], turn, valid: false }
    const piece = this.pieces[cell]
    const prop = this.propAt(cell)
    if (tool === 'grout' || tool === 'wreck' || tool === 'salvage') {
      const cells = piece?.kind === 'bridge' ? this.bridgeCells(piece.anchor, piece.turn) : [cell]
      const valid = tool === 'grout' ? !!piece && piece.strength < (piece.kind === 'wall' ? 2 : 1)
        && (this.options.unlimited || actor.supply >= 3) && (piece.kind !== 'wall' || !this.occupied(cell, actors))
        : tool === 'wreck' ? !!prop || !!piece && !ruin(piece) : !!prop || !!piece
      return { cells, turn, valid: valid && (!!prop || tool === 'grout' || !cells.some(next => drain.has(next) && this.occupied(next, actors))) }
    }
    const cells = tool === 'bridge' ? this.bridgeCells(cell, turn) : [cell]
    const valid = cells.every(next => this.blocked[next] === 0
      && !this.pieces[next] && !this.propAt(next) && !this.occupied(next, actors))
      && (tool === 'bridge' ? drain.has(cell) && cells.filter(next => drain.has(next)).length === 1 : !drain.has(cell))
      && (this.options.unlimited || actor.supply >= costs[tool])
      && ((tool !== 'crate' && tool !== 'barrel') || this.props.length < MAX_PROPS)
      && cells.every(next => !reserved.has(next))
    return { cells, turn, valid }
  }

  private clearTarget(actor: Worker, target: number) {
    const dx = cellX(target) - actor.x
    const dz = cellZ(target) - actor.z
    const steps = Math.ceil(Math.hypot(dx, dz) * 4)
    for (let i = 1; i < steps; i++) {
      const cell = cellAt(actor.x + dx * i / steps, actor.z + dz * i / steps)
      if (cell === target) break
      const piece = this.pieces[cell]
      if (this.blocked[cell] || (piece?.kind === 'wall' && !ruin(piece) && actor.y < 1.8)) return false
    }
    return true
  }

  private bridgeCells(cell: number, turn: number) {
    const [dx, dz] = headings[turn]
    return [cell, cellAt(cellX(cell) + dx, cellZ(cell) + dz), cellAt(cellX(cell) - dx, cellZ(cell) - dz)]
  }

  private propAt(cell: number) { return this.props.find(prop => cellAt(prop.x, prop.z) === cell) }

  private occupied(cell: number, actors: Worker[]) {
    return actors.some(actor => Math.abs(actor.x - cellX(cell)) < .83 && Math.abs(actor.z - cellZ(cell)) < .83)
  }

  action(actor: Worker, actors: Worker[], tool: SandboxTool, target: Target, emit: Emit) {
    if (!target.valid) return
    const { cells, turn } = target
    const cell = cells[0]
    const piece = this.pieces[cell]
    const prop = this.propAt(cell)
    const x = cellX(cell), z = cellZ(cell)
    if (tool === 'wreck') {
      if (prop) {
        const dx = prop.x - actor.x, dz = prop.z - actor.z
        const distance = Math.hypot(dx, dz)
        this.kick(prop, distance > .01 ? dx / distance : actor.aimX, distance > .01 ? dz / distance : actor.aimZ, emit)
      } else this.hit(cell, actors, emit)
      return
    }
    if (tool === 'grout') {
      if (!piece || (!this.options.unlimited && actor.supply < 3) || (piece.kind === 'wall' && this.occupied(cell, actors))) return
      if (!this.options.unlimited) actor.supply -= 3
      cells.forEach(next => this.set(next, { ...piece, strength: piece.strength + 1 }))
      emit('restore', x, z)
      return
    }
    if (tool === 'salvage') {
      if (prop) {
        this.props.splice(this.props.indexOf(prop), 1)
        this.remember({ prop, added: false, spent: 0 })
      } else {
        this.remember({ cells, before: cells.map(next => this.pieces[next]), after: cells.map(() => undefined), spent: 0 })
        cells.forEach(next => this.set(next, undefined))
      }
      emit('salvage', x, z)
      return
    }
    if (cells.some(next => this.occupied(next, actors))) return
    const spent = this.options.unlimited ? 0 : costs[tool]
    if (tool === 'crate' || tool === 'barrel') {
      if (this.surface(x, z) !== 0) return
      const prop = { kind: tool, x, z, vx: 0, vz: 0, spin: 0 }
      this.props.push(prop)
      this.remember({ prop, added: true, spent })
    } else {
      const assembly = ++this.assembly
      const before = cells.map(next => this.pieces[next])
      const after = cells.map(() => this.piece(tool, turn, colors[tool], assembly, 0, cell))
      this.remember({ cells, before, after, spent })
      cells.forEach((next, i) => this.set(next, after[i]))
    }
    actor.supply -= spent
    this.built++
    emit('build', x, z)
  }

  undo(actor: Worker, actors: Worker[], emit: Emit) {
    const edit = this.history.at(-1)
    if (!edit) return
    if ('prop' in edit) {
      const { prop } = edit
      if (!edit.added) {
        const cell = cellAt(prop.x, prop.z)
        if (this.props.length >= MAX_PROPS || this.occupied(cell, actors) || this.propAt(cell) || this.surface(prop.x, prop.z) !== 0) return
        prop.vx = prop.vz = 0
        this.props.push(prop)
      } else {
        const index = this.props.indexOf(prop)
        if (index >= 0) this.props.splice(index, 1)
      }
      emit('salvage', prop.x, prop.z)
    } else {
      if (edit.cells.some((cell, i) => this.pieces[cell] !== edit.after[i]
        && this.pieces[cell]?.assembly !== edit.after[i]?.assembly)) {
        this.history.pop()
        return
      }
      if (edit.cells.some((cell, i) => edit.before[i] && (this.occupied(cell, actors) || this.propAt(cell)))) return
      if (edit.cells.some((cell, i) => drain.has(cell) && !edit.before[i] && this.occupied(cell, actors))) return
      edit.cells.forEach((cell, i) => this.set(cell, edit.before[i]))
      emit('salvage', cellX(edit.cells[0]), cellZ(edit.cells[0]))
    }
    this.history.pop()
    if (!this.options.unlimited) actor.supply = Math.min(100, actor.supply + edit.spent)
  }

  private remember(edit: Edit) {
    if (this.history.length === MAX_HISTORY) this.history.shift()
    this.history.push(edit)
  }

  private set(cell: number, piece: Piece | undefined) {
    this.pieces[cell] = piece
    this.dirty.add(cell)
  }

  hit(cell: number, actors: Worker[], emit: Emit) {
    const piece = this.pieces[cell]
    if (!piece || ruin(piece)) return
    // A bridge deck falls as one assembly, while each house column breaks independently.
    const affected = piece.kind === 'bridge' ? this.bridgeCells(piece.anchor, piece.turn) : [cell]
    const ids = affected.filter(next => this.pieces[next]?.assembly === piece.assembly)
    // Prevent a character being stranded on the drain after its deck disappears.
    if (piece.kind === 'bridge' && ids.some(next => drain.has(next) && this.occupied(next, actors))) return
    for (const next of ids) {
      const strength = piece.strength - 1
      this.set(next, { ...piece, strength })
      this.scatter(cellX(next), cellZ(next), piece, strength ? 4 : 9)
    }
    if (piece.strength === 1) {
      this.broken++
      if (piece.placed) this.ownBroken++
    }
    emit('smash', cellX(cell), cellZ(cell))
  }

  contact(x: number, z: number, dx: number, dz: number, dash: boolean, emit: Emit, radius = .31) {
    let clear = true
    for (const prop of this.props) {
      if (Math.hypot(x - prop.x, z - prop.z) >= radius + CRATE) continue
      if ((prop.x - x) * dx + (prop.z - z) * dz < 0) continue
      if (dash && prop.vx * dx + prop.vz * dz < 3) this.kick(prop, dx, dz, emit)
      clear = false
    }
    return clear
  }

  attract(x: number, z: number, radius: number) {
    const pull = (body: Prop | Debris) => {
      const dx = x - body.x
      const dz = z - body.z
      const distance = Math.hypot(dx, dz)
      if (distance > radius || distance < .28) return
      const force = Math.min(1.15, distance * .48) / distance
      body.vx = Math.max(-5, Math.min(5, body.vx + dx * force))
      body.vz = Math.max(-5, Math.min(5, body.vz + dz * force))
    }
    this.props.forEach(pull)
    this.debris.forEach(chunk => { if (chunk.life > 0) pull(chunk) })
  }

  private kick(prop: Prop, dx: number, dz: number, emit: Emit) {
    prop.vx = dx * 7
    prop.vz = dz * 7
    emit('shove', prop.x, prop.z)
  }

  private scatter(x: number, z: number, piece: Piece, count: number) {
    for (let i = 0; i < count; i++) {
      const chunk = this.debris[this.debrisIndex++ % MAX_DEBRIS]
      const angle = this.random() * Math.PI * 2
      const speed = 1.1 + this.random() * 3
      Object.assign(chunk, {
        x: x + Math.cos(angle) * .19, z: z + Math.sin(angle) * .19,
        y: piece.base + (piece.kind === 'wall' ? .38 + this.random() * 1.2 : .17), vy: 1.5 + this.random() * 3,
        vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed, tint: piece.tint,
        size: .12 + this.random() * .24, spin: angle, life: 1.2 + this.random() * .65,
      })
    }
  }

  step() {
    for (const prop of this.props) {
      if (!prop.vx && !prop.vz) continue
      const speed = Math.hypot(prop.vx, prop.vz)
      if (speed < .05) { prop.vx = prop.vz = 0; continue }
      this.moveProp(prop, 'x', 'vx')
      this.moveProp(prop, 'z', 'vz')
      const drag = prop.kind === 'crate' ? .93 : .977
      prop.vx *= drag
      prop.vz *= drag
      prop.spin += speed * STEP * (prop.kind === 'crate' ? .26 : 2)
    }
    for (const chunk of this.debris) {
      if (chunk.life <= 0) continue
      chunk.life -= STEP
      chunk.vy -= this.options.gravity * STEP
      chunk.y += chunk.vy * STEP
      chunk.x += chunk.vx * STEP
      chunk.z += chunk.vz * STEP
      if (chunk.y < chunk.size / 2) {
        chunk.y = chunk.size / 2
        chunk.vy = -chunk.vy * .31
        chunk.vx *= .78
        chunk.vz *= .78
      }
      chunk.spin += STEP * (Math.abs(chunk.vx) + Math.abs(chunk.vz))
    }
  }

  private moveProp(prop: Prop, axis: 'x' | 'z', velocity: 'vx' | 'vz') {
    const next = prop[axis] + prop[velocity] * STEP
    const x = axis === 'x' ? next : prop.x
    const z = axis === 'z' ? next : prop.z
    if (!this.walkable(x, z, 0, CRATE)) { prop[velocity] *= -.35; return }
    const other = this.props.find(candidate => candidate !== prop && Math.hypot(x - candidate.x, z - candidate.z) < CRATE * 2
      && (candidate[axis] - prop[axis]) * prop[velocity] > 0)
    if (other) {
      other[velocity] = prop[velocity] * .78
      prop[velocity] *= -.15
    } else prop[axis] = next
  }
}
