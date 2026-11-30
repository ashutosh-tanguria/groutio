import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { CELLS, cellAt, cellX, cellZ, potholes } from '../core/map'
import { RANGE, type GameEvent, type Simulation, type Worker } from '../core/simulation'
import { buildNeighborhood } from './neighborhood'

const teams = [0xffffff, 0x22b6a5, 0xee7659]
const neutral = new T.Color(0xd9c7a8)
const targetColor = new T.Color()
const color = new T.Color()
const paintSize = .96
const poolSize = 120

function label(text: string, tint: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#26373b'
  ctx.beginPath()
  ctx.roundRect(4, 5, 248, 48, 13)
  ctx.fill()
  ctx.fillStyle = tint
  ctx.font = '900 31px system-ui'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 128, 28, 230)
  ctx.beginPath()
  ctx.moveTo(116, 49)
  ctx.lineTo(140, 49)
  ctx.lineTo(128, 62)
  ctx.fillStyle = '#26373b'
  ctx.fill()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
  sprite.scale.set(1.63, .41, 1)
  return sprite
}

class Character {
  private readonly rig = new T.Group()
  private readonly head: T.Object3D
  private readonly arms: T.Object3D[]
  private readonly legs: T.Object3D[]
  private readonly upper: T.Object3D
  private readonly tag: T.Sprite
  private readonly ring: T.Mesh
  private gait = 0
  private stride = 0

  constructor(model: T.Group, scene: T.Scene, index: number) {
    const body = model.clone()
    body.traverse(object => {
      if (!(object instanceof T.Mesh)) return
      object.castShadow = true
      if (object.material.name === 'Team') {
        object.material = object.material.clone()
        object.material.color.set(teams[index + 1])
      }
    })
    const part = (name: string) => body.getObjectByName(name)!
    this.head = part('Head')
    this.arms = [part('LeftArm'), part('RightArm')]
    this.legs = [part('LeftLeg'), part('RightLeg')]
    this.upper = part('Upper')
    this.tag = label(index === 0 ? 'YOU' : 'BUNTY · BOT', index === 0 ? '#93f0d8' : '#ffc3aa')
    this.tag.position.y = 2.35
    this.rig.add(body, this.tag)
    this.ring = new T.Mesh(new T.RingGeometry(.6, .68, 36),
      new T.MeshBasicMaterial({ color: teams[index + 1], side: T.DoubleSide }))
    this.ring.rotation.x = -Math.PI / 2
    scene.add(this.rig, this.ring)
  }

  render(actor: Worker, alpha: number, delta: number, time: number, preview: boolean) {
    const x = T.MathUtils.lerp(actor.prevX, actor.x, alpha)
    const z = T.MathUtils.lerp(actor.prevZ, actor.z, alpha)
    const heading = preview && actor.id === 1 ? .54 : Math.atan2(actor.aimX, actor.aimZ)
    const difference = Math.atan2(Math.sin(heading - this.rig.rotation.y), Math.cos(heading - this.rig.rotation.y))
    this.rig.rotation.y += difference * (1 - Math.exp(-delta * 21))
    this.rig.position.set(x, .035, z)
    this.ring.position.set(x, .073, z)
    this.gait += delta * (actor.dashTime ? 21 : 13)
    this.stride = T.MathUtils.damp(this.stride, actor.moving ? 1 : 0, 17, delta)
    const swing = Math.sin(this.gait) * this.stride
    this.upper.position.y = .62 + Math.abs(swing) * .055 + Math.sin(time * 3) * .014
    this.upper.rotation.x = actor.dashTime ? .24 : this.stride * .085
    this.head.rotation.z = Math.sin(time * 2.5) * .036
    this.legs[0].rotation.x = swing * .64
    this.legs[1].rotation.x = -swing * .64
    this.arms[0].rotation.x = -swing * .6
    this.arms[1].rotation.x = actor.spraying ? -1.04 + Math.sin(time * 41) * .038 : -.19 + swing * .42
  }
}

interface Particle {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  age: number; life: number; scale: number; tint: number
}

