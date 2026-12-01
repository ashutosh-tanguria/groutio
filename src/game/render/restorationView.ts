import { textFor, type Locale } from '../../i18n'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { groutColors, restorationTypes, type Restoration, type RestorationId } from '../core/restoration'

const cube = new RoundedBoxGeometry(1, 1, 1, 1, .10)
const ball = new T.IcosahedronGeometry(.5, 1)
const tube = new T.CylinderGeometry(.5, .5, 1, 18)
const loop = new T.TorusGeometry(.38, .075, 6, 18)
const ink = 0x3b4141
const gold = 0xf8c15f
const cream = 0xffedc6
const fill = 0x7bc8af

function heartShape(side: number) {
  const s = new T.Shape()
  s.moveTo(0, -.5)
  s.bezierCurveTo(side * .27, -.26, side * .82, .20, side * .56, .46)
  s.bezierCurveTo(side * .37, .66, side * .12, .55, 0, .33)
  s.lineTo(0, -.5)
  return new T.ExtrudeGeometry(s, { depth: .18, curveSegments: 8, bevelThickness: .055, bevelSize: .04, bevelSegments: 1 })
}

const heart = [-1, 1].map(heartShape)

interface Exhibit {
  group: T.Group
  damaged: T.Group
  restored: T.Group
  strokes: T.InstancedMesh
  signs: T.Sprite
  count: number
}

export class RestorationView {
  private readonly root = new T.Group()
  private readonly exhibits = new Map<RestorationId, Exhibit>()
  private readonly materials = new Map<number, T.MeshStandardMaterial>()
  private readonly dummy = new T.Object3D()
  private restoration?: Restoration
  private language: Locale = 'en'

  constructor(scene: T.Scene, private readonly label: () => T.Sprite,
    private readonly paintSign: (sprite: T.Sprite, title: string) => void) {
    scene.add(this.root)
  }

  setLanguage(locale: Locale) {
    this.language = locale
    for (const [id, exhibit] of this.exhibits) this.paintSign(exhibit.signs, this.title(id))
  }

  private title(id: RestorationId) {
    return textFor(this.language).label(restorationTypes[id].name).toLocaleUpperCase(this.language)
  }

  render(restoration: Restoration | undefined, time: number, motion: boolean, playerX: number, playerZ: number) {
    this.root.visible = !!restoration
    if (!restoration) return
    if (restoration !== this.restoration) {
      for (const exhibit of this.exhibits.values()) exhibit.group.visible = false
      this.restoration = restoration
      for (const site of restoration.sites) {
        const exhibit = this.exhibits.get(site.id) ?? this.make(site.id)
        exhibit.group.position.set(site.x, .036, site.z)
        exhibit.group.visible = true
        exhibit.count = -1
      }
    }
    for (const site of restoration.sites) {
      const exhibit = this.exhibits.get(site.id)!
      const done = site.finishedAt !== undefined
      const nearby = Math.hypot(site.x - playerX, site.z - playerZ) < 6.8
      exhibit.signs.visible = nearby && (!done || site === restoration.featured)
      exhibit.damaged.visible = !done
      exhibit.restored.visible = done
      if (done) {
        const t = Math.min(1, (time - site.finishedAt!) * 2.8)
        exhibit.restored.scale.setScalar(motion ? 1 : 1 + Math.sin(t * Math.PI) * .21)
      }
      if (site.strokes.length === exhibit.count) continue
      exhibit.count = site.strokes.length
      exhibit.strokes.count = exhibit.count
      for (let i = 0; i < exhibit.count; i++) {
        const tile = site.id === 'mosaic' || site.id === 'pothole'
        const wall = site.id === 'wall'
        this.dummy.position.set(tile || wall ? (i % 3 - 1) * .38 : (i - (restorationTypes[site.id].hits - 1) / 2) * .106,
          tile ? .125 : wall ? .13 + Math.floor(i / 3) * .31 : .10,
          tile ? (Math.floor(i / 3) - 1) * .38 : wall ? .176 : .48)
        this.dummy.scale.set(tile ? .33 : wall ? .33 : .076, tile ? .035 : wall ? .16 : .035, tile ? .33 : .09)
        this.dummy.updateMatrix()
        exhibit.strokes.setMatrixAt(i, this.dummy.matrix)
        exhibit.strokes.setColorAt(i, new T.Color(groutColors[site.strokes[i]].tint))
      }
      exhibit.strokes.instanceMatrix.needsUpdate = true
      if (exhibit.strokes.instanceColor) exhibit.strokes.instanceColor.needsUpdate = true
    }
  }

