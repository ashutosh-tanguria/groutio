import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { mkdir, writeFile } from 'node:fs/promises'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

const material = color => new T.MeshStandardMaterial({ color, roughness: .77 })
const ink = material(0x243843), amber = material(0xffb628), darkAmber = material(0xbe7126)
const cloth = material(0x2bafac), vest = material(0xff9440), skin = material(0xb96a40)
const cream = material(0xffecc9), metal = material(0x7d98a3), glass = material(0x9ee1dc)
cloth.name = 'Team'
const group = (parent, name, x = 0, y = 0, z = 0) => {
  const object = new T.Group()
  object.name = name
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
const mesh = (parent, geo, mat, x, y, z) => {
  const object = new T.Mesh(geo, mat)
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
const box = (p, m, w, h, d, x, y, z, r = .035) =>
  mesh(p, new RoundedBoxGeometry(w, h, d, 1, r), m, x, y, z)
const cylinder = (p, m, rt, rb, height, x, y, z) =>
  mesh(p, new T.CylinderGeometry(rt, rb, height, 16), m, x, y, z)

function mistri() {
  const scene = new T.Scene()
  const body = group(scene, 'Mistri')
  const upper = group(body, 'Upper', 0, .62)
  box(upper, cloth, .65, .61, .43, 0, .29, 0, .095)
  box(upper, ink, .65, .12, .45, 0, .035, 0)
  box(upper, amber, .13, .08, .03, 0, .037, .235)
  for (const x of [-.22, .22]) {
    box(upper, vest, .095, .47, .032, x, .335, .218)
    box(upper, cream, .096, .065, .034, x, .24, .22)
  }
  box(upper, ink, .47, .49, .27, 0, .325, -.28, .055)
  cylinder(upper, cloth, .15, .15, .48, 0, .34, -.42)
  cylinder(upper, cream, .11, .11, .07, 0, .61, -.42)
  const head = group(upper, 'Head', 0, .64)
  box(head, skin, .58, .44, .52, 0, .18, .015, .095)
  box(head, ink, .45, .29, .17, 0, .19, -.2, .045)
  for (const x of [-.145, .145]) {
    box(head, skin, .12, .15, .16, x * 1.95, .13, .011, .047)
    box(head, cream, .095, .085, .022, x, .218, .277, .034)
    const pupil = group(head, x < 0 ? 'LeftPupil' : 'RightPupil', x + .014, .215, .293)
    box(pupil, ink, .048, .062, .023, 0, 0, 0, .02)
    box(head, ink, .118, .03, .025, x, .292, .276).rotation.z = x > 0 ? -.14 : .14
  }
  box(head, skin, .10, .082, .08, 0, .145, .283)
  box(head, ink, .23, .048, .036, 0, .083, .28)
  box(head, cream, .092, .026, .018, .027, .042, .273)
  box(head, darkAmber, .79, .077, .67, 0, .365, .034, .035)
  box(head, amber, .68, .31, .59, 0, .49, -.018, .135)
  box(head, amber, .72, .07, .73, 0, .397, .044, .035)
  box(head, cream, .16, .142, .025, 0, .506, .28)
  box(head, cloth, .086, .027, .015, 0, .516, .3).rotation.z = -.34
  box(head, cloth, .022, .068, .016, -.023, .48, .3).rotation.z = -.34
  for (const side of [-1, 1]) {
    const arm = group(upper, side < 0 ? 'LeftArm' : 'RightArm', side * .405, .497)
    box(arm, cloth, .215, .225, .25, 0, -.075, 0, .06)
    box(arm, skin, .18, .24, .19, 0, -.224, .02, .055)
    box(arm, cream, .21, .19, .22, 0, -.361, .05, .06)
    if (side === 1) {
      box(arm, ink, .18, .23, .36, 0, -.37, .215, .045)
      cylinder(arm, metal, .078, .095, .27, 0, -.35, .46).rotation.x = Math.PI / 2
      cylinder(arm, amber, .115, .115, .075, 0, -.35, .596).rotation.x = Math.PI / 2
    }
    const leg = group(body, side < 0 ? 'LeftLeg' : 'RightLeg', side * .182, .64)
    box(leg, ink, .235, .49, .24, 0, -.22, 0, .045)
    box(leg, amber, .242, .10, .245, 0, -.402, 0)
    box(leg, ink, .277, .185, .396, 0, -.53, .07, .053)
    box(leg, cream, .281, .055, .40, 0, -.613, .075, .02)
  }
  return scene
}

function autoRickshaw() {
  const scene = new T.Scene()
  const base = group(scene, 'AutoRickshaw')
  const green = material(0x2c8164)
  box(base, green, 1.28, .5, 2.18, 0, .48, -.06, .16)
  box(base, amber, .8, .5, .8, 0, .59, .85, .14)
  box(base, cream, .45, .17, .035, 0, .6, 1.25)
  box(base, ink, 1.37, .18, 1.67, 0, 1.6, -.21, .08)
  box(base, amber, 1.31, .17, 1.67, 0, 1.51, -.2, .075)
  box(base, glass, .82, .64, .07, 0, 1.15, .59, .025).rotation.x = -.2
  box(base, ink, 1.18, .8, .12, 0, 1.07, -1, .045)
  box(base, glass, .61, .27, .028, 0, 1.25, -1.07)
  for (const x of [-.56, .56]) {
    box(base, amber, .077, .85, .08, x, 1.08, .52).rotation.z = -x * .29
    box(base, amber, .07, .79, .07, x, 1.08, -.89)
    cylinder(base, ink, .29, .29, .22, x, .3, -.7).rotation.z = Math.PI / 2
    cylinder(base, metal, .14, .14, .235, x, .3, -.7).rotation.z = Math.PI / 2
  }
  cylinder(base, ink, .28, .28, .2, 0, .282, .97).rotation.z = Math.PI / 2
  return scene
}

// Merge material batches locally so the named rig retains independent pivots.
function optimize(parent) {
  const batches = new Map()
  for (const child of [...parent.children]) {
    if (!child.isMesh) {
      optimize(child)
      continue
    }
    child.updateMatrix()
    const geometry = child.geometry.clone().applyMatrix4(child.matrix)
    const batch = batches.get(child.material) ?? []
    batch.push(geometry.index ? geometry.toNonIndexed() : geometry)
    batches.set(child.material, batch)
    parent.remove(child)
  }
  for (const [material, batch] of batches) {
    parent.add(new T.Mesh(mergeVertices(mergeGeometries(batch)), material))
  }
}

const destination = new URL('../public/assets/', import.meta.url)
await mkdir(destination, { recursive: true })
for (const [name, scene] of [['mistri', mistri()], ['auto', autoRickshaw()]]) {
  optimize(scene)
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true })
  await writeFile(new URL(name + '.glb', destination), new Uint8Array(glb))
}
