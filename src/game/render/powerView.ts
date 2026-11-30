import * as T from 'three'
import { powers, WAVE_HALF_WIDTH, WAVE_WARNING, wavePosition } from '../core/powers'
import type { Worker } from '../core/simulation'

const cube = new T.BoxGeometry()
const ringGeometry = new T.RingGeometry(.91, 1, 48)
const loaderPaint = new T.MeshStandardMaterial({ color: 0xffbd29, roughness: .84 })
const rubber = new T.MeshStandardMaterial({ color: 0x293038 })
const glass = new T.MeshStandardMaterial({ color: 0x85c8cd })

export function block(parent: T.Group, material: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new T.Mesh(cube, material)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  parent.add(mesh)
  return mesh
}

export function loaderModel() {
  const model = new T.Group()
  block(model, loaderPaint, 0, .52, 0, .92, .37, 1.22)
  block(model, glass, 0, .88, -.14, .61, .45, .52)
  block(model, loaderPaint, 0, 1.13, -.14, .76, .12, .66)
  for (const x of [-.47, .47]) {
    for (const z of [-.42, .48]) block(model, rubber, x, .28, z, .24, .47, .44)
    block(model, loaderPaint, x * .72, .58, .62, .1, .17, .67)
  }
  const bucket = new T.Group()
  bucket.position.set(0, .38, .94)
  block(bucket, rubber, 0, -.07, .12, 1.04, .13, .45)
  block(bucket, loaderPaint, 0, .055, -.07, 1.04, .28, .14)
  for (const x of [-.43, -.22, 0, .22, .43]) block(bucket, loaderPaint, x, -.08, .39, .13, .12, .21)
  model.add(bucket)
  return { model, bucket }
}

const hide = new T.MeshStandardMaterial({ color: 0x544867 })
const horn = new T.MeshStandardMaterial({ color: 0xffefca })
const workerClothes = new T.MeshStandardMaterial({ color: 0x9464c9 })
const skin = new T.MeshStandardMaterial({ color: 0xc37e4f })

export function buffaloModel() {
  const model = new T.Group()
  block(model, hide, 0, .61, 0, .69, .63, 1.2)
  block(model, hide, 0, .72, .7, .52, .43, .49)
  block(model, glass, 0, .62, .95, .47, .22, .18)
  const feet = []
  for (const x of [-.32, .32]) {
    block(model, horn, x, .98, .69, .17, .23, .13).rotation.z = x < 0 ? -.65 : .65
    block(model, rubber, x * .65, .79, .96, .084, .08, .026)
    for (const z of [-.43, .37]) feet.push(block(model, hide, x * .78, .22, z, .16, .42, .17))
  }
  return { model, feet }
}

export function workerModel() {
  const model = new T.Group()
  block(model, rubber, -.16, .2, 0, .22, .4, .23)
  block(model, rubber, .16, .2, 0, .22, .4, .23)
  block(model, workerClothes, 0, .62, 0, .58, .54, .37)
  block(model, skin, 0, 1.05, 0, .43, .39, .37)
  block(model, loaderPaint, 0, 1.31, .04, .53, .16, .48)
  block(model, rubber, 0, 1.07, .192, .28, .062, .04)
  for (const x of [-.39, .39]) block(model, skin, x, .63, .04, .16, .43, .17)
  return model
}

