import { CanvasTexture, LinearMipmapLinearFilter } from 'three'
import type { MallowGeometry } from './geometry'
import type { Landscape } from './landscape'

const glyphs = '0123456789.°+−'

const figures = [
  '1',
  '1',
  '2',
  '3',
  '5',
  '8',
  '13',
  '21',
  '34',
  '55',
  '89',
  '144',
  '233',
  '377',
  '610',
  '987',
  '1.618',
  '0.618',
  '137.5°',
  '2.618',
  '222.5°',
  '1.618',
  '13',
  '21',
  '34'
]

export interface Numbers {
  count: number
  anchors: number[]
  starts: Float32Array
  characters: Float32Array
  seeds: Float32Array
  delays: Float32Array
  tips: Float32Array
  sizes: Float32Array
  landings: Float32Array
  hills: Float32Array
  keeps: Float32Array
}

export const createAtlas = () => {
  const canvas = document.createElement('canvas')

  canvas.width = 2048
  canvas.height = 128

  const texture = new CanvasTexture(canvas)

  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4

  const draw = async () => {
    await document.fonts.load('italic 84px "CM Graded"').catch(() => null)

    const context = canvas.getContext('2d')

    if (!context) {
      return
    }

    context.clearRect(0, 0, 2048, 128)
    context.fillStyle = '#fff'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.font = 'italic 84px "CM Graded", "Latin Modern Roman", Georgia, serif'

    for (let index = 0; index < glyphs.length; index++) {
      context.fillText(glyphs[index], index * 128 + 64, 72)
    }

    texture.needsUpdate = true
  }

  draw()

  return texture
}

export const createNumbers = (geometry: MallowGeometry, landscape: Landscape): Numbers => {
  const { random } = geometry
  const between = (min: number, max: number) => min + (max - min) * random()
  const anchors: number[] = []
  const starts: number[] = []
  const characters: number[] = []
  const seeds: number[] = []
  const delays: number[] = []
  const tips: number[] = []
  const sizes: number[] = []
  const keeps: number[] = []
  const landings: number[] = []
  const hills: number[] = []

  for (let number = 0; number < 150; number++) {
    const figure = figures[Math.floor(random() * figures.length)]
    const x = between(-2.6, 2.6)
    const y = between(-1.5, 1.5)
    const z = between(-1, 1)
    const size = 0.058 * between(0.88, 1.12)
    const spacing = size * 0.5
    const first = Math.floor(random() * (geometry.count - 8))

    for (let position = 0; position < figure.length; position++) {
      const anchor = Math.min(geometry.count - 1, first + position * 2)

      anchors.push(anchor)
      starts.push(x + (position - figure.length / 2) * spacing, y, z)
      characters.push(glyphs.indexOf(figure[position]))
      seeds.push(random())
      delays.push(geometry.grows[anchor] * 0.8 + 0.12 * random())
      tips.push(geometry.spans[anchor])
      sizes.push(size)
      keeps.push(random() < 0.14 && geometry.spans[anchor] > 0.45 ? 1 : 0)
      landings.push(landscape.delays[landscape.slots[anchor]])
      hills.push(geometry.hills[anchor])
    }
  }

  return {
    count: anchors.length,
    anchors,
    starts: new Float32Array(starts),
    characters: new Float32Array(characters),
    seeds: new Float32Array(seeds),
    delays: new Float32Array(delays),
    tips: new Float32Array(tips),
    sizes: new Float32Array(sizes),
    landings: new Float32Array(landings),
    hills: new Float32Array(hills),
    keeps: new Float32Array(keeps)
  }
}
