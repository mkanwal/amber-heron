import type { MallowGeometry } from './geometry'

export const globalPeak = {
  x: 0.62,
  z: -0.18,
  height: 1.55,
  spread: 0.5
}

export const localPeak = {
  x: -0.82,
  z: 0.38,
  height: 0.85,
  spread: 0.42
}

export const ground = -0.95
export const extent = 2.3
export const resolution = 97

export interface Landscape {
  positions: Float32Array
  delays: Float32Array
  heights: Float32Array
  slots: Uint32Array
  lines: number[]
}

const heightAt = (x: number, z: number) => {
  const global = (x - globalPeak.x) ** 2 + (z - globalPeak.z) ** 2
  const local = (x - localPeak.x) ** 2 + (z - localPeak.z) ** 2

  return (
    globalPeak.height * Math.exp(-global / (2 * globalPeak.spread ** 2)) +
    localPeak.height * Math.exp(-local / (2 * localPeak.spread ** 2))
  )
}

const fraction = (value: number) => value - Math.floor(value)

const smoothstep = (value: number) => {
  const t = Math.min(1, Math.max(0, value))

  return t * t * (3 - 2 * t)
}

export const createLandscape = (geometry: MallowGeometry): Landscape => {
  const cells = resolution * resolution
  const positions = new Float32Array(cells * 3)
  const delays = new Float32Array(cells)
  const heights = new Float32Array(cells)
  const local = new Uint8Array(cells)

  for (let row = 0; row < resolution; row++) {
    for (let column = 0; column < resolution; column++) {
      const index = row * resolution + column
      const x = -extent + (2 * extent * column) / (resolution - 1)
      const z = -extent + (2 * extent * row) / (resolution - 1)
      const height = heightAt(x, z)

      positions[3 * index] = x
      positions[3 * index + 1] = ground + height
      positions[3 * index + 2] = z
      heights[index] = height / globalPeak.height
      delays[index] = Math.min(
        0.75,
        0.55 * (1 - height / globalPeak.height) + (0.15 * Math.hypot(x, z)) / extent + 0.08 * geometry.random()
      )
      local[index] =
        Math.hypot(x - localPeak.x, z - localPeak.z) < Math.hypot(x - globalPeak.x, z - globalPeak.z) - 0.15 ? 1 : 0
    }
  }

  const slots = new Uint32Array(geometry.count)
  const rest = geometry.rest

  const assign = (points: number[], accepts: (cell: number) => boolean) => {
    const columns: number[][] = []

    for (let column = 0; column < resolution; column++) {
      const cellsInColumn: number[] = []

      for (let row = 0; row < resolution; row++) {
        const cell = row * resolution + column

        if (accepts(cell)) {
          cellsInColumn.push(cell)
        }
      }

      if (cellsInColumn.length) {
        columns.push(cellsInColumn)
      }
    }

    const total = columns.reduce((sum, column) => sum + column.length, 0)
    const sorted = points.slice().sort((a, b) => rest[3 * a] - rest[3 * b])
    let used = 0

    for (const column of columns) {
      const from = Math.floor((used / total) * sorted.length)

      used += column.length

      const to = Math.floor((used / total) * sorted.length)
      const slice = sorted.slice(from, to).sort((a, b) => rest[3 * b + 1] - rest[3 * a + 1])

      slice.forEach((point, order) => {
        slots[point] = column[Math.min(column.length - 1, Math.floor((order * column.length) / slice.length))]
      })
    }
  }

  const flowers: number[] = []
  const stems: number[] = []

  for (let index = 0; index < geometry.count; index++) {
    if (geometry.hills[index]) {
      flowers.push(index)
    } else {
      stems.push(index)
    }
  }

  assign(flowers, (cell) => !local[cell])
  assign(stems, (cell) => Boolean(local[cell]))

  const lines: number[] = []

  for (let row = 0; row < resolution; row += 2) {
    for (let column = 0; column < resolution - 1; column++) {
      lines.push(row * resolution + column, row * resolution + column + 1)
    }
  }

  for (let column = 0; column < resolution; column += 2) {
    for (let row = 0; row < resolution - 1; row++) {
      lines.push(row * resolution + column, (row + 1) * resolution + column)
    }
  }

  return {
    positions,
    delays,
    heights,
    slots,
    lines
  }
}

export const fly = (
  geometry: MallowGeometry,
  landscape: Landscape,
  advance: number,
  source: Float32Array,
  target: Float32Array
) => {
  if (advance <= 0) {
    target.set(source)

    return
  }

  const lift = Math.min(1, advance * 2)
  const land = Math.max(0, (advance - 0.5) * 2)
  const { positions, delays, slots } = landscape

  for (let index = 0; index < geometry.count; index++) {
    const slot = slots[index]
    const offset = 3 * index
    const seed = geometry.seeds[index]
    const hill = geometry.hills[index]
    const travel = smoothstep((lift * 1.45 - (delays[slot] * 0.6 + seed * 0.2)) / 0.6)
    const settle = smoothstep((land * 1.5 - delays[slot]) / 0.5)
    const peakX = hill ? globalPeak.x : localPeak.x
    const peakZ = hill ? globalPeak.z : localPeak.z
    const peakY = ground + (hill ? globalPeak.height : localPeak.height)
    const reach = hill ? 0.85 : 0.62
    const angle = fraction(seed * 91.7) * 6.2832
    const distance = Math.sqrt(fraction(seed * 53.3)) * reach
    const cloudX = peakX + Math.cos(angle) * distance + (positions[3 * slot] - peakX) * 0.12
    const cloudZ = peakZ + Math.sin(angle) * distance + (positions[3 * slot + 2] - peakZ) * 0.12
    const cloudY =
      peakY -
      (0.25 * distance) / reach +
      0.12 +
      0.7 * Math.pow(fraction(seed * 27.1), 1.4) * (1 - (0.45 * distance) / reach)
    const arc = Math.sin(Math.PI * travel) * 0.25
    const x = source[offset] + (cloudX - source[offset]) * travel
    const y = source[offset + 1] + (cloudY - source[offset + 1]) * travel + arc
    const z = source[offset + 2] + (cloudZ - source[offset + 2]) * travel

    target[offset] = x + (positions[3 * slot] - x) * settle
    target[offset + 1] = y + (positions[3 * slot + 1] - y) * settle
    target[offset + 2] = z + (positions[3 * slot + 2] - z) * settle
  }
}