export class PowerView {
  private readonly wave = new T.Group()
  private readonly warning = new T.Mesh(cube, new T.MeshBasicMaterial({ color: powers.wave.color, transparent: true, opacity: .22, depthWrite: false }))
  private readonly grout = new T.MeshStandardMaterial({ color: 0x43cabf, roughness: .58 })
  private readonly foam = new T.MeshStandardMaterial({ color: 0xd6fff2 })
  private readonly crest: T.Mesh[] = []
  private readonly radius = new T.Mesh(ringGeometry, new T.MeshBasicMaterial({ color: 0xffb648, side: T.DoubleSide }))
  private readonly vehicle = loaderModel()
  private readonly buffalo = buffaloModel()
  private readonly clone = workerModel()
  private readonly field = new T.Mesh(ringGeometry, new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, opacity: .75 }))
  private readonly fieldMarker = new T.Group()
  private readonly fieldMaterial = new T.MeshBasicMaterial({ color: 0xffffff })

  constructor(parent: T.Scene) {
    for (let i = -4; i <= 4; i++) {
      block(this.wave, this.grout, i * .46, .28, 0, .52, .56, .75)
      this.crest.push(block(this.wave, this.foam, i * .46, .56, .15, .47, .22, .35))
    }
    this.radius.rotation.x = -Math.PI / 2
    this.field.rotation.x = -Math.PI / 2
    for (let i = 0; i < 5; i++) block(this.fieldMarker, this.fieldMaterial, 0, 0, 0, .13, .48, .13)
    parent.add(this.wave, this.warning, this.radius, this.vehicle.model, this.buffalo.model, this.clone, this.field, this.fieldMarker)
  }

  render(actor: Worker | undefined, time: number, preview: boolean, motion: boolean, aiming: boolean) {
    const power = actor?.chaos.active
    this.wave.visible = this.warning.visible = this.radius.visible = this.vehicle.model.visible = false
    this.buffalo.model.visible = this.clone.visible = this.field.visible = this.fieldMarker.visible = false
    if (!actor || actor.respawnAt || preview) return
    if (power?.id === 'loader') {
      this.vehicle.model.visible = true
      this.vehicle.model.position.set(actor.x, actor.y, actor.z)
      this.vehicle.model.rotation.y = Math.PI / 2 - power.angle
      this.vehicle.bucket.rotation.x = actor.spraying ? (motion ? -.52 : -.65 + Math.sin(time * 19) * .32) : .12
    }
    if (power?.id === 'buffalo') {
      this.buffalo.model.visible = true
      this.buffalo.model.position.set(actor.x, actor.y, actor.z)
      this.buffalo.model.rotation.y = Math.PI / 2 - power.angle
      this.buffalo.feet.forEach((foot, i) => { foot.rotation.x = motion ? 0 : Math.sin(time * 20 + i * Math.PI * .5) * Math.min(.65, power.speed * .13) })
    }
    if (power && power.id !== 'wave' && powers[power.id].radius) {
      const config = powers[power.id]
      const anchored = power.id === 'reverse' || power.id === 'rain' || power.id === 'void'
      const x = anchored ? power.x : actor.x
      const z = anchored ? power.z : actor.z
      this.field.visible = this.fieldMarker.visible = true
      this.field.position.set(x, .152, z)
      this.field.scale.setScalar(config.radius)
      this.field.material.color.setHex(config.color)
      this.field.material.opacity = power.id === 'reverse' || power.id === 'rain' ? Math.min(.84, .22 + (time - power.started) * .8) : .76
      this.fieldMaterial.color.setHex(config.color)
      this.fieldMarker.position.set(x, 0, z)
      this.fieldMarker.children.forEach((marker, i) => {
        const angle = (motion ? 0 : time * (power.id === 'void' ? 3 : 1.3)) + i * Math.PI * .4
        const radius = config.radius * (power.id === 'void' ? .3 + i * .12 : power.id === 'rocket' ? .31 : .82)
        const y = power.id === 'rain' ? 2.25 - (motion ? i / 3 : (time * 5 + i * .37) % 2.1) : .26 + (power.id === 'rocket' ? actor.y * .7 : i * .07)
        marker.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      })
      if (power.id === 'clone') {
        this.clone.visible = true
        this.clone.position.set(power.helperX, motion ? 0 : Math.abs(Math.sin(time * 13)) * .065, power.helperZ)
      }
    }
    if (power?.id === 'giant' || power?.id === 'loader' || power?.id === 'buffalo') {
      this.radius.visible = true
      this.radius.position.set(actor.x, actor.y + .13, actor.z)
      this.radius.scale.setScalar(actor.radius + .12)
    }
    const targeting = aiming && actor.chaos.offer.includes('wave')
    if (power?.id !== 'wave' && !targeting) return
    const x = power?.id === 'wave' ? power.x : actor.x
    const z = power?.id === 'wave' ? power.z : actor.z
    const dx = power?.id === 'wave' ? power.dx : actor.aimX
    const dz = power?.id === 'wave' ? power.dz : actor.aimZ
    const angle = Math.atan2(dx, dz)
    const length = powers.wave.radius
    this.warning.visible = true
    this.warning.material.opacity = power?.id === 'wave' ? .38 : .13
    this.warning.scale.set(WAVE_HALF_WIDTH * 2, .03, length)
    this.warning.rotation.y = angle
    this.warning.position.set(x + dx * length / 2, .13, z + dz * length / 2)
    if (power?.id !== 'wave' || time < power.started + WAVE_WARNING) return
    const { front } = wavePosition(power, time, x, z)
    this.wave.visible = front <= length
    this.wave.position.set(x + dx * front, .15, z + dz * front)
    this.wave.rotation.y = angle
    for (let i = 0; i < this.crest.length; i++) this.crest[i].position.y = .7 + (motion ? 0 : Math.sin(i * 1.25 + time * 15) * .16)
  }
}