export class GameScene {
  readonly canvas: HTMLCanvasElement
  private readonly renderer: T.WebGLRenderer
  private readonly scene = new T.Scene()
  private readonly camera = new T.OrthographicCamera()
  private readonly focus = new T.Vector3(13, 0, 12)
  private readonly cameraOffset = new T.Vector3(4.8, 18, 15.6)
  private readonly dummy = new T.Object3D()
  private readonly ray = new T.Raycaster()
  private readonly ground = new T.Plane(new T.Vector3(0, 1, 0), 0)
  private readonly pointer = new T.Vector2()
  private readonly tiles: T.InstancedMesh
  private readonly bubbles: T.InstancedMesh
  private readonly damaged = new Map<number, T.Group>()
  private readonly fading = new Set<number>()
  private readonly particles: Particle[] = Array.from({ length: poolSize }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 0, scale: 0, tint: 0,
  }))
  private readonly cursor = new T.Mesh(new T.RingGeometry(.22, .27, 28),
    new T.MeshBasicMaterial({ color: 0xfff5cb, side: T.DoubleSide, depthTest: false }))
  private readonly aimDots: T.InstancedMesh
  private readonly resize: ResizeObserver
  private readonly actors: Character[] = []
  private particleIndex = 0
  private initialized = false
  private disposed = false
  private aspect = 1
  private span = 19
  private previous: Simulation | null = null
  private motion = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(host: HTMLElement) {
    // Initialize WebGL before building scene resources so an unsupported device can recover cleanly.
    this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.canvas = this.renderer.domElement
    this.canvas.setAttribute('aria-label', 'Grout Nagar 3D arena')
    host.append(this.canvas)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.scene.background = new T.Color(0xa1b993)
    this.scene.fog = new T.Fog(0xa1b993, 33, 63)
    this.scene.add(new T.HemisphereLight(0xfff3db, 0xa5b9ac, 1.85))
    const sun = new T.DirectionalLight(0xffedce, 2.25)
    sun.position.set(2, 24, 10)
    sun.target.position.set(15, 0, 13)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 16, bottom: -16, near: .1, far: 50 })
    sun.shadow.normalBias = .032
    this.scene.add(sun, sun.target)
    buildNeighborhood(this.scene)

    this.tiles = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({ roughness: .88 }), CELLS)
    this.tiles.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.tiles.receiveShadow = true
    this.tiles.frustumCulled = false
    this.scene.add(this.tiles)

    for (const [x, z] of potholes) {
      const pit = this.pit(x, z)
      this.damaged.set(cellAt(x, z), pit)
      this.scene.add(pit)
    }
    this.bubbles = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial(), poolSize)
    this.bubbles.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.bubbles.frustumCulled = false
    this.bubbles.count = 0
    this.scene.add(this.bubbles)

    this.cursor.rotation.x = -Math.PI / 2
    this.cursor.renderOrder = 2
    this.scene.add(this.cursor)
    this.aimDots = new T.InstancedMesh(new T.SphereGeometry(.044, 6, 4),
      new T.MeshBasicMaterial({ color: 0xfff3c6 }), 12)
    this.aimDots.frustumCulled = false
    this.aimDots.count = 0
    this.scene.add(this.aimDots)

    this.resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host
      this.aspect = w / Math.max(h, 1)
      this.renderer.setSize(w, h)
      this.updateProjection()
    })
    this.resize.observe(host)
  }

  async load() {
    const loader = new GLTFLoader()
    const base = import.meta.env.BASE_URL + 'assets/'
    const results = await Promise.allSettled([loader.loadAsync(base + 'mistri.glb'), loader.loadAsync(base + 'auto.glb')])
    for (const result of results) {
      if (result.status === 'fulfilled') this.scene.add(result.value.scene)
    }
    if (this.disposed || results.some(result => result.status === 'rejected')) {
      this.release()
      if (this.disposed) return
      throw new Error('The neighborhood models could not load.')
    }
    const [mistri, auto] = results.map(result => (result as PromiseFulfilledResult<Awaited<ReturnType<typeof loader.loadAsync>>>).value.scene)
    mistri.visible = false
    const template = mistri.clone()
    template.visible = true
    this.actors.push(new Character(template, this.scene, 0), new Character(template, this.scene, 1))
    auto.position.set(12.57, .207, 22.28)
    auto.rotation.y = Math.PI / 2
    auto.traverse(object => { if (object instanceof T.Mesh) object.castShadow = true })
  }

  pointAt(clientX: number, clientY: number, target: T.Vector3) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2)
    this.ray.setFromCamera(this.pointer, this.camera)
    return this.ray.ray.intersectPlane(this.ground, target)
  }

  screenDirection(x: number, y: number, target: T.Vector2) {
    const yaw = Math.atan2(this.cameraOffset.x, this.cameraOffset.z)
    return target.set(x * Math.cos(yaw) + y * Math.sin(yaw), -x * Math.sin(yaw) + y * Math.cos(yaw))
  }

  render(game: Simulation, alpha: number, delta: number, visualTime: number, mode: 'menu' | 'game' | 'paused', zoom: number) {
    if (game !== this.previous) {
      for (let i = 0; i < CELLS; i++) this.updateTile(game, i)
      this.fading.clear()
      for (const particle of this.particles) particle.age = particle.life
      this.previous = game
    }
    const tilesChanged = game.dirty.size > 0 || this.fading.size > 0 || !this.initialized
    for (const cell of game.dirty) {
      this.updateTile(game, cell)
      if (!this.motion) this.fading.add(cell)
    }
    game.dirty.clear()
    for (const cell of this.fading) {
      this.updateTile(game, cell)
      if (game.time - game.changedAt[cell] >= .31) this.fading.delete(cell)
    }
    if (tilesChanged) {
      this.tiles.instanceMatrix.needsUpdate = true
      this.tiles.instanceColor!.needsUpdate = true
    }

    const preview = mode === 'menu'
    const actor = game.workers[0]
    const desiredSpan = preview ? (this.aspect < .85 ? 24 : 21) : zoom * (this.aspect < .85 ? 18 : 15.6)
    const dx = preview ? 12 + (this.aspect > 1.2 ? -4.8 : 0) : T.MathUtils.lerp(actor.prevX, actor.x, alpha)
    const dz = preview ? 11.9 + (this.aspect < .85 ? 5 : 0) : T.MathUtils.lerp(actor.prevZ, actor.z, alpha) - .9
    if (!this.initialized || this.motion) {
      this.focus.set(dx, 0, dz)
      this.span = desiredSpan
      this.initialized = true
    } else {
      this.focus.x = T.MathUtils.damp(this.focus.x, dx, 5.7, delta)
      this.focus.z = T.MathUtils.damp(this.focus.z, dz, 5.7, delta)
      this.span = T.MathUtils.damp(this.span, desiredSpan, 4.5, delta)
    }
    this.updateProjection()
    this.camera.position.copy(this.focus).add(this.cameraOffset)
    this.camera.lookAt(this.focus)
    this.camera.updateMatrixWorld()

    this.actors.forEach((rig, i) => rig.render(game.workers[i], alpha, mode === 'paused' ? 0 : delta, visualTime, preview))
    this.updateAim(game, mode === 'game')
    this.updateParticles(game, mode === 'game' ? delta : 0)
    this.renderer.render(this.scene, this.camera)
  }

  onEvent(event: GameEvent) {
    if (this.motion || event.kind === 'empty') return
    const count = event.kind === 'repair' ? 16 : event.kind === 'paint' ? 3 : 8
    for (let i = 0; i < count; i++) this.spawn(event.x, .13, event.z, event.kind === 'repair' ? 0xffd382 : teams[event.team])
  }

  resetCamera() {
    this.initialized = false
  }

  dispose() {
    this.disposed = true
    this.resize.disconnect()
    this.release()
    this.renderer.dispose()
    this.canvas.remove()
  }

  private release() {
    const resources = new Set<T.BufferGeometry | T.Material | T.Texture>()
    this.scene.traverse(object => {
      if (object instanceof T.Mesh || object instanceof T.Sprite) {
        resources.add(object.geometry)
        const materials: T.Material[] = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) {
          resources.add(material)
          if ('map' in material && material.map instanceof T.Texture) resources.add(material.map)
        }
      }
      if (object instanceof T.DirectionalLight) object.shadow.dispose()
    })
    resources.forEach(resource => resource.dispose())
    this.scene.clear()
  }

  private updateProjection() {
    const h = this.span / 2
    Object.assign(this.camera, { left: -h * this.aspect, right: h * this.aspect, top: h, bottom: -h, near: .1, far: 105 })
    this.camera.updateProjectionMatrix()
  }

  private pit(x: number, z: number) {
    const group = new T.Group()
    group.position.set(x + .5, .015, z + .5)
    const points = new T.Shape()
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5
      const r = i % 2 ? .31 : .47
      if (i === 0) points.moveTo(Math.cos(angle) * r, Math.sin(angle) * r)
      else points.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
    }
    const cut = new T.Mesh(new T.ShapeGeometry(points), new T.MeshBasicMaterial({ color: 0x514646 }))
    cut.rotation.x = -Math.PI / 2
    group.add(cut)
    const inner = cut.clone()
    inner.material = new T.MeshBasicMaterial({ color: 0x34363b })
    inner.scale.setScalar(.68)
    inner.position.set(-.045, .004, .033)
    group.add(inner)
    const rim = new T.Mesh(new T.RingGeometry(.47, .51, 16), new T.MeshBasicMaterial({ color: 0xd28c54 }))
    rim.rotation.x = -Math.PI / 2
    group.add(rim)
    return group
  }

  private updateTile(game: Simulation, cell: number) {
    const team = game.owner[cell]
    const pit = this.damaged.get(cell)
    if (pit) pit.visible = !!game.damage[cell]
    const elapsed = game.time - game.changedAt[cell]
    const age = this.motion || !team ? 1 : Math.min(elapsed / .31, 1)
    const pulse = Math.sin(age * Math.PI)
    const size = paintSize * (team && !this.motion && elapsed > 0 ? .9 + .1 * age : 1)
    this.dummy.position.set(cellX(cell), .015 + pulse * .035, cellZ(cell))
    this.dummy.scale.set(team ? size : 0, .029 + pulse * .034, team ? size : 0)
    this.dummy.updateMatrix()
    this.tiles.setMatrixAt(cell, this.dummy.matrix)
    const shade = ((cell * 31) % 7) / 145
    targetColor.setHex(teams[team]).multiplyScalar(.89 + shade)
    color.copy(neutral).lerp(targetColor, .62 + age * .38)
    this.tiles.setColorAt(cell, color)
  }

  private updateAim(game: Simulation, visible: boolean) {
    const actor = game.workers[0]
    this.cursor.visible = visible
    let count = 0
    if (visible) {
      let end = .65
      for (let i = 0; i < 12; i++) {
        const d = 1.05 + i * (RANGE - 1.05) / 11
        const x = actor.x + actor.aimX * d
        const z = actor.z + actor.aimZ * d
        if (game.blocked[cellAt(x, z)] !== 0) break
        end = d
        this.dummy.position.set(x, .086, z)
        this.dummy.scale.setScalar(1)
        this.dummy.updateMatrix()
        this.aimDots.setMatrixAt(count++, this.dummy.matrix)
      }
      this.cursor.position.set(actor.x + actor.aimX * end, .10, actor.z + actor.aimZ * end)
    }
    this.aimDots.count = count
    this.aimDots.instanceMatrix.needsUpdate = true
  }

  private spawn(x: number, y: number, z: number, tint: number, vx = 0, vz = 0) {
    const p = this.particles[this.particleIndex++ % poolSize]
    Object.assign(p, {
      x, y, z, tint, vx: vx + (Math.random() - .5) * 2, vy: 1.3 + Math.random() * 2.5,
      vz: vz + (Math.random() - .5) * 2, age: 0, life: .18 + Math.random() * .37, scale: .046 + Math.random() * .075,
    })
  }

  private updateParticles(game: Simulation, delta: number) {
    if (delta > 0 && !this.motion) {
      for (const actor of game.workers) {
        if (actor.spraying) {
          this.spawn(actor.x + actor.aimX * .55, .8, actor.z + actor.aimZ * .55, teams[actor.id],
            actor.aimX * 8, actor.aimZ * 8)
        }
      }
    }
    let count = 0
    for (const p of this.particles) {
      if (p.age >= p.life) continue
      p.age += delta
      p.vy -= delta * 15
      p.x += p.vx * delta
      p.y = Math.max(.055, p.y + p.vy * delta)
      p.z += p.vz * delta
      this.dummy.position.set(p.x, p.y, p.z)
      this.dummy.scale.setScalar(p.scale * Math.max(.01, 1 - p.age / p.life))
      this.dummy.updateMatrix()
      this.bubbles.setMatrixAt(count, this.dummy.matrix)
      this.bubbles.setColorAt(count++, color.setHex(p.tint))
    }
    this.bubbles.count = count
    this.bubbles.instanceMatrix.needsUpdate = true
    if (this.bubbles.instanceColor) this.bubbles.instanceColor.needsUpdate = true
  }
}
