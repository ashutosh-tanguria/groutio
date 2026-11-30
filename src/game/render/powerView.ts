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

function loaderModel() {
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

export class PowerView {
  private readonly wave = new T.Group()
  private readonly warning = new T.Mesh(cube, new T.MeshBasicMaterial({ color: powers.wave.color, transparent: true, opacity: .22, depthWrite: false }))
  private readonly grout = new T.MeshStandardMaterial({ color: 0x43cabf, roughness: .58 })
  private readonly foam = new T.MeshStandardMaterial({ color: 0xd6fff2 })
  private readonly crest: T.Mesh[] = []
  private readonly radius = new T.Mesh(ringGeometry, new T.MeshBasicMaterial({ color: 0xffb648, side: T.DoubleSide }))
  private readonly vehicle = loaderModel()

  constructor(parent: T.Scene) {
    for (let i = -4; i <= 4; i++) {
      block(this.wave, this.grout, i * .46, .28, 0, .52, .56, .75)
      this.crest.push(block(this.wave, this.foam, i * .46, .56, .15, .47, .22, .35))
    }
    this.radius.rotation.x = -Math.PI / 2
    parent.add(this.wave, this.warning, this.radius, this.vehicle.model)
  }

  render(actor: Worker | undefined, time: number, preview: boolean, motion: boolean, aiming: boolean) {
    const power = actor?.chaos.active
    this.wave.visible = this.warning.visible = this.radius.visible = this.vehicle.model.visible = false
    if (!actor || actor.respawnAt || preview) return
    if (power?.id === 'loader') {
      this.vehicle.model.visible = true
      this.vehicle.model.position.set(actor.x, actor.y, actor.z)
      this.vehicle.model.rotation.y = Math.PI / 2 - power.angle
      this.vehicle.bucket.rotation.x = actor.spraying ? (motion ? -.52 : -.65 + Math.sin(time * 19) * .32) : .12
    }
    if (power?.id === 'giant' || power?.id === 'loader') {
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