  private mesh(group: T.Group, shape: T.BufferGeometry, color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    let material = this.materials.get(color)
    if (!material) {
      material = new T.MeshStandardMaterial({ color, roughness: .85 })
      this.materials.set(color, material)
    }
    const mesh = new T.Mesh(shape, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    group.add(mesh)
    return mesh
  }

  private make(id: RestorationId) {
    const spec = restorationTypes[id]
    const group = new T.Group()
    const damaged = new T.Group()
    const restored = new T.Group()
    const sign = this.label()
    this.paintSign(sign, this.title(id))
    sign.position.y = ['mosaic', 'pothole'].includes(id) ? .65 : 1.46
    const strokes = new T.InstancedMesh(cube, new T.MeshStandardMaterial({ roughness: .86 }), spec.hits)
    strokes.frustumCulled = false
    const marker = this.mesh(group, cube, 0x465653, 0, .045, 0, 1.25, .075, 1.16)
    marker.receiveShadow = true
    group.add(damaged, restored, strokes, sign)
    this.root.add(group)
    this.model(damaged, id, spec.color, false)
    this.model(restored, id, spec.color, true)
    const exhibit = { group, damaged, restored, strokes, signs: sign, count: -1 }
    this.exhibits.set(id, exhibit)
    return exhibit
  }

  private model(group: T.Group, id: RestorationId, tint: number, done: boolean) {
    const box = (c: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
      this.mesh(group, cube, c, x, y, z, w, h, d)
    const shape = (geometry: T.BufferGeometry, c: number, x: number, y: number, z: number, w: number, h = w, d = w) =>
      this.mesh(group, geometry, c, x, y, z, w, h, d)
    const crack = () => {
      for (const [x, y, angle] of [[-.05, .58, -.48], [.04, .45, .79], [.01, .31, -.3]]) {
        box(ink, x, y, .282, .044, .19, .045).rotation.z = angle
      }
    }
    switch (id) {
      case 'heart':
        heart.forEach((geometry, i) =>
          shape(geometry, done ? tint : 0x9f585a, done ? 0 : (i ? .11 : -.11), .67, -.09, .83).rotation.z = done ? 0 : i ? -.19 : .19)
        if (done) shape(ball, gold, .48, 1.07, .08, .18)
        break
      case 'computer':
        box(ink, 0, .49, -.08, .94, .59, .42)
        box(done ? fill : 0x626771, 0, .51, .153, .77, .43, .045)
        box(done ? tint : 0x9c8777, -.03, .151, .22, .82, .095, .34)
        if (done) for (let i = 0; i < 4; i++) box(i % 2 ? gold : cream, -.25 + i * .16, .44 + i * .043, .184, .095, .12 + i * .045, .02)
        else box(ink, .09, .55, .187, .035, .36, .012).rotation.z = .47
        if (done) shape(loop, tint, 0, .99, -.04, 1.12, .46, 1).rotation.x = Math.PI / 2
        break
      case 'wallet':
        box(0x8b5241, 0, .28, .03, .89, .35, .29)
        box(0xb16b4a, 0, .48, -.07, .86, .18, .24).rotation.x = -.48
        if (done) for (let i = 0; i < 4; i++) {
          box(i % 2 ? tint : fill, -.28 + i * .185, .61 + i * .07, -.05, .21, .4, .035).rotation.z = .4 - i * .22
        }
        break
      case 'marksheet':
        box(done ? tint : cream, 0, .63, .01, .69, .86, .11).rotation.z = done ? 0 : -.15
        if (done) {
          shape(ball, gold, 0, .72, .11, .29, .29, .1)
          box(fill, 0, .42, .083, .45, .055, .035)
        } else for (const angle of [-.72, .72]) box(0xc35b52, .07, .57, .11, .053, .31, .036).rotation.z = angle
        break
      case 'auto':
        box(done ? tint : 0x7c8272, 0, .31, -.04, .81, .38, .98)
        box(done ? gold : 0x9e8c6b, 0, .88, -.11, .84, .14, .82).rotation.z = done ? 0 : .23
        box(done ? 0xa5dadd : ink, 0, .64, .18, .69, .35, .08)
        for (const x of [-.39, .39]) {
          shape(tube, ink, x, .22, -.36, .27, .16, .27).rotation.z = Math.PI / 2
          if (done) box(cream, x * .57, .38, .47, .12, .1, .06)
        }
        shape(tube, ink, 0, .19, .37, .24, .13, .24).rotation.z = Math.PI / 2
        break
      case 'chai':
        shape(tube, tint, 0, done ? .48 : .31, 0, done ? .86 : .56, done ? .74 : .45, done ? .86 : .56)
        shape(tube, 0x80503a, 0, done ? .855 : .541, 0, done ? .76 : .48, .034, done ? .76 : .48)
        shape(loop, tint, done ? .42 : .31, done ? .47 : .32, 0, done ? .64 : .46)
        if (done) for (const offset of [-.13, .14]) shape(ball, cream, offset, 1.08 + offset, 0, .18, .27, .17)
        else crack()
        break
      case 'router':
        box(ink, 0, .29, 0, .99, .23, .52)
        for (const x of [-.33, .33]) box(ink, x, .56, -.14, .068, .54, .068).rotation.z = done ? x * -.7 : x * 2
        for (const x of [-.26, 0, .26]) box(done ? fill : 0x99595e, x, .324, .27, .088, .052, .025)
        if (done) for (let i = 0; i < 3; i++) shape(loop, tint, 0, .56 + i * .21, -.19, .48 + i * .28, .48 + i * .28, 1).rotation.x = Math.PI / 2
        break
      case 'ego':
        shape(ball, tint, 0, .63, 0, done ? .93 : .7)
        for (const x of [-.15, .15]) box(ink, x, .72, done ? .42 : .31, .21, .115, .065)
        box(ink, 0, .54, done ? .42 : .31, .28, .045, .045).rotation.z = done ? .14 : -.22
        if (done) for (const x of [-.52, .52]) shape(ball, gold, x, 1.05, .08, .18)
        break
      case 'moon':
        shape(ball, done ? tint : 0x76758d, 0, .60, 0, 1.02)
        for (const [x, y, w] of [[-.22, .76, .22], [.22, .55, .16], [-.03, .43, .13]]) {
          shape(ball, done ? 0x8f87b2 : 0x56576c, x, y, .42, w, w * .7, .08)
        }
        if (done) shape(loop, gold, 0, .63, 0, 1.55, 1.55, .65).rotation.set(.95, .4, -.4)
        else crack()
        break
      case 'wall':
        for (let i = 0; i < 9; i++) {
          if (!done && [2, 4, 6].includes(i)) continue
          box(done ? tint : 0xb37c61, (i % 3 - 1) * .38, .155 + Math.floor(i / 3) * .31, 0, .35, .28, .28)
        }
        break
      case 'mosaic':
      case 'pothole':
        for (let i = 0; i < 9; i++) {
          box(done ? tint : 0x6c706c, (i % 3 - 1) * .38, .078, (Math.floor(i / 3) - 1) * .38,
            done || i % 3 !== 1 ? .35 : .21, .065, done || i % 2 === 0 ? .35 : .21).rotation.y = done ? 0 : Math.sin(i * 3) * .3
        }
        break
    }
  }
}
