import * as T from 'three'
import { worldEvents, type EventBody } from '../core/worldEvents'
import type { Simulation } from '../core/simulation'
import { TURF_COURSE } from '../core/challenges'
import { secrets } from '../core/secrets'
import { cellAt } from '../core/map'
import { block, buffaloModel, loaderModel, workerModel } from './powerView'

const ring = new T.RingGeometry(.91, 1, 48)
const paint = (color: number) => new T.MeshStandardMaterial({ color, roughness: .85 })
const green = paint(0x3e8d79)
const butter = paint(0xffca54)
const plum = paint(0x9d486d)
const black = paint(0x293238)
const metal = paint(0xb3dbd2)
const eventSizes = { worker: 6, auto: 3, buffalo: 4, dj: 1, boss: 1, loader: 1 } satisfies Record<EventBody['kind'], number>

function autoModel(festival: boolean) {
  const model = new T.Group()
  block(model, festival ? plum : green, 0, .42, 0, 1.02, .51, 1.3)
  block(model, butter, 0, .96, -.15, .91, .16, .96)
  block(model, metal, 0, .74, .34, .77, .38, .13)
  for (const x of [-.42, .42]) {
    block(model, black, x, .22, -.38, .22, .43, .43)
    block(model, butter, x, .72, -.41, .095, .46, .11)
  }
  block(model, black, 0, .22, .67, .27, .39, .4)
  if (festival) {
    for (const x of [-.32, .32]) {
      block(model, black, x, 1.18, -.24, .31, .43, .24)
      block(model, plum, x, 1.3, -.095, .22, .13, .08)
    }
    for (let i = 0; i < 6; i++) block(model, i % 2 ? butter : metal, -.4 + i * .16, 1.05, .36, .085, .12, .085)
  }
  return model
}

export class WorldView {
  private readonly marker = new T.Mesh(ring, new T.MeshBasicMaterial({ side: T.DoubleSide, color: 0xffaa61 }))
  private readonly strike = new T.Mesh(ring, new T.MeshBasicMaterial({ side: T.DoubleSide, color: 0xf64353 }))
  private readonly repair = new T.Group()
  private readonly drops = Array.from({ length: 5 }, () => {
    const group = new T.Group()
    block(group, butter, 0, .22, 0, .37, .42, .28)
    block(group, green, 0, .26, 0, .40, .11, .3)
    return group
  })
  private readonly bodies = Object.fromEntries(Object.entries(eventSizes).map(([kind, size]) => {
    const groups = Array.from({ length: size }, () => {
      if (kind === 'auto' || kind === 'dj') return autoModel(kind === 'dj')
      if (kind === 'buffalo') return buffaloModel().model
      if (kind === 'loader') return loaderModel().model
      return workerModel()
    })
    return [kind, groups] as const
  })) as Record<EventBody['kind'], T.Group[]>
  private readonly parkedLoader = loaderModel().model
  private readonly parkedBuffalo = buffaloModel().model
  private readonly gates = new T.Group()
  private readonly challenge = new T.Group()
  private readonly target = new T.Mesh(ring, new T.MeshBasicMaterial({ side: T.DoubleSide, color: 0xffd453 }))
  private readonly rising = new T.Mesh(new T.PlaneGeometry(26, 21), new T.MeshBasicMaterial({
    side: T.DoubleSide, color: 0x5ac3b8, transparent: true, opacity: .27, depthWrite: false,
  }))
  private readonly cart = autoModel(false)
  private readonly secretMarker = new T.Mesh(ring, new T.MeshBasicMaterial({ side: T.DoubleSide, color: 0xefb945 }))
  private readonly boundary = new T.Group()

