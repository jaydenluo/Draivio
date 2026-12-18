import type { PixelImage } from './rasterTools'
import { rasterizeSelectionMask } from './selectionRaster'
import type { Selection } from './selectionGeometry'
import type { EditorState, Layer } from '../state/editor'
import { effectiveLayerState } from '../state/layerHierarchy'

export type RasterBounds = { x: number; y: number; width: number; height: number }
type PixelExtent = { left: number; top: number; right: number; bottom: number }
export type FloatingSelection = {
  layerId: string
  origin: { source: string; selection: Selection }
  originalBounds?: RasterBounds
  remaining: string
  lifted: string
  extent: PixelExtent
  offset: { x: number; y: number }
}

export function layerPaintStrokes(state: EditorState, id: string) {
  return state.brushStrokes.filter(stroke => stroke.layerId === id && stroke.mode !== 'mask')
}

// Preserve the local pixel coordinate system, including marks beyond the artboard.
export function paintedBounds(state: EditorState, layer: Layer): RasterBounds | undefined {
  const width = layer.contentWidth ?? state.documentWidth
  const height = layer.contentHeight ?? state.documentHeight
  const original = layer.rasterBounds ?? {x:0,y:0,width,height}
  const ox = (layer.sourceOffset?.x ?? 0) * width / 100
  const oy = (layer.sourceOffset?.y ?? 0) * height / 100
  let left = Math.floor(original.x + ox), top = Math.floor(original.y + oy)
  let right = Math.ceil(original.x + original.width + ox), bottom = Math.ceil(original.y + original.height + oy)
  for (const stroke of layerPaintStrokes(state,layer.id)) {
    if (stroke.mode !== 'paint') continue
    const radius = stroke.size * (.5 + .6 * (1 - stroke.hardness / 100)) + 2
    for (const point of stroke.points) {
      const x = point.x * width / 100, y = point.y * height / 100
      left = Math.min(left, Math.floor(x-radius))
      right = Math.max(right, Math.ceil(x+radius))
      top = Math.min(top, Math.floor(y-radius))
      bottom = Math.max(bottom, Math.ceil(y+radius))
    }
  }
  return left || top || right !== width || bottom !== height
    ? { x:left, y:top, width:right-left, height:bottom-top } : undefined
}

export function deleteSelectionUnavailable(state: EditorState, layer?: Layer): string | undefined {
  if (!state.selectionVisible || state.selection.rect.width <= 0 || state.selection.rect.height <= 0) return '请先建立有效选区'
  if (state.colorModel === 'cmyk' || state.rasterPreviewOnly) return '请使用可编辑的 RGB 像素图层'
  if (!layer || !effectiveLayerState(state.layers, layer.id).visible || effectiveLayerState(state.layers, layer.id).locked) {
    return '请选择可见且未锁定的像素图层'
  }
  if ((!layer.source && !layerPaintStrokes(state,layer.id).length) || layer.children || layer.smartObject || layer.highPrecision || layer.rawSource || layer.rasterRef || layer.documentSpace || layer.kind === 'adjustment') {
    return '请先将当前图层转换为普通像素图层'
  }
}

export function visiblePixelBounds(image: PixelImage): RasterBounds {
  let left=image.width, top=image.height, right=0, bottom=0
  for (let y=0; y<image.height; y++) {
    for (let x=0; x<image.width; x++) {
      if (!image.data[(y*image.width+x)*4+3]) continue
      left=Math.min(left,x)
      right=Math.max(right,x+1)
      top=Math.min(top,y)
      bottom=y+1
    }
  }
  if (!right) throw new Error('选区内没有可复制的图层像素')
  return {x:left,y:top,width:right-left,height:bottom-top}
}

export function clearSelectedPixels(image: PixelImage, selection: Selection): PixelImage {
  const coverage = rasterizeSelectionMask(selection, image.width, image.height)
  const data = new Uint8ClampedArray(image.data)
  let changed = false
  for (let index = 0; index < coverage.length; index++) {
    const alpha = index * 4 + 3
    const removed = Math.round(data[alpha] * coverage[index] / 255)
    data[alpha] -= removed
    changed ||= removed > 0
  }
  if (!changed) throw new Error('选区内没有可删除的图层像素')
  return { ...image, data }
}

export function splitSelectedPixels(image: PixelImage, selection: Selection): { remaining: PixelImage; lifted: PixelImage; extent: PixelExtent } {
  const { width, height, data } = image
  const mask = rasterizeSelectionMask(selection, width, height)
  const remaining = new Uint8ClampedArray(data)
  const lifted = new Uint8ClampedArray(data)
  let left = width, top = height, right = 0, bottom = 0
  for (let index = 0; index < mask.length; index++) {
    const alpha = index * 4 + 3
    lifted[alpha] *= mask[index] / 255
    remaining[alpha] -= lifted[alpha]
    if (!lifted[alpha]) continue
    const x = index % width, y = Math.floor(index / width)
    left = Math.min(left, x); top = Math.min(top, y)
    right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1)
  }
  if (!right) throw new Error('选区内没有可移动的图层像素')
  const cropWidth = right - left, cropHeight = bottom - top
  const cropped = new Uint8ClampedArray(cropWidth * cropHeight * 4)
  for (let row = top; row < bottom; row++) {
    cropped.set(lifted.subarray((row * width + left) * 4, (row * width + right) * 4), (row - top) * cropWidth * 4)
  }
  return { remaining: { width, height, data: remaining }, lifted: { width: cropWidth, height: cropHeight, data: cropped }, extent: { left, top, right, bottom } }
}

export function shiftSelectedPixels({ remaining, lifted, extent: { left, top, right, bottom } }: ReturnType<typeof splitSelectedPixels>, dx: number, dy: number) {
  const { width, height } = remaining
  const { data } = lifted
  const x = Math.min(0, left + dx), y = Math.min(0, top + dy)
  const outputWidth = Math.max(width, right + dx) - x, outputHeight = Math.max(height, bottom + dy) - y
  if (outputWidth * outputHeight > 16_777_216) throw new Error('移动后的图层超过本地像素编辑尺寸限制')
  const output = new Uint8ClampedArray(outputWidth * outputHeight * 4)
  for (let row = 0; row < height; row++) {
    output.set(remaining.data.subarray(row * width * 4, (row + 1) * width * 4), ((row - y) * outputWidth - x) * 4)
  }
  for (let from = 0; from < data.length; from += 4) {
    const sourceAlpha = data[from + 3] / 255
    if (!sourceAlpha) continue
    const index = from / 4
    const to = ((top + Math.floor(index / lifted.width) + dy - y) * outputWidth + left + index % lifted.width + dx - x) * 4
    const remainingAlpha = output[to + 3] / 255 * (1 - sourceAlpha)
    const alpha = sourceAlpha + remainingAlpha
    for (let channel = 0; channel < 3; channel++) {
      output[to + channel] = (data[from + channel] * sourceAlpha + output[to + channel] * remainingAlpha) / alpha
    }
    output[to + 3] = alpha * 255
  }
  return { x, y, image: { width: outputWidth, height: outputHeight, data: output } }
}
