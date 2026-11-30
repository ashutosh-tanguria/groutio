import * as T from 'three'
import { CELLS, WIDTH, cellX, cellZ } from '../core/map'
import { MAX_DEBRIS, MAX_PROPS, RAMP_HEIGHT, drainCells, type Sandbox } from '../core/sandbox'

const CHUNK_SIZE = 5
const rampShape = new T.Shape().moveTo(-.5, 0).lineTo(.5, 0).lineTo(.5, RAMP_HEIGHT).closePath()
const wedge = new T.ExtrudeGeometry(rampShape, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5).rotateY(Math.PI / 2)
const chunkId = (cell: number) => Math.floor(cellX(cell) / CHUNK_SIZE) + Math.ceil(WIDTH / CHUNK_SIZE) * Math.floor(cellZ(cell) / CHUNK_SIZE)

export class WorkshopView {
  private readonly root = new T.Group()
  private readonly box = new T.BoxGeometry()
  private readonly cylinder = new T.CylinderGeometry(.5, .5, 1, 12)
  private readonly matte = new T.MeshStandardMaterial({ roughness: .82 })
  private readonly dummy = new T.Object3D()
  private readonly color = new T.Color()
  private readonly chunks = new Map<number, { cells: number[]; boxes?: T.InstancedMesh; ramps?: T.InstancedMesh }>()
  private readonly crates = this.instances(this.root, this.box, MAX_PROPS * 3)
  private readonly barrels = this.instances(this.root, this.cylinder, MAX_PROPS * 3)
  private readonly debris = this.instances(this.root, this.box, MAX_DEBRIS)
  private readonly markers = this.instances(this.root, new T.BoxGeometry(), 3, false,
    new T.MeshBasicMaterial({ transparent: true, opacity: .52, wireframe: true, depthWrite: false }))
  private previous?: Sandbox

  constructor(scene: T.Scene) {
    scene.add(this.root)
    for (let cell = 0; cell < CELLS; cell++) {
      const id = chunkId(cell)
      if (!this.chunks.has(id)) this.chunks.set(id, { cells: [] })
      this.chunks.get(id)!.cells.push(cell)
    }
    const water = new T.InstancedMesh(this.box, this.matte, drainCells.length * 3)
    let i = 0
    for (const cell of drainCells) {
      this.put(water, i++, cellX(cell), .055, cellZ(cell), .96, .045, 1, 0x397e89)
      for (const edge of [-.43, .43]) this.put(water, i++, cellX(cell) + edge, .085, cellZ(cell), .095, .14, 1, 0xae8961)
    }
    water.receiveShadow = true
    this.root.add(water)
  }

  render(world: Sandbox | undefined, active: boolean, motion: boolean) {
    this.root.visible = !!world
    if (!world) { this.previous = undefined; return false }
    const reset = this.previous !== world
    this.previous = world
    const dirty = reset ? this.chunks.keys() : new Set([...world.dirty].map(chunkId))
    let changed = false
    for (const index of dirty) {
      this.updateChunk(world, this.chunks.get(index)!)
      changed = true
    }
    world.dirty.clear()
    let crates = 0
    let barrels = 0
    for (const { kind, x, z, spin } of world.props) {
      if (kind === 'crate') {
        this.put(this.crates, crates++, x, .30, z, .62, .60, .62, 0xc6904f, spin)
        this.put(this.crates, crates++, x, .605, z, .55, .035, .14, 0x805939, spin + .73)
        this.put(this.crates, crates++, x, .64, z, .55, .035, .14, 0xf3bc65, spin - .73)
      } else {
        this.put(this.barrels, barrels++, x, .36, z, .59, .72, .59, 0x447d9b, spin)
        for (const y of [.19, .54]) this.put(this.barrels, barrels++, x, y, z, .63, .055, .63, 0xf6c970, spin)
      }
    }
    this.finish(this.crates, crates)
    this.finish(this.barrels, barrels)
    let count = 0
    if (!motion) for (const chunk of world.debris) {
      if (chunk.life <= 0) continue
      const size = chunk.size * Math.min(chunk.life * 4, 1)
      this.put(this.debris, count++, chunk.x, chunk.y, chunk.z, size, size, size, chunk.tint, chunk.spin, chunk.spin * .65)
    }
    this.finish(this.debris, count)
    count = 0
    if (active && world.target) for (const cell of world.target.cells) {
      if (cell < 0) continue
      const piece = world.pieces[cell]
      const height = piece?.kind === 'wall' && piece.strength ? piece.strength === 1 ? .63 : 1.82 : .67
      this.put(this.markers, count++, cellX(cell), height / 2 + .04, cellZ(cell), 1.03, height, 1.03,
        world.target.valid ? 0xfef2a2 : 0xf06049)
    }
    this.finish(this.markers, count)
    return changed
  }

