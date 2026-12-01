import { textFor, type Locale } from '../../i18n'
import { GraphicsError, type openWebGL } from './webgl'
import { groutColors } from '../core/restoration'
import { RestorationView } from './restorationView'
import { AdaptiveQuality, adaptiveProfiles, graphicsPresets, type GraphicsQuality } from './quality'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { CELLS, bags, barricades, cellAt, cellX, cellZ, potholes } from '../core/map'
import type { GameEvent, Simulation, Worker } from '../core/simulation'
import { crews, tools } from '../core/classic'
import type { CameraView } from '../core/sandbox'
import type { Mode } from '../session'
import { buildNeighborhood } from './neighborhood'
import { WorldView } from './worldView'
import { cosmetics, type CosmeticId } from '../profile'
import { block, PowerView } from './powerView'
import { WorkshopView } from './workshop'

const teams = [0xffffff, ...crews.map(crew => crew.color)]
const neutral = new T.Color(0xd9c7a8)
const targetColor = new T.Color()
const color = new T.Color()
const paintSize = .96
const poolSize = 180
const shadowShape = new T.CircleGeometry(.60, 18)
const shadowMaterial = new T.MeshBasicMaterial({ color: 0x45372d, transparent: true, opacity: .27, depthWrite: false })

function paintLabel(canvas: HTMLCanvasElement, text: string, tint: string) {
  canvas.width = 256
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#26373b'
  ctx.beginPath()
  ctx.roundRect(4, 5, 248, 48, 13)
  ctx.fill()
  ctx.fillStyle = tint
  ctx.font = '900 31px system-ui, GroutHindi'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 128, 28, 230)
  ctx.beginPath()
  ctx.moveTo(116, 49)
  ctx.lineTo(140, 49)
  ctx.lineTo(128, 62)
  ctx.fillStyle = '#26373b'
  ctx.fill()
}

function label() {
  const map = new T.CanvasTexture(document.createElement('canvas'))
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
  sprite.scale.set(1.63, .41, 1)
  return sprite
}

class Character {
  private cosmetic: CosmeticId = 'default'
  private readonly accent = new T.MeshStandardMaterial({ roughness: .77 })
  private readonly cloth = new T.MeshStandardMaterial({ roughness: .87 })
  private readonly accessories = new Map<string, T.Group>()
  private readonly rig = new T.Group()
  private readonly head: T.Object3D
  private readonly arms: T.Object3D[]
  private readonly legs: T.Object3D[]
  private readonly pupils: T.Object3D[]
  private readonly upper: T.Object3D
  private readonly tag: T.Sprite
  private readonly shadow = new T.Mesh(shadowShape, shadowMaterial)
  private readonly ring: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
  private scale = 1
  private gait = 0
  private stride = 0
  private sprayPose = 0
  private impactPose = 0
  private readonly tint: number

  constructor(model: T.Group, scene: T.Scene, private index: number, locale: Locale) {
    this.tint = teams[index + 1]
    const body = model.clone()
    body.traverse(object => {
      if (!(object instanceof T.Mesh)) return
      if (object.material.name === 'Team') {
        object.material = object.material.clone()
        object.material.color.set(teams[index + 1])
      }
    })
    const part = (name: string) => body.getObjectByName(name)!
    this.head = part('Head')
    this.pupils = [part('LeftPupil'), part('RightPupil')]
    this.arms = [part('LeftArm'), part('RightArm')]
    this.legs = [part('LeftLeg'), part('RightLeg')]
    this.upper = part('Upper')
    if (index === 0) {
      const hatGroup = (name: string) => {
        const group = new T.Group()
        group.visible = false
        this.accessories.set(name, group)
        this.head.add(group)
        return group
      }
      const crown = hatGroup('crown')
      block(crown, this.accent, 0, .65, -.005, .75, .13, .63)
      for (const x of [-.26, 0, .26]) block(crown, this.cloth, x, .76, .23, .14, .18, .17)
      const cap = hatGroup('cap')
      block(cap, this.cloth, 0, .57, .02, .76, .21, .65)
      block(cap, this.accent, 0, .44, .39, .73, .064, .29)
      const visor = hatGroup('visor')
      block(visor, this.accent, 0, .36, .28, .70, .25, .13)
      block(visor, this.cloth, 0, .35, .35, .58, .16, .045)
      const mask = hatGroup('mask')
      block(mask, this.cloth, 0, .105, .305, .60, .20, .087)
      block(mask, this.accent, 0, .154, .356, .55, .05, .026)
      const spikes = hatGroup('spikes')
      for (let i = 0; i < 3; i++) block(spikes, this.accent, 0, .65 - i * .1, -.15 - i * .1, .2, .3, .16).rotation.x = -.45
      const tie = hatGroup('tie')
      tie.position.set(0, -.75, .08)
      for (const [y, w] of [[.5, .14], [.28, .20]]) block(tie, this.cloth, 0, y, .22, w, .27, .06)
      const stripes = hatGroup('stripes')
      const stripeColors = [0xfa7584, 0xffdb62, 0x79d6b1, 0x9977e4]
      stripeColors.forEach((color, i) => block(stripes, new T.MeshStandardMaterial({ color }), 0, .44 + i * .059, .319, .66 - i * .044, .06, .039))
    }
    this.tag = label()
    this.setLanguage(locale)
    this.tag.position.y = 2.35
    this.rig.add(body, this.tag)
    this.ring = new T.Mesh(new T.RingGeometry(.6, .68, 36),
      new T.MeshBasicMaterial({ color: teams[index + 1], side: T.DoubleSide }))
    this.ring.rotation.x = -Math.PI / 2
    this.shadow.rotation.x = -Math.PI / 2
    this.shadow.scale.set(.89, .68, 1)
    scene.add(this.rig, this.ring, this.shadow)
  }