  constructor(scene: T.Scene) {
    block(this.repair, butter, 0, .13, 0, .88, .14, .88)
    block(this.repair, black, 0, .22, 0, .52, .11, .52)
    block(this.repair, butter, 0, .32, 0, .28, .17, .24)
    for (const x of [3.5, 26.5]) {
      for (const z of [22.12, 22.88]) {
        block(this.gates, plum, x, .23, z, .84, .43, .22)
        block(this.gates, butter, x, .46, z, .91, .09, .23)
      }
    }
    this.target.rotation.x = this.rising.rotation.x = this.secretMarker.rotation.x = -Math.PI / 2
    this.rising.position.set(15, 0, 13.5)
    const { left, right, top, bottom } = TURF_COURSE
    for (const z of [top, bottom + 1]) block(this.boundary, butter, (left + right + 1) / 2, .09, z, right - left + 1, .18, .10)
    for (const x of [left, right + 1]) block(this.boundary, butter, x, .09, (top + bottom + 1) / 2, .10, .18, bottom - top + 1)
    this.challenge.add(this.target, this.rising, this.cart, this.boundary)
    this.marker.rotation.x = this.strike.rotation.x = -Math.PI / 2
    scene.add(this.marker, this.strike, this.repair, this.gates, this.parkedLoader, this.parkedBuffalo, this.challenge, this.secretMarker,
      ...this.drops, ...Object.values(this.bodies).flat())
  }

  render(game: Simulation, motion: boolean) {
    const run = game.challenge
    this.challenge.visible = !!run
    this.target.visible = !!run?.goal
    this.rising.visible = !!run?.floor
    if (run?.floor) this.rising.position.y = run.floor
    this.boundary.visible = run?.id === 'turf'
    this.cart.visible = run?.id === 'chai'
    if (run?.goal) {
      const { x, z } = run.goal
      this.target.position.set(x, run.id === 'parkour' ? .69 : .18, z)
      this.target.scale.setScalar(run.id === 'chai' ? 1 : .66)
      this.cart.position.set(x, 0, z)
    }
    const nearby = game.nearSecret
    this.secretMarker.visible = !!nearby
    if (nearby) {
      const secret = secrets[nearby]
      this.secretMarker.material.color.setHex(secret.color)
      this.secretMarker.position.set(secret.x, .17, secret.z)
      this.secretMarker.scale.setScalar(.62)
    }
    const e = game.world.encounter
    const parked = game.parkedRide
    this.gates.visible = game.isNarrow(cellAt(3.5, 22.5))
    this.parkedLoader.visible = parked?.id === 'loader'
    this.parkedBuffalo.visible = parked?.id === 'buffalo'
    if (parked) (parked.id === 'loader' ? this.parkedLoader : this.parkedBuffalo).position.set(parked.x, 0, parked.z)
    this.marker.visible = !!e && !e.initialized
    this.strike.visible = !!e?.strike
    this.repair.visible = !!e?.target
    for (const drop of this.drops) drop.visible = false
    for (const groups of Object.values(this.bodies)) for (const group of groups) group.visible = false
    if (!e) return
    const time = game.time
    this.marker.material.color.setHex(worldEvents[e.id].color)
    this.marker.position.set(e.x, .161, e.z)
    this.marker.scale.setScalar(e.id === 'stampede' || e.id === 'baraat' ? 4.5 : 2.7)
    if (e.strike) {
      this.strike.position.set(e.strike.x, .19, e.strike.z)
      this.strike.scale.setScalar(1.55)
    }
    if (e.target) this.repair.position.set(e.target.x, 0, e.target.z)
    e.drops.forEach((drop, i) => {
      const group = this.drops[i]
      group.visible = !drop.collected
      group.position.set(drop.x, motion ? .05 : .13 + Math.sin(time * 4 + i) * .11, drop.z)
      group.rotation.y = motion ? .5 : time * 1.2
    })
    const used: Partial<Record<EventBody['kind'], number>> = {}
    for (const body of e.bodies) {
      const i = used[body.kind] ?? 0
      used[body.kind] = i + 1
      const group = this.bodies[body.kind][i]
      const moving = body.kind === 'buffalo' || e.id === 'baraat'
      group.visible = true
      group.position.set(body.x, motion || !moving ? 0 : Math.abs(Math.sin(time * 10 + i)) * (body.kind === 'worker' ? .25 : .11), body.z)
      group.rotation.y = moving ? Math.PI / 2 + (motion ? 0 : Math.sin(time * 8 + i) * .22) : -.55
      group.rotation.z = !motion && body.downUntil > time ? .26 : 0
      group.scale.setScalar(body.kind === 'boss' ? 2.13 : 1)
    }
  }
}
