import type { PixelImage } from '../canvas/rasterTools'

export const INTERPOLATION_OPTIONS = [
  { id: 'nearest', name: '最近邻' },
  { id: 'bilinear', name: '双线性' },
  { id: 'bicubic', name: '双三次' },
  { id: 'lanczos', name: 'Lanczos' },
] as const

export type Interpolation = (typeof INTERPOLATION_OPTIONS)[number]['id']
type FilteredInterpolation = Exclude<Interpolation, 'nearest'>
type Tap = { index: number; weight: number }

const sinc = (distance: number) => distance === 0 ? 1 : Math.sin(Math.PI * distance) / (Math.PI * distance)
const filters: Record<FilteredInterpolation, { radius: number; weight: (distance: number) => number }> = {
  bilinear: { radius: 1, weight: distance => 1 - distance },
  bicubic: {
    radius: 2,
    // Catmull–Rom cubic convolution.
    weight: x => x < 1 ? ((1.5 * x - 2.5) * x) * x + 1 : ((-.5 * x + 2.5) * x - 4) * x + 2,
  },
  lanczos: { radius: 3, weight: distance => sinc(distance) * sinc(distance / 3) },
}

function sampleWeights(sourceLength: number, outputLength: number, filter: typeof filters[FilteredInterpolation]): Tap[][] {
  return Array.from({ length: outputLength }, (_, pixel) => {
    const center = (pixel + .5) * sourceLength / outputLength - .5
    const first = Math.floor(center) - filter.radius + 1
    const taps = new Map<number, number>()
    let total = 0
    for (let sample = first; sample < first + 2 * filter.radius; sample++) {
      const index = Math.max(0, Math.min(sourceLength - 1, sample))
      const weight = filter.weight(Math.abs(center - sample))
      taps.set(index, (taps.get(index) ?? 0) + weight)
      total += weight
    }
    return Array.from(taps, ([index, weight]) => ({ index, weight: weight / total }))
  })
}

export function interpolatePixels(image: PixelImage, width: number, height: number, method: FilteredInterpolation): PixelImage {
  const filter = filters[method]
  const columns = sampleWeights(image.width, width, filter)
  const rows = sampleWeights(image.height, height, filter)
  const data = new Uint8ClampedArray(width * height * 4)
  const cache = new Map<number, Float32Array>()
  for (const [y, taps] of rows.entries()) {
    // Retain only the horizontal rows needed by the current vertical pass.
    const needed = new Set(taps.map(tap => tap.index))
    for (const index of cache.keys()) if (!needed.has(index)) cache.delete(index)
    const sourceRows = taps.map(({ index, weight }) => {
      let row = cache.get(index)
      if (!row) {
        row = new Float32Array(width * 4)
        for (let x = 0; x < width; x++) {
          for (const tap of columns[x]) {
            const source = (index * image.width + tap.index) * 4
            const target = x * 4
            const alpha = image.data[source + 3] * tap.weight
            for (let channel = 0; channel < 3; channel++) row[target + channel] += image.data[source + channel] * alpha
            row[target + 3] += alpha
          }
        }
        cache.set(index, row)
      }
      return { row, weight }
    })
    for (let offset = 0; offset < width * 4; offset += 4) {
      let red = 0, green = 0, blue = 0, alpha = 0
      for (const sample of sourceRows) {
        red += sample.row[offset] * sample.weight
        green += sample.row[offset + 1] * sample.weight
        blue += sample.row[offset + 2] * sample.weight
        alpha += sample.row[offset + 3] * sample.weight
      }
      const target = y * width * 4 + offset
      data[target + 3] = alpha
      if (data[target + 3] === 0) continue
      data[target] = red / alpha
      data[target + 1] = green / alpha
      data[target + 2] = blue / alpha
    }
  }
  return { width, height, data }
}