  setLanguage(locale: Locale) {
    const text = textFor(locale)
    const title = this.index === 0 ? text.t('You') : text.label(crews[this.index].name) + ' · ' + text.t('BOT')
    const map = this.tag.material.map!
    paintLabel(map.image as HTMLCanvasElement, title.toLocaleUpperCase(locale), '#' + new T.Color(this.tint).lerp(new T.Color(0xffffff), .52).getHexString())
    map.needsUpdate = true
  }

  dress(id: CosmeticId) {
    if (id === this.cosmetic) return
    this.cosmetic = id
    const variant = cosmetics[id]
    this.accent.color.setHex(variant.accent)
    this.cloth.color.setHex(variant.color)
    for (const [style, group] of this.accessories) group.visible = style === variant.style
  }

  render(actor: Worker | undefined, alpha: number, delta: number, time: number, preview: boolean, shield: boolean, role?: string, outcome?: 'win' | 'loss') {
    this.rig.visible = this.ring.visible = this.shadow.visible = !!actor && !actor.respawnAt
    if (!actor || actor.respawnAt) return
    const x = T.MathUtils.lerp(actor.prevX, actor.x, alpha)
    const z = T.MathUtils.lerp(actor.prevZ, actor.z, alpha)
    const heading = preview && actor.id === 1 ? .47 + Math.sin(time * 1.4) * .18 : Math.atan2(actor.aimX, actor.aimZ)
    const difference = Math.atan2(Math.sin(heading - this.rig.rotation.y), Math.cos(heading - this.rig.rotation.y))
    this.rig.rotation.y += difference * (1 - Math.exp(-delta * 21))
    const y = T.MathUtils.lerp(actor.prevY, actor.y, alpha)
    const scale = actor.chaos.active?.id === 'giant' ? 2.05 : 1
    this.scale = time ? T.MathUtils.damp(this.scale, scale, 12, delta) : scale
    this.rig.scale.setScalar(this.scale)
    this.rig.visible = actor.chaos.active?.id !== 'loader'
    const riding = actor.chaos.active?.id === 'buffalo'
    this.rig.position.set(x, y + (riding ? .75 : .035), z)
    this.ring.position.set(x, y + .12, z)
    this.shadow.position.set(x + .12, y + .103, z + .10)
    this.ring.scale.setScalar(shield ? 1.23 + Math.sin(time * 8) * .09 : 1)
    this.ring.material.color.setHex(shield ? 0xffe9a3 : this.tint)
    this.tag.position.y = 2.35 + Math.abs(Math.sin(this.gait)) * this.stride * .055
    this.gait += delta * (actor.dashTime ? 21 : 13)
    this.stride = T.MathUtils.damp(this.stride, actor.moving ? 1 : 0, 17, delta)
    const swing = Math.sin(this.gait) * this.stride
    this.upper.position.y = .62 + Math.abs(swing) * .055 + Math.sin(time * 3) * .014
    this.upper.rotation.x = actor.dashTime ? .24 : this.stride * .085
    const airborne = Math.min(1, y * 1.4)
    const reaction = actor.bumpedUntil > time && time > 0
    this.head.rotation.z = Math.sin(time * 2.5) * .036 + (outcome === 'loss' ? -.18 : 0)
    const blink = time > 0 && (time + actor.id * .71) % 4.7 < .14
    for (const [i, pupil] of this.pupils.entries()) {
      pupil.position.x = (i ? .159 : -.131) + Math.sin(difference) * .023
      pupil.scale.y = blink ? .12 : reaction ? 1.26 : 1
    }
    this.legs[0].rotation.x = swing * .64
    this.legs[1].rotation.x = -swing * .64
    this.arms[0].rotation.x = -swing * .6
    this.sprayPose = T.MathUtils.damp(this.sprayPose, actor.spraying ? 1 : 0, 21, delta)
    this.arms[1].rotation.x = T.MathUtils.lerp(-.19 + swing * .42, -1.04 + Math.sin(time * 41) * .038, this.sprayPose)
    if (riding || airborne > .1) {
      for (const leg of this.legs) leg.rotation.x = -.68
      this.arms[0].rotation.x = -.58
    }
    this.impactPose = T.MathUtils.damp(this.impactPose, reaction ? 1 : 0, 15, delta)
    this.upper.rotation.x = T.MathUtils.lerp(this.upper.rotation.x, -.24, this.impactPose)
    if (outcome === 'win') {
      this.arms[0].rotation.z = -.34
      this.arms[0].rotation.x = -2.4 + Math.sin(time * 8) * .36
    } else {
      this.arms[0].rotation.z = 0
      if (outcome === 'loss') this.head.rotation.x = .21
    }
    if (outcome !== 'loss') this.head.rotation.x = 0
    if (preview && time > 0) {
      this.arms[0].rotation.x = -.24 + Math.sin(time * 2.3) * .12
      this.upper.rotation.y = Math.sin(time * 2.3) * .06
    } else this.upper.rotation.y = 0
    if (actor.reaction && actor.reaction.until > time) {
      const remaining = actor.reaction.until - time
      const amount = T.MathUtils.smoothstep(Math.min(1.55 - remaining, remaining), 0, .22)
      this.arms[0].rotation.x = T.MathUtils.lerp(this.arms[0].rotation.x, actor.reaction.good ? -2.05 : -1.16, amount)
      this.arms[1].rotation.x = T.MathUtils.lerp(this.arms[1].rotation.x, actor.reaction.good ? -1.35 : -.82, amount)
      this.head.rotation.z = T.MathUtils.lerp(this.head.rotation.z, actor.reaction.good ? .15 : -.21, amount)
    }
    this.arms[1].scale.setScalar(1 + actor.tier * .035)
    this.tag.visible = role !== 'local' && role !== 'cosmetic'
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
  private readonly follow = new T.PerspectiveCamera(52, 1, .1, 105)
  private activeCamera: T.Camera = this.camera
  private readonly projected = new T.Vector3()
  screenPoint(actor: Worker) {
    const point = this.projected.set(actor.x, actor.y + .85, actor.z).project(this.activeCamera)
    return { x: (1 + point.x) / 2, y: (1 - point.y) / 2 }
  }
  private readonly focus = new T.Vector3(13, 0, 12)
  private readonly cameraOffset = new T.Vector3(4.8, 18, 15.6)
  private readonly portraitOffset = new T.Vector3(4.8, 7.2, 15.6)
  private readonly followOffset = new T.Vector3(0, 4.8, 7.5)
  private readonly freeFocus = new T.Vector3()
  private view: CameraView = 'isometric'
  private readonly powerViews: Array<PowerView | undefined> = []
  private readonly workers: Array<Worker | undefined> = new Array(crews.length)
  private readonly workshop: WorkshopView
  private readonly world: WorldView
  private readonly restoration: RestorationView
  private readonly dummy = new T.Object3D()
  private readonly ray = new T.Raycaster()
  private readonly ground = new T.Plane(new T.Vector3(0, 1, 0), 0)
  private readonly pointer = new T.Vector2()
  private readonly tiles: T.InstancedMesh
  private readonly overlay: T.InstancedMesh
  private readonly paintTeam = new Uint8Array(CELLS)
  private readonly barricades = new Map<number, T.Group>()
  private readonly bags = new Map<number, T.Group>()
  private readonly ripples: { mesh: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>; age: number; reach: number }[] = []
  private readonly bubbles: T.InstancedMesh
  private readonly ambiance: ReturnType<typeof buildNeighborhood>
  private readonly sun = new T.DirectionalLight(0xffedce, 2.25)
  private quality: GraphicsQuality = 'auto'
  private rippleIndex = 0
  private renderTime = 0
  private bump = 0
  private readonly coarse = matchMedia('(pointer: coarse)').matches
  private readonly adaptive = new AdaptiveQuality(this.coarse ? 2 : 3, 3, this.coarse ? .037 : .026)
  private readonly modelRequests = new AbortController()
  private readonly lifecycle = new AbortController()
  private resultWon = false
  private previousMode?: Mode
  private readonly diagnostics = new URLSearchParams(location.search).has('metrics')
  private nextDiagnostic = 0
  private qualityChanged = false
  private readonly cameraLead = new T.Vector2()
  private readonly patching = new Map<number, number>()
  private sprayClock = 0
  private sprayCursor = 0
  private readonly damaged = new Map<number, T.Group>()
  private readonly fading = new Set<number>()
  private readonly particles: Particle[] = Array.from({ length: poolSize }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 0, scale: 0, tint: 0,
  }))
  private readonly cursor = new T.Mesh(new T.RingGeometry(.22, .27, 28),
    new T.MeshBasicMaterial({ color: 0xfff5cb, side: T.DoubleSide, depthTest: false }))
  private readonly aimDots: T.InstancedMesh
  private readonly resize: ResizeObserver
  private language: Locale = 'en'
  private readonly actors: Character[] = []
  private template?: T.Group
  private particleIndex = 0
  private initialized = false
  private disposed = false
  private aspect = 1
  private width = 0
  private height = 0
  private resized = true
  private span = 19
  private previous: Simulation | null = null
  private shake = true
  private cosmetic: CosmeticId = 'default'
  private previewSkin?: CosmeticId
  private orbit = 0
  private readonly orbitOffset = new T.Vector3()
  private readonly vertical = new T.Vector3(0, 1, 0)
  private motion = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(host: HTMLElement, webgl: ReturnType<typeof openWebGL>, private readonly invalidate: () => void,
    graphicsHealth: (healthy: boolean) => void) {
    try { this.renderer = new T.WebGLRenderer(webgl) }
    catch {
      webgl.context.getExtension('WEBGL_lose_context')?.loseContext()
      throw new GraphicsError('The 3D renderer could not initialize.')
    }
    this.canvas = this.renderer.domElement
    const options = { signal: this.lifecycle.signal }
    this.canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      graphicsHealth(false)
    }, options)
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.renderer.shadowMap.needsUpdate = true
      this.resetCamera()
      graphicsHealth(true)
    }, options)
    this.canvas.dataset.quality = this.quality
    this.canvas.setAttribute('aria-label', 'Grout Nagar 3D arena')
    host.append(this.canvas)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.scene.background = new T.Color(0xa1b993)
    this.scene.fog = new T.Fog(0xa1b993, 33, 63)
    this.scene.add(new T.HemisphereLight(0xfff3db, 0xa5b9ac, 1.85))
    const sun = this.sun
    sun.position.set(2, 24, 10)
    sun.target.position.set(15, 0, 13)
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 16, bottom: -16, near: .1, far: 50 })
    sun.shadow.normalBias = .032
    this.scene.add(sun, sun.target)
    this.ambiance = buildNeighborhood(this.scene)
    this.workshop = new WorkshopView(this.scene)
    this.world = new WorldView(this.scene)
    this.restoration = new RestorationView(this.scene, label, (sprite, text) => {
      const map = sprite.material.map!
      paintLabel(map.image as HTMLCanvasElement, text, '#ffe9bc')
      map.needsUpdate = true
    })

    this.tiles = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({ roughness: .88 }), CELLS)
    this.tiles.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.tiles.receiveShadow = true
    this.tiles.frustumCulled = false
    this.scene.add(this.tiles)
    this.overlay = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({ roughness: .36 }), CELLS)
    this.overlay.frustumCulled = false
    this.overlay.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.scene.add(this.overlay)

    this.addStreetProps()
    const ring = new T.RingGeometry(.88, 1, 44)
    for (let i = 0; i < 8; i++) {
      const mesh = new T.Mesh(ring, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }))
      mesh.rotation.x = -Math.PI / 2
      mesh.visible = false
      this.ripples.push({ mesh, age: 1, reach: 1 })
      this.scene.add(mesh)
    }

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
      this.width = w
      this.height = h
      this.resized = true
      invalidate()
    })
    this.resize.observe(host)
    this.applyQuality()
  }

  async load(progress: (count: number) => void) {
    const loader = new GLTFLoader()
    const base = import.meta.env.BASE_URL + 'assets/'
    let completed = 0
    const load = async (name: string) => {
      const response = await fetch(base + name, { signal: this.modelRequests.signal })
      if (!response.ok) throw new Error(`Could not load ${name}`)
      const model = await loader.parseAsync(await response.arrayBuffer(), base)
      if (!this.disposed) progress(++completed)
      return model
    }
    const timeout = window.setTimeout(() => this.modelRequests.abort(), 25_000)
    let results
    try { results = await Promise.allSettled([load('mistri.glb'), load('auto.glb')]) }
    finally { window.clearTimeout(timeout) }
    for (const result of results) {
      if (result.status === 'fulfilled') this.scene.add(result.value.scene)
    }
    if (this.disposed || results.some(result => result.status === 'rejected')) {
      this.release()
      if (this.disposed) return
      throw new Error('The neighborhood models could not load.')
    }
    const [mistri, auto] = results.map(result => (result as PromiseFulfilledResult<Awaited<ReturnType<typeof load>>>).value.scene)
    mistri.visible = false
    const template = mistri.clone()
    template.visible = true
    this.template = template
    auto.position.set(12.57, .207, 22.28)
    auto.rotation.y = Math.PI / 2
    auto.traverse(object => { if (object instanceof T.Mesh) object.castShadow = true })
  }

  setLanguage(locale: Locale) {
    this.canvas.setAttribute('aria-label', textFor(locale).t('Grout Nagar 3D arena'))
    if (this.language === locale) return
    this.language = locale
    const repaint = () => {
      for (const actor of this.actors) actor?.setLanguage(locale)
      this.restoration.setLanguage(locale)
    }
    repaint()
    if (locale === 'hi') void document.fonts.load('31px GroutHindi', 'ग्राउट').then(() => {
      if (!this.disposed && this.language === locale) {
        repaint()
        this.invalidate()
      }
    }).catch(() => {})
  }

  configure(reduced: boolean, shake: boolean, cosmetic: CosmeticId, quality: GraphicsQuality) {
    this.motion = reduced
    this.shake = shake
    this.cosmetic = cosmetic
    if (!shake || reduced) this.bump = 0
    if (quality === this.quality) return
    this.quality = quality
    this.qualityChanged = true
    this.canvas.dataset.quality = quality
  }

  private get preset() {
    return this.quality === 'auto' ? adaptiveProfiles[this.adaptive.tier] : graphicsPresets[this.quality]
  }

  private applyQuality() {
    const preset = this.preset
    const nativeRatio = Math.min(window.devicePixelRatio || 1, this.coarse ? 1.25 : 1.5)
    this.renderer.setPixelRatio(nativeRatio * preset.ratio)
    this.resized = true
    this.renderer.shadowMap.enabled = preset.shadow > 0
    this.sun.castShadow = preset.shadow > 0
    if (this.sun.shadow.mapSize.x !== preset.shadow) {
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
      this.sun.shadow.mapSize.setScalar(preset.shadow)
    }
    ;(this.scene.fog as T.Fog).far = preset.distance
    this.renderer.shadowMap.needsUpdate = true
    this.canvas.dataset.quality = this.quality
    this.canvas.dataset.qualityTier = this.quality === 'auto' ? String(this.adaptive.tier) : this.quality
  }

  previewCosmetic(id?: CosmeticId, orbit = 0) {
    if (!!this.previewSkin !== !!id) this.resetCamera()
    this.previewSkin = id
    this.orbit = orbit
  }

  pointAt(clientX: number, clientY: number, target: T.Vector3) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2)
    this.ray.setFromCamera(this.pointer, this.activeCamera)
    return this.ray.ray.intersectPlane(this.ground, target)
  }

  screenDirection(x: number, y: number, target: T.Vector2) {
    const yaw = this.view === 'third-person' ? 0 : Math.atan2(this.cameraOffset.x, this.cameraOffset.z)
    return target.set(x * Math.cos(yaw) + y * Math.sin(yaw), -x * Math.sin(yaw) + y * Math.cos(yaw))
  }

  dragCamera(dx: number, dy: number) {
    const direction = this.screenDirection(dx, dy, this.cameraDrag)
    const units = this.span / Math.max(1, this.canvas.clientHeight)
    this.pan(direction.x * units / .17, direction.y * units / .17)
  }

  private readonly cameraDrag = new T.Vector2()

  pan(x: number, z: number) {
    this.freeFocus.x = T.MathUtils.clamp(this.freeFocus.x + x * .17, 1, 29)
    this.freeFocus.z = T.MathUtils.clamp(this.freeFocus.z + z * .17, 2, 24)
  }

  render(game: Simulation, alpha: number, delta: number, elapsed: number, visualTime: number, mode: Mode, zoom: number, view: CameraView) {
    if (this.qualityChanged) {
      this.qualityChanged = false
      this.applyQuality()
    }
    if (this.resized && this.width && this.height) {
      this.resized = false
      this.aspect = this.width / this.height
      this.renderer.setSize(this.width, this.height, false)
      this.follow.aspect = this.aspect
      this.follow.updateProjectionMatrix()
    }
    const reset = game !== this.previous
    if (mode === 'results' && this.previousMode !== mode) {
      this.resultWon = !!game.casual || (game.challenge ? game.challenge.result.status === 'cleared' : game.standings()[0]?.id === 1)
    }
    this.previousMode = mode
    this.renderTime = mode === 'results' ? this.renderTime + delta : game.time
    if (reset) {
      this.paintTeam.set(game.owner)
      for (let cell = 0; cell < CELLS; cell++) {
        this.updateTile(game, cell)
        this.updateOverlay(game, cell)
      }
      this.fading.clear()
      this.patching.clear()
      for (const pit of this.damaged.values()) pit.scale.setScalar(1)
      this.updateDamage(game)
      this.cameraLead.set(0, 0)
      this.sprayClock = this.sprayCursor = 0
      this.bump = 0
      for (const particle of this.particles) particle.age = particle.life
      for (const ripple of this.ripples) {
        ripple.age = 1
        ripple.mesh.visible = false
      }
      const calm = game.casual === 'asmr'
      ;(this.scene.background as T.Color).setHex(calm ? 0xa6beb1 : 0xa1b993)
      ;(this.scene.fog as T.Fog).color.setHex(calm ? 0xa6beb1 : 0xa1b993)
      this.sun.intensity = calm ? 1.72 : 2.25
      this.previous = game
    }
    const tilesChanged = reset || game.dirty.size > 0 || this.fading.size > 0
    for (const cell of game.dirty) {
      this.updateOverlay(game, cell)
      if (!this.motion && this.renderTime - game.changedAt[cell] < .34) this.fading.add(cell)
      else this.updateTile(game, cell)
    }
    if (reset || game.dirty.size) {
      this.overlay.instanceMatrix.needsUpdate = true
      this.overlay.instanceColor!.needsUpdate = true
    }
    game.dirty.clear()
    for (const cell of this.fading) {
      this.updateTile(game, cell)
      if (this.renderTime - game.changedAt[cell] >= .34) this.fading.delete(cell)
    }
    if (tilesChanged) {
      this.tiles.instanceMatrix.needsUpdate = true
      this.tiles.instanceColor!.needsUpdate = true
    }

    const preview = mode === 'menu'
    const actor = game.workers[0]
    const results = mode === 'results'
    const costume = preview && this.previewSkin !== undefined
    if (view !== this.view || reset && view === 'free') {
      this.view = view
      this.freeFocus.set(actor.x, 0, actor.z)
      this.initialized = false
    }
    const free = view === 'free'
    const desiredSpan = (costume ? (this.aspect < .85 ? 8.7 : 7.4) : preview ? (this.aspect < .85 ? 7.1 : 6.1) : results ? (this.aspect < .85 ? 27 : 23)
      : zoom * (free ? 22 : game.casual === 'asmr' ? (this.aspect < .85 ? 15 : 12.8) : this.aspect < .85 ? Math.min(21, Math.max(17.7, 8.4 / this.aspect)) : 15.6) * (actor.radius > .4 ? 1.19 : 1)) - this.bump
    this.bump = T.MathUtils.damp(this.bump, 0, 5, delta)
    const lead = mode === 'game' && !free && !this.motion && !actor.respawnAt ? .12 * 30 : 0
    const mounted = actor.chaos.active?.id === 'loader' || actor.chaos.active?.id === 'buffalo'
    this.cameraLead.x = T.MathUtils.damp(this.cameraLead.x, (actor.x - actor.prevX) * lead, 12, delta)
    this.cameraLead.y = T.MathUtils.damp(this.cameraLead.y, (actor.z - actor.prevZ) * lead, 12, delta)
    const dx = costume ? actor.x - (this.aspect > 1.1 ? 2.0 : 0) * Math.cos(this.orbit) : preview ? actor.x - (this.aspect > .85 ? this.aspect * 1.32 : 0) : results ? 15 : free ? this.freeFocus.x : T.MathUtils.lerp(actor.prevX, actor.x, alpha) + this.cameraLead.x
    const dz = costume ? actor.z + (this.aspect > 1.1 ? 2.0 * Math.sin(this.orbit) : 1.3) : preview ? actor.z + (this.aspect < .85 ? 1.95 : .28) : results ? 13 : free ? this.freeFocus.z : T.MathUtils.lerp(actor.prevZ, actor.z, alpha) - .9 + this.cameraLead.y
    const dy = costume ? (this.aspect < .85 ? -.32 : .88) : preview ? (this.aspect < .85 ? -.25 : .9) : view === 'third-person' ? actor.y + .55 : actor.chaos.active?.id === 'rocket' ? actor.y * .38 : 0
    if (!this.initialized || this.motion) {
      this.focus.set(dx, dy, dz)
      this.span = desiredSpan
      this.initialized = true
    } else {
      this.focus.x = T.MathUtils.damp(this.focus.x, dx, 5.7, delta)
      this.focus.z = T.MathUtils.damp(this.focus.z, dz, 5.7, delta)
      this.focus.y = T.MathUtils.damp(this.focus.y, dy, 5.7, delta)
      this.span = T.MathUtils.damp(this.span, desiredSpan + (mounted && !free ? .85 : 0), 4.5, delta)
    }
    this.updateProjection()
    const third = view === 'third-person'
    const camera = this.activeCamera = third ? this.follow : this.camera
    const offset = costume ? this.orbitOffset.copy(this.portraitOffset).applyAxisAngle(this.vertical, this.orbit)
      : preview ? this.portraitOffset : this.cameraOffset
    camera.position.copy(this.focus).addScaledVector(third ? this.followOffset : offset, third ? zoom - this.bump * .12 : 1)
    camera.lookAt(this.focus)
    camera.updateMatrixWorld()

    for (const [cell, age] of this.patching) {
      const pit = this.damaged.get(cell)!
      const remainder = Math.max(0, 1 - (age + (mode === 'paused' ? 0 : delta)) / .26)
      pit.scale.setScalar(Math.max(.001, remainder))
      if (!remainder || this.motion) {
        pit.visible = !!game.damage[cell]
        pit.scale.setScalar(1)
        this.patching.delete(cell)
      } else this.patching.set(cell, age + (mode === 'paused' ? 0 : delta))
    }
    const worldDelta = mode === 'paused' ? 0 : delta
    this.workers.fill(undefined)
    for (const worker of game.workers) if (!preview || worker.id === 1) this.workers[worker.id - 1] = worker
    for (let i = 0; i < this.workers.length; i++) {
      const worker = this.workers[i]
      const rig = this.actors[i] ?? (worker && this.template ? this.actors[i] = new Character(this.template, this.scene, i, this.language) : undefined)
      if (!rig) continue
      const role = preview ? 'cosmetic' : game.sandbox && i > 0 ? game.sandbox.options.rival && i === 1 ? 'rival' : 'local' : undefined
      const aiming = mode === 'game' && i === 0
      if (worker && !preview && (worker.chaos.active || aiming && worker.chaos.offer.includes('wave'))) {
        this.powerViews[i] ??= new PowerView(this.scene)
      }
      this.powerViews[i]?.render(worker, game.time, preview, this.motion, aiming)
      if (i === 0) rig.dress(costume ? this.previewSkin! : this.cosmetic)
      rig.render(worker, alpha, worldDelta, results && !this.motion ? this.renderTime : visualTime, preview,
        !!worker && worker.shieldUntil > game.time, role, results && i === 0 ? this.resultWon ? 'win' : 'loss' : undefined)
    }
    const active = mode === 'game' && game.phase !== 'countdown'
    this.updateAim(game, active && (!game.sandbox || !!game.casual) && !actor.respawnAt)
    const workshopChanged = this.workshop.render(game.sandbox, active, this.motion)
    this.world.render(game, this.motion)
    this.restoration.render(game.restoration, this.renderTime, this.motion, actor.x, actor.z)
    this.updateParticles(game, active || results ? worldDelta : 0)
    this.ambiance(visualTime, this.preset.atmosphere)
    for (const [cell, bag] of this.bags) {
      bag.visible = game.classic && game.bagReady[cell] <= game.time
      bag.position.y = .08 + Math.sin(visualTime * 2.8 + cell) * .055
      bag.rotation.y = visualTime * .72 + cell
    }
    for (const ripple of this.ripples) {
      if (ripple.age >= .65) continue
      ripple.age += worldDelta
      const progress = Math.min(1, ripple.age / .65)
      ripple.mesh.visible = progress < 1
      ripple.mesh.scale.setScalar(.45 + ripple.reach * (1 - (1 - progress) ** 2))
      ripple.mesh.material.opacity = .72 * (1 - progress)
    }
    if (reset || workshopChanged) this.renderer.shadowMap.needsUpdate = true
    this.renderer.render(this.scene, camera)
    if (this.diagnostics && performance.now() >= this.nextDiagnostic) {
      this.nextDiagnostic = performance.now() + 500
      const { render, memory } = this.renderer.info
      this.canvas.dataset.metrics = JSON.stringify({
        calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures,
        props: game.sandbox?.props.length ?? 0, workers: game.workers.length,
        debris: game.sandbox?.debris.filter(chunk => chunk.life > 0).length ?? 0, particles: this.bubbles.count,
      })
    }
    if (this.quality === 'auto' && (mode === 'game' || mode === 'menu') && this.adaptive.sample(elapsed)) this.qualityChanged = true
  }

  onEvent(event: GameEvent) {
    if (event.kind === 'break' || event.kind === 'rebuild' || event.world === 'quake') this.renderer.shadowMap.needsUpdate = true
    if (this.motion || ['empty', 'countdown', 'start', 'finish', 'reaction'].includes(event.kind)) return
    const capture = event.kind === 'capture'
    const repair = event.kind === 'repair' || event.kind === 'rebuild' || event.kind === 'restore' || event.kind === 'transform'
    if (event.kind === 'repair') {
      const cell = cellAt(event.x, event.z)
      if (this.damaged.has(cell)) this.patching.set(cell, 0)
    }
    const power = event.kind === 'power' || event.kind === 'power-step'
    if (this.shake && event.kind === 'world-impact' && event.world === 'quake') this.bump = .37
    if (this.shake && power && event.team === 1) this.bump = event.power === 'giant' ? .3 : .18
    const count = power ? 12 : capture ? Math.min(40, 13 + (event.value ?? 0)) : event.kind === 'repair' || event.kind === 'transform' ? 16
      : event.kind === 'paint' || event.kind === 'grout-stroke' ? 3 : event.kind === 'break' || event.kind === 'smash' ? 18 : 8
    const tint = event.color ? groutColors[event.color].tint : event.kind === 'repair' || event.kind === 'break' || event.kind === 'pickup' ? 0xffc46b : teams[event.team]
    for (let i = 0; i < Math.ceil(count * this.preset.particles); i++) this.spawn(event.x, .15, event.z, tint)
    if (this.shake && event.team === 1 && (event.kind === 'smash' || event.kind === 'shove')) this.bump = .37
    if (capture || repair || event.kind === 'cut' || event.kind === 'upgrade') {
      const ripple = this.ripples[this.rippleIndex++ % this.ripples.length]
      ripple.mesh.position.set(event.x, .14, event.z)
      ripple.mesh.material.color.setHex(tint)
      ripple.reach = capture ? 1.7 + Math.min(4.8, Math.sqrt(event.value ?? 0) * .55) : repair ? .67 : 1.8
      ripple.age = 0
      if (this.shake && capture && event.team === 1) this.bump = Math.min(.68, (event.value ?? 0) * .03)
    }
  }

  resetCamera() {
    this.initialized = false
  }

  dispose() {
    this.disposed = true
    this.modelRequests.abort()
    this.lifecycle.abort()
    this.resize.disconnect()
    this.release()
    this.renderer.forceContextLoss()
    this.renderer.dispose()
    this.canvas.remove()
  }

  private release() {
    const resources = new Set<T.BufferGeometry | T.Material | T.Texture>()
    this.scene.traverse(object => {
      if (object instanceof T.InstancedMesh) object.dispose()
      if (object instanceof T.Mesh || object instanceof T.Sprite || object instanceof T.Line) {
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

  private addStreetProps() {
    const box = new T.BoxGeometry()
    const wood = new T.MeshStandardMaterial({ color: 0xb15f39 })
    const warning = new T.MeshStandardMaterial({ color: 0xffc35f })
    const strap = new T.MeshStandardMaterial({ color: 0x6e4236 })
    const block = (group: T.Group, material: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const mesh = new T.Mesh(box, material)
      mesh.position.set(x, y, z)
      mesh.scale.set(w, h, d)
      mesh.castShadow = true
      group.add(mesh)
    }
    for (const [x, z] of barricades) {
      const group = new T.Group()
      group.position.set(x + .5, .02, z + .5)
      for (const dx of [-.29, .29]) block(group, strap, dx, .22, 0, .14, .44, .7)
      block(group, wood, 0, .38, 0, .88, .28, .22)
      for (const dx of [-.29, -.1, .1, .29]) {
        for (const dz of [-.117, .117]) block(group, warning, dx, .38, dz, .096, .195, .023)
      }
      this.barricades.set(cellAt(x, z), group)
      this.scene.add(group)
    }
    for (const [x, z] of bags) {
      const group = new T.Group()
      group.position.set(x + .5, 0, z + .5)
      block(group, warning, 0, .24, 0, .43, .45, .27)
      block(group, wood, 0, .43, 0, .30, .09, .23)
      for (const dz of [-.142, .142]) {
        block(group, strap, 0, .23, dz, .23, .062, .018)
        block(group, strap, 0, .23, dz, .062, .23, .018)
      }
      group.traverse(object => { object.castShadow = false })
      this.bags.set(cellAt(x, z), group)
      this.scene.add(group)
    }
  }

  private updateTile(game: Simulation, cell: number) {
    const elapsed = this.renderTime - game.changedAt[cell]
    if (this.motion || elapsed >= 0) this.paintTeam[cell] = game.owner[cell]
    const team = this.paintTeam[cell]
    const age = this.motion || elapsed < 0 ? 1 : Math.min(elapsed / .34, 1)
    const pulse = Math.sin(age * Math.PI)
    const size = paintSize * (.89 + .11 * age)
    this.dummy.position.set(cellX(cell), .014 + pulse * .036, cellZ(cell))
    this.dummy.scale.set(team ? size : 0, .030 + pulse * .05, team ? size : 0)
    this.dummy.updateMatrix()
    this.tiles.setMatrixAt(cell, this.dummy.matrix)
    const shade = ((cell * 31) % 7) / 100
    targetColor.setHex(teams[team]).multiplyScalar(.88 + shade)
    color.copy(neutral).lerp(targetColor, .70 + age * .30)
    this.tiles.setColorAt(cell, color)
  }

  private updateDamage(game: Simulation) {
    for (const [cell, pit] of this.damaged) pit.visible = !!game.damage[cell]
  }

  private updateOverlay(game: Simulation, cell: number) {
    const pit = this.damaged.get(cell)
    if (pit) pit.visible = !!game.damage[cell] || this.patching.has(cell)
    const barricade = this.barricades.get(cell)
    if (barricade) barricade.visible = game.props[cell] === 1
    const exposed = game.territory.trail[cell]
    const pressure = game.territory.pressure[cell]
    this.dummy.position.set(cellX(cell), .077, cellZ(cell))
    this.dummy.scale.set(exposed === 1 ? .44 : exposed ? .61 : pressure ? .83 : 0, .065, exposed === 1 ? .78 : exposed ? .61 : pressure ? .23 : 0)
    this.dummy.updateMatrix()
    this.overlay.setMatrixAt(cell, this.dummy.matrix)
    color.setHex(teams[exposed || pressure]).lerp(neutral, exposed ? .21 : .07)
    this.overlay.setColorAt(cell, color)
  }

  private updateAim(game: Simulation, visible: boolean) {
    const actor = game.workers[0]
    this.cursor.visible = visible
    let count = 0
    if (visible) {
      let end = .65
      const range = tools[actor.tier].range
      for (let i = 0; i < 12; i++) {
        const d = 1.05 + i * (range - 1.05) / 11
        const x = actor.x + actor.aimX * d
        const z = actor.z + actor.aimZ * d
        if (!game.passable(cellAt(x, z))) break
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
      this.sprayClock += delta
      const density = this.preset.particles
      if (this.sprayClock >= 1 / (40 * density)) {
        this.sprayClock = 0
        const player = game.workers[0]
        const others = game.workers.length - 1
        const spray = (actor: Worker) => {
          if (!actor.spraying) return
          this.spawn(actor.x + actor.aimX * .56, actor.y + .91, actor.z + actor.aimZ * .56,
            game.casual === 'asmr' ? groutColors[game.restoration!.color].tint : teams[actor.id], actor.aimX * 9, actor.aimZ * 9)
        }
        spray(player)
        for (let i = 0; i < Math.min(others, Math.ceil(3 * density)); i++) {
          spray(game.workers[1 + this.sprayCursor++ % others])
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
