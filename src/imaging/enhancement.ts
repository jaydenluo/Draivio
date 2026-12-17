import type { SegmentationModel } from '../models/modelCatalog'
import type { PixelImage } from '../canvas/rasterTools'
import { interpolatePixels, type Interpolation } from './interpolation'

export const BASIC_UPSCALE_FACTORS = [2, 4, 6, 8, 10] as const
export type BasicUpscaleFactor = (typeof BASIC_UPSCALE_FACTORS)[number]

export type CanvasEnhancement =
  | { kind: 'cutout'; model: 'basic' }
  | { kind: 'cutout'; model: SegmentationModel; endpoint: string }
  | { kind: 'upscale'; model: 'basic'; scale: BasicUpscaleFactor; targetWidth?: number; targetHeight?: number; interpolation?: Interpolation }

export function applySubjectAlpha(image: PixelImage, alpha: Uint8Array): PixelImage {
  if (alpha.length !== image.width * image.height) throw new Error('主体蒙版尺寸与图像不匹配')
  const data = new Uint8ClampedArray(image.data)
  for (let index = 0; index < alpha.length; index++) {
    const offset = index * 4 + 3
    data[offset] = Math.round(data[offset] * alpha[index] / 255)
  }
  return { ...image, data }
}

function validate(image: PixelImage) {
  if (!Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1 || image.data.length !== image.width * image.height * 4) throw new Error('图像像素数据无效')
}

export function removeBackground(image: PixelImage, tolerance = 24): PixelImage {
  validate(image)
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 255) throw new Error('扣图容差必须在 0–255 之间')
  const mask = new Uint8Array(image.width * image.height)
  const seen = new Uint8Array(mask.length)
  const queue: number[] = []
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) if (x === 0 || y === 0 || x === image.width - 1 || y === image.height - 1) { const index = y * image.width + x; if (!seen[index]) { seen[index] = 1; queue.push(index) } }
  const seed = queue.length ? queue[0] * 4 : 0
  while (queue.length) {
    const index = queue.shift()!
    const offset = index * 4
    if ([0, 1, 2].some((channel) => Math.abs(image.data[offset + channel] - image.data[seed + channel]) > tolerance) || image.data[offset + 3] === 0) continue
    mask[index] = 1
    const x = index % image.width; const y = Math.floor(index / image.width)
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (nx >= 0 && ny >= 0 && nx < image.width && ny < image.height) { const next = ny * image.width + nx; if (!seen[next]) { seen[next] = 1; queue.push(next) } }
  }
  const data = new Uint8ClampedArray(image.data)
  for (let index = 0; index < mask.length; index++) if (mask[index]) data[index * 4 + 3] = 0
  return { ...image, data }
}

export function upscalePixels(image: PixelImage, factor: BasicUpscaleFactor, interpolation: Interpolation = 'nearest'): PixelImage {
  if (!BASIC_UPSCALE_FACTORS.includes(factor)) throw new Error('放大倍数必须为 2、4、6、8 或 10')
  return resizePixels(image, image.width * factor, image.height * factor, interpolation)
}

export function resizePixels(image: PixelImage, width: number, height: number, interpolation: Interpolation = 'nearest'): PixelImage {
  validate(image)
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 16384 || height > 16384) throw new Error('目标分辨率必须是 1–16384 的整数')
  if (width === image.width && height === image.height) return { width, height, data: new Uint8ClampedArray(image.data) }
  if (interpolation !== 'nearest') return interpolatePixels(image, width, height, interpolation)
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const source = (Math.floor(y * image.height / height) * image.width + Math.floor(x * image.width / width)) * 4; const target = (y * width + x) * 4; data.set(image.data.slice(source, source + 4), target) }
  return { width, height, data }
}