  private instances(root: T.Group, geometry: T.BufferGeometry, max: number, shadow = false, material: T.Material = this.matte) {
    const mesh = new T.InstancedMesh(geometry, material, max)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.castShadow = shadow
    mesh.receiveShadow = shadow
    root.add(mesh)
    return mesh
  }

  private updateChunk(world: Sandbox, chunk: { cells: number[]; boxes?: T.InstancedMesh; ramps?: T.InstancedMesh }) {
    let boxes = 0
    let ramps = 0
    for (const cell of chunk.cells) {
      const piece = world.pieces[cell]
      if (!piece) continue
      const x = cellX(cell), z = cellZ(cell)
      const turn = -piece.turn * Math.PI / 2
      if (piece.kind === 'ramp' && piece.strength) {
        chunk.ramps ??= this.instances(this.root, wedge, CHUNK_SIZE ** 2, true)
        this.put(chunk.ramps, ramps++, x, piece.base + .01, z, .99, 1, .99, piece.tint, turn)
        continue
      }
      chunk.boxes ??= this.instances(this.root, this.box, CHUNK_SIZE ** 2 * 6, true)
      const mesh = chunk.boxes
      if (!piece.strength) {
        this.put(mesh, boxes++, x, .038, z, .69, .075, .64, 0x9c786d, .13)
      } else if (piece.kind === 'wall') {
        for (let row = 0; row < (piece.strength === 1 ? 1 : 3); row++) {
          this.put(mesh, boxes++, x, .32 + row * .6, z, .985, .59, .985, row === 2 ? 0xc77854 : piece.tint)
          if (row < 2) this.put(mesh, boxes++, x + (row ? .205 : -.205), .28 + row * .6, z,
            .045, .46, .992, 0xa66952)
        }
      } else if (piece.kind === 'platform') {
        this.put(mesh, boxes++, x, RAMP_HEIGHT / 2 + piece.base, z, .99, RAMP_HEIGHT, .99, piece.tint)
        this.put(mesh, boxes++, x, RAMP_HEIGHT + piece.base, z, .96, .04, .96, 0x91d0b7)
      } else {
        for (let plank = -2; plank <= 2; plank++) {
          const index = plank * .195
          this.put(mesh, boxes++, x + (piece.turn % 2 ? index : 0), .109,
            z + (piece.turn % 2 ? 0 : index), .96, .16, .183, plank % 2 ? 0xeabe77 : piece.tint, turn)
        }
      }
    }
    if (chunk.boxes) this.finish(chunk.boxes, boxes)
    if (chunk.ramps) this.finish(chunk.ramps, ramps)
  }

  private put(mesh: T.InstancedMesh, index: number, x: number, y: number, z: number,
    w: number, h: number, d: number, tint: number, yaw = 0, roll = 0) {
    this.dummy.position.set(x, y, z)
    this.dummy.rotation.set(roll, yaw, 0)
    this.dummy.scale.set(w, h, d)
    this.dummy.updateMatrix()
    mesh.setMatrixAt(index, this.dummy.matrix)
    mesh.setColorAt(index, this.color.setHex(tint))
  }

  private finish(mesh: T.InstancedMesh, count: number) {
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
}
