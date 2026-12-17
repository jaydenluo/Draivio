import { transformSelection, type Selection, type SelectionPoint } from './selectionGeometry'
import type { RasterBounds } from './selectionPixelMove'

/** Raster tools use a finite document-pixel surface, which can include the pasteboard. */
export function rasterWorkArea(svg: SVGSVGElement, width: number, height: number, points: readonly SelectionPoint[], padding = 0, content?: RasterBounds) {
  let x = Math.min(0, content?.x ?? 0), y = Math.min(0, content?.y ?? 0)
  let right = Math.max(width, content ? content.x + content.width : 0)
  let bottom = Math.max(height, content ? content.y + content.height : 0)
  for (const point of points) {
    const px = point.x * width / 100, py = point.y * height / 100
    x = Math.min(x, px - padding)
    y = Math.min(y, py - padding)
    right = Math.max(right, px + padding + 1)
    bottom = Math.max(bottom, py + padding + 1)
  }
  x = Math.floor(x)
  y = Math.floor(y)
  const area = { x, y, width: Math.ceil(right) - x, height: Math.ceil(bottom) - y }
  const bounds: RasterBounds | undefined = x || y || area.width !== width || area.height !== height ? area : undefined
  if (bounds || content) {
    svg = svg.cloneNode(true) as SVGSVGElement
    svg.setAttribute('viewBox', `${x} ${y} ${area.width} ${area.height}`)
  }
  const toPoint = (point: SelectionPoint) => bounds ? {
    ...point,
    x: (point.x * width / 100 - x) / area.width * 100,
    y: (point.y * height / 100 - y) / area.height * 100,
  } : point
  const fromSelection = (selection: Selection) => {
    if (!bounds) return selection
    const r = selection.rect
    return transformSelection(selection, {
      x: (x + r.x * area.width / 100) / width * 100,
      y: (y + r.y * area.height / 100) / height * 100,
      width: r.width * area.width / width,
      height: r.height * area.height / height,
    })
  }
  const toSelection = (selection: Selection) => bounds ? transformSelection(selection, {
    ...toPoint(selection.rect),
    width: selection.rect.width * width / area.width,
    height: selection.rect.height * height / area.height,
  }) : selection
  return { svg, bounds, toPoint, fromSelection, toSelection }
}
