export const WIDTH = 30
export const HEIGHT = 26
export const CELLS = WIDTH * HEIGHT
export const cellX = (cell: number) => cell % WIDTH + .5
export const cellZ = (cell: number) => Math.floor(cell / WIDTH) + .5

export function cellAt(x: number, z: number) {
  return x >= 0 && z >= 0 && x < WIDTH && z < HEIGHT
    ? Math.floor(z) * WIDTH + Math.floor(x)
    : -1
}

export const depots = [{ x: 8.5, z: 17.5 }, { x: 21.5, z: 7.5 }]
export const potholes = [[5, 14], [8, 12], [12, 17], [15, 15], [17, 10], [20, 12], [24, 8], [24, 16], [12, 7], [17, 19], [9, 20], [21, 19]]
export const islands = [
  { x: 3, z: 6, w: 5, h: 4, kind: 'tea' },
  { x: 22, z: 13, w: 5, h: 3, kind: 'park' },
  { x: 10, z: 21, w: 4, h: 3, kind: 'yard' },
  { x: 13, z: 9, w: 3, h: 2, kind: 'square' },
] as const

export function createTerrain() {
  const blocked = new Uint8Array(CELLS)
  for (let z = 0; z < HEIGHT; z++) {
    for (let x = 0; x < WIDTH; x++) {
      blocked[z * WIDTH + x] = Number(x < 2 || x >= WIDTH - 2 || z < 3 || z >= HEIGHT - 2 ||
        islands.some(i => x >= i.x && x < i.x + i.w && z >= i.z && z < i.z + i.h))
    }
  }
  return blocked
}

export const barricades = [[7, 15], [17, 13], [23, 9], [18, 21]] as const
export const bags = [[5, 17], [11, 8], [20, 17], [24, 11]] as const

export const neighbors = Array.from({ length: CELLS }, (_, cell) => [
  cell % WIDTH > 0 ? cell - 1 : -1,
  cell % WIDTH < WIDTH - 1 ? cell + 1 : -1,
  cell >= WIDTH ? cell - WIDTH : -1,
  cell < CELLS - WIDTH ? cell + WIDTH : -1,
])
