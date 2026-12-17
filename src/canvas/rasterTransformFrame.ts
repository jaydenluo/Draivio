import type { Layer } from '../state/editor'
import { layerParentId } from '../state/layerHierarchy'
import { layerMatrix, multiplyMatrices, multiplyPoint, type AffineMatrix } from './layerCoordinates'
import { layerWorldPixelMatrix } from './layerWorldMatrix'
import type { SelectionRect } from './selectionGeometry'
import type { TransformDraft } from './TransformOverlay'

/** Raster extent in layer-local percentages, matching SVG's xMidYMid meet. */
export function rasterFrameRect(layer: Layer, width: number, height: number, imageAspect?: number): SelectionRect {
  const contentWidth = layer.contentWidth ?? width
  const contentHeight = layer.contentHeight ?? height
  const raster = layer.rasterBounds ?? { x: 0, y: 0, width: contentWidth, height: contentHeight }
  const imageWidth = imageAspect ? Math.min(raster.width, raster.height * imageAspect) : raster.width
  const imageHeight = imageAspect ? imageWidth / imageAspect : raster.height
  return {
    x: (raster.x + (raster.width - imageWidth) / 2) / contentWidth * 100 + (layer.sourceOffset?.x ?? 0),
    y: (raster.y + (raster.height - imageHeight) / 2) / contentHeight * 100 + (layer.sourceOffset?.y ?? 0),
    width: imageWidth / contentWidth * 100,
    height: imageHeight / contentHeight * 100,
  }
}

/** Map between the layer transform and a transform whose center and size describe its raster. */
export function rebaseTransformRect(draft: TransformDraft, source: SelectionRect, width: number, height: number): TransformDraft {
  const center = multiplyPoint(layerMatrix({ ...draft, affine: undefined }, width, height), {
    x: source.x + source.width / 2,
    y: source.y + source.height / 2,
  })
  const frameWidth = draft.rect.width * source.width / 100
  const frameHeight = draft.rect.height * source.height / 100
  return { ...draft, rect: { x: center.x - frameWidth / 2, y: center.y - frameHeight / 2, width: frameWidth, height: frameHeight } }
}

export function inverseFrameRect(rect: SelectionRect): SelectionRect {
  return { x: -rect.x * 100 / rect.width, y: -rect.y * 100 / rect.height, width: 10000 / rect.width, height: 10000 / rect.height }
}

/** Transforms from the frame's editing space to physical document pixels. */
export function rasterFrameOuterMatrix(layers: Layer[], id: string, affine: AffineMatrix | undefined, width: number, height: number): AffineMatrix | undefined {
  const parent = layerParentId(layers, id)
  const parentMatrix = parent ? layerWorldPixelMatrix(layers, parent, width, height) : undefined
  if (!affine) return parentMatrix
  const [a, b, c, d, x, y] = affine
  const physical: AffineMatrix = [a, b * height / width, c * width / height, d, x * width / 100, y * height / 100]
  return parentMatrix ? multiplyMatrices(parentMatrix, physical) : physical
}

export function rasterFrameCanvasBounds(draft: TransformDraft, width: number, height: number, outer?: AffineMatrix): SelectionRect {
  const matrix = layerMatrix({ ...draft, affine: undefined }, width, height)
  const corners = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 }].map(point => {
    const mapped = multiplyPoint(matrix, point)
    const pixels = { x: mapped.x * width / 100, y: mapped.y * height / 100 }
    return outer ? multiplyPoint(outer, pixels) : pixels
  })
  const left = Math.min(...corners.map(point => point.x))
  const top = Math.min(...corners.map(point => point.y))
  return { x: left, y: top, width: Math.max(...corners.map(point => point.x)) - left, height: Math.max(...corners.map(point => point.y)) - top }
}
