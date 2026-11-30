import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { HEIGHT, WIDTH, depots, islands } from '../core/map'

const box = new T.BoxGeometry()
const cylinder = new T.CylinderGeometry(.5, .5, 1, 12)
const cone = new T.ConeGeometry(.5, 1, 5)
const crown = new T.IcosahedronGeometry(.5, 1)
const ink = 0x34454a
const cream = 0xffedc7

export function buildNeighborhood(scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  const batches = new Map<string, { color: number; shadows: boolean; parts: T.BufferGeometry[] }>()
  const dummy = new T.Object3D()

  function shape(geo: T.BufferGeometry, color: number, x: number, y: number, z: number,
    w: number, h: number, d: number, angle = 0, shadows = true) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(0, angle, 0)
    dummy.updateMatrix()
    const key = color + '/' + shadows
    const batch = batches.get(key) ?? { color, shadows, parts: [] }
    batch.parts.push(geo.clone().applyMatrix4(dummy.matrix))
    batches.set(key, batch)
  }

  const cube = (c: number, x: number, y: number, z: number, w: number, h: number, d: number, a = 0, s = true) =>
    shape(box, c, x, y, z, w, h, d, a, s)
  const round = (c: number, x: number, y: number, z: number, w: number, h: number, d = w) =>
    shape(cylinder, c, x, y, z, w, h, d)
  const paved = (x: number, z: number, w: number, d: number, color: number) => {
    cube(0xb49d77, x, .035, z, w, .24, d)
    cube(color, x, .16, z, w - .06, .09, d - .06)
  }

  function sign(label: string, x: number, y: number, z: number, w: number, h: number,
    background = '#273d42', foreground = '#fff0ce', angle = 0) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 128
    const context = canvas.getContext('2d')!
    context.fillStyle = background
    context.fillRect(0, 0, 512, 128)
    context.strokeStyle = foreground
    context.lineWidth = 5
    context.strokeRect(8, 8, 496, 112)
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = foreground
    context.font = '900 62px system-ui'
    context.fillText(label, 256, 64, 466)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const plane = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
    plane.position.set(x, y, z)
    plane.rotation.y = angle
    root.add(plane)
  }

  function tree(x: number, z: number, scale = 1) {
    round(0x94714b, x, .91 * scale, z, .24 * scale, 1.8 * scale)
    shape(crown, 0x4b9669, x, 2 * scale, z, 1.6 * scale, 1.8 * scale, 1.45 * scale)
    shape(crown, 0x89ad58, x + .34 * scale, 2.42 * scale, z - .18, 1.21 * scale, 1.25 * scale, 1.25 * scale)
    shape(crown, 0x60a575, x - .48 * scale, 2.03 * scale, z + .12, 1.13 * scale, 1.27 * scale, 1.1 * scale)
  }

  function planter(x: number, z: number, color = 0xfc8a63) {
    round(color, x, .31, z, .48, .43)
    shape(crown, 0x609b64, x, .66, z, .64, .58, .63)
  }

  function house(x: number, z: number, w: number, d: number, height: number, body: number, trim: number, label?: string) {
    const front = z + d / 2
    cube(body, x, height / 2, z, w, height, d)
    cube(trim, x, height + .04, z, w + .22, .2, d + .21)
    cube(cream, x, height - .27, front + .025, w, .09, .11)
    cube(0xd4b489, x, .18, front + .22, w + .1, .17, .54)
    for (const side of [-1, 1]) {
      const wx = x + side * w * .28
      cube(trim, wx, height - .87, front + .04, .79, .84, .14)
      cube(ink, wx, height - .87, front + .124, .59, .57, .056)
      cube(0x80b4ae, wx, height - .83, front + .159, .47, .4, .018)
      cube(cream, wx, height - .87, front + .172, .035, .54, .025)
      cube(cream, wx, height - 1.27, front + .13, .91, .1, .3)
    }
    cube(trim, x, .7, front + .06, .73, 1.42, .17)
    cube(ink, x, .69, front + .158, .53, 1.18, .055)
    round(0x507f99, x - w * .23, height + .43, z - .34, .71, .64)
    round(0x749cac, x - w * .23, height + .77, z - .34, .75, .1)
    if (label) sign(label, x, 1.53, front + .18, 1.54, .39)
    planter(x + w * .38, front + .42, trim)
  }

  cube(0xa0bb92, 15, -.59, 13, 220, .25, 220, 0, false)
  cube(0xc59e72, 15, -.32, 13, 30.84, .55, 26.82)
  cube(0xc8bca7, 15, -.107, 13, WIDTH, .21, HEIGHT)
  cube(0xd4c7af, 15, .001, 12.55, 11.8, .006, 13.9, 0, false)
  cube(0xc6b9a4, 15, .005, 5, 25.96, .006, 2.55, 0, false)
  cube(0xc6b9a4, 15, .005, 18, 25.96, .006, 2.52, 0, false)
  cube(0xc6b9a4, 18.99, .006, 12, 2.58, .008, 12, 0, false)

  paved(15, 1.47, 29.95, 2.88, 0xf4dcb2)
  paved(1, 13.48, 1.94, 20.97, 0xf1d3a5)
  paved(29, 13.48, 1.94, 20.97, 0xf1d3a5)
  paved(15, 25, 29.92, 1.96, 0xf1d3a5)
  house(3.9, 1.02, 4.1, 2.15, 2.72, 0xe7936c, 0xac594e)
  house(8.88, .91, 4.4, 1.92, 3.35, 0xf3c675, 0xb97948, 'UDHAAR GENERAL')
  house(14.15, .89, 4.72, 1.85, 3, 0x8abfb2, 0x4c8882)
  house(19.47, .85, 4.45, 1.77, 3.68, 0xe49687, 0xac676e, 'SHARMA PARCELS')
  house(24.6, .94, 4.36, 2.01, 2.82, 0xb1b7df, 0x697baf)
  tree(.92, 5)
  tree(28.97, 4.5)
  tree(28.91, 9.3, .85)
  tree(28.94, 20.2)
  tree(.88, 20.15)
  tree(.9, 11.65, .8)
  tree(5, 25.15)
  tree(19.3, 25.13, .82)
  tree(26, 25.1)
  for (const x of [3, 7, 15, 17, 22, 28]) planter(x, 25.12)

  for (const island of islands) {
    const x = island.x + island.w / 2
    const z = island.z + island.h / 2
    paved(x, z, island.w - .12, island.h - .12, island.kind === 'park' ? 0xa2ba72 : 0xf3d7aa)
    if (island.kind === 'tea') {
      const front = z + .43
      cube(0xb66e52, x, .83, z - .29, 3.12, 1.33, 1.75)
      cube(ink, x, 1.25, front, 2.8, .82, .125)
      cube(0xf6ba72, x, .99, front + .13, 3.06, .16, .46)
      cube(0x824840, x, 1.94, z - .3, 3.46, .4, 2.04)
      for (let stripe = 0; stripe < 10; stripe++) {
        const shade = stripe % 2 ? 0xffdf9c : 0xd76853
        const sx = x - 1.485 + stripe * .33
        cube(shade, sx, 1.76, front + .36, .332, .09, .83)
        cube(shade, sx, 1.67, front + .8, .332, .257, .085)
      }
      sign('CHAI GALI', x, 2.02, front + .318, 2.4, .48, '#853e35')
      for (const dx of [-.64, -.37, .52, .72]) round(cream, x + dx, 1.12, front + .16, .12, .16)
      for (const dx of [-1.1, 1.1]) {
        round(ink, x + dx, .37, front + 1.06, .13, .34)
        round(0x70a59d, x + dx, .57, front + 1.06, .43, .13)
      }
      planter(x + 2.1, z + 1)
    } else if (island.kind === 'park') {
      tree(x - 1.43, z - .34, .81)
      tree(x + 1.52, z - .27, .84)
      cube(0x9c6547, x, .59, z + .68, 1.42, .13, .43)
      cube(0x9c6547, x, .83, z + .49, 1.42, .26, .095)
      for (const dx of [-.53, .53]) cube(ink, x + dx, .42, z + .68, .11, .33, .36)
      planter(x + 2, z + .84)
      sign('BHAINS JUNCTION', x, 1.33, z + .53, 2.24, .32, '#33594b')
    } else if (island.kind === 'yard') {
      for (let i = 0; i < 2; i++) {
        const bx = x - 1.51 + i * .18
        cube(0xe2aa59, bx, .36, z - .64 + i * .76, .53, .36, .65)
        cube(0xae704d, bx, .37, z - .3 + i * .76, .54, .09, .04)
        if (i === 0) cube(0xe2aa59, bx, .69, z - .64 + i * .76, .52, .31, .63)
      }
      for (const dx of [-1.38, 1.38]) cube(ink, x + dx, .56, z + .74, .09, .72, .1)
      sign('GROUT RESEARCH', x, .73, z + .81, 2.91, .29, '#483b35', '#ffcf72')
    } else {
      round(0xb27058, x, .28, z, 1.7, .36)
      round(0x649b6d, x, .48, z, 1.42, .14)
      tree(x, z, .76)
      sign('MISTRI CHOWK', x, 1.02, z + .72, 1.78, .31, '#854b39')
    }
  }

  // Sidewalk seams, drains and old patches give the street surfaces a distinct scale.
  for (let x = 2; x < 28; x++) {
    cube(0xd0b68d, x, .212, 25, .025, .01, 1.88, 0, false)
    cube(0xd0b68d, x, .212, 2.65, .025, .01, .6, 0, false)
  }
  for (let z = 4; z < 24; z++) {
    for (const x of [1, 29]) cube(0xd0b68d, x, .212, z, 1.88, .01, .026, 0, false)
  }
  for (const [x, z] of [[3.05, 16.85], [16.4, 21.8], [26.95, 10.8], [11.18, 4.06]]) {
    cube(0x9b8e77, x, .01, z, .61, .016, .42, 0, false)
    for (let i = -2; i <= 2; i++) cube(0x6c675b, x + i * .09, .021, z, .034, .009, .27, 0, false)
  }
  for (const [x, z, angle] of [[5.66, 19.7, -.22], [3.53, 12.43, .12], [20.32, 21.29, -.12], [16.5, 6.45, .2], [26.43, 7.4, -.07]]) {
    cube(0xbeb2a0, x, .009, z, 1.16, .008, .57, angle, false)
  }

  for (const { x, z } of depots) {
    round(0xd9ab59, x, .015, z, 1.55, .08)
    round(0xf2cc78, x, .056, z, 1.32, .025)
    cube(cream, x, .071, z, .65, .012, .15, 0, false)
    cube(cream, x, .071, z, .15, .012, .65, 0, false)
  }
  for (let x = 2; x < 27; x += 2) {
    cube(cream, x + .5, .009, 5, .66, .015, .067, 0, false)
    cube(cream, x + .5, .009, 18, .66, .015, .067, 0, false)
  }
  for (let z = 7; z < 22; z += 2) cube(cream, 19, .009, z + .5, .067, .015, .66, 0, false)
  for (const x of [4.1, 25.8]) {
    for (let i = 0; i < 5; i++) cube(0xf4e4c3, x + i * .27, .009, 5, .14, .015, 1.02, 0, false)
  }

  for (const [x, z] of [[2.3, 11.3], [16.9, 21.9], [27.1, 11.2], [7.5, 17.2], [22.5, 7.2]]) {
    shape(cone, 0xe77939, x, .21, z, .27, .4, .27, Math.PI / 4)
    cube(0xa7573d, x, .032, z, .3, .064, .3)
    round(cream, x, .19, z, .16, .065)
  }
  for (const [x, z] of [[1.48, 8], [1.47, 16], [28.3, 7], [28.3, 18], [8.3, 2.52], [24, 2.52]]) {
    round(ink, x, 1.14, z, .082, 2.23)
    cube(ink, x, 2.22, z + .19, .13, .1, .44)
    cube(cream, x, 2.16, z + .37, .15, .06, .17)
  }

  sign('THEKEDAAR COLONY', 14.15, 2.72, 1.85, 2.75, .4, '#345b57')
  const marketX = 23.6
  cube(0x8d5844, marketX, .51, 25.12, 2.45, .53, 1.05)
  cube(0xe9ae67, marketX, .824, 25.12, 2.5, .13, 1.13)
  for (const dx of [-1.1, 1.1]) cube(ink, marketX + dx, 1.33, 25.4, .08, 1.08, .08)
  for (let i = 0; i < 8; i++) {
    cube(i % 2 ? 0xf1cb78 : 0x6d9c79, marketX - 1.12 + i * .32, 1.9, 25.07, .33, .09, 1.18)
    shape(crown, i % 2 ? 0xd66c4b : 0x76a455, marketX - 1 + i * .28, .98, 25.02, .27, .25, .42)
  }
  sign('POTHOLE MARKET', marketX, 1.62, 25.69, 2.36, .34, '#435b51')

  const wirePoints: T.Vector3[] = []
  for (const x of [1.48, 28.4]) {
    for (const z of [7, 19]) {
      round(0x70716b, x, 1.67, z, .11, 3.3)
      cube(ink, x, 3.02, z, .61, .084, .11)
    }
    for (const offset of [-.23, .23]) for (let segment = 0; segment < 8; segment++) {
      for (const step of [segment, segment + 1]) {
        const t = step / 8
        wirePoints.push(new T.Vector3(x + offset, 3.1 - .54 * Math.sin(t * Math.PI), 7 + 12 * t))
      }
    }
  }
  const wires = new T.LineSegments(new T.BufferGeometry().setFromPoints(wirePoints), new T.LineBasicMaterial({ color: 0x565852 }))
  root.add(wires)

  const flagShape = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, .21, -.32, 0, .42, 0, 0], 3))
  const flags = new T.InstancedMesh(flagShape, new T.MeshBasicMaterial({ side: T.DoubleSide }), 8)
  flags.frustumCulled = false
  ;[0xe87351, 0xffc658, 0x65a68d, 0xda8a91].forEach((color, i) => {
    flags.setColorAt(i, new T.Color(color))
    flags.setColorAt(i + 4, new T.Color(color))
  })
  root.add(flags)
  for (const { color, shadows, parts } of batches.values()) {
    const geometry = mergeGeometries(parts)!
    parts.forEach(part => part.dispose())
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: .95 }))
    mesh.castShadow = shadows
    mesh.receiveShadow = true
    root.add(mesh)
  }

  const steam = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xffefd7, transparent: true, opacity: .54, depthWrite: false }), 6)
  steam.frustumCulled = false
  root.add(steam)
  return (time: number, atmosphere: boolean) => {
    steam.visible = flags.visible = atmosphere
    if (!atmosphere) return
    for (let i = 0; i < flags.count; i++) {
      dummy.position.set(3.42 + i * .54, 2.57 - Math.sin(i / 7 * Math.PI) * .28, 9.18)
      dummy.rotation.set(Math.sin(time * 4 + i * .81) * .59, 0, -.08 + i * .025)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      flags.setMatrixAt(i, dummy.matrix)
    }
    flags.instanceMatrix.needsUpdate = true
    for (let i = 0; i < steam.count; i++) {
      const age = (time * .68 + i * .17) % 1
      dummy.position.set(5.92 + age * .55, 1.22 + age * .92, 8.61 + age * .31)
      dummy.rotation.set(age, age * 2, 0)
      dummy.scale.setScalar(Math.sin(age * Math.PI) * .14)
      dummy.updateMatrix()
      steam.setMatrixAt(i, dummy.matrix)
    }
    steam.instanceMatrix.needsUpdate = true
  }

}
