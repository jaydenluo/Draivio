export const MIN_CANVAS_ZOOM = 0.1
export const MAX_CANVAS_ZOOM = 400

type ViewportFitInput = {
  documentWidth: number
  documentHeight: number
  canvasWidth: number
  canvasHeight: number
  horizontalMargin?: number
  verticalMargin?: number
}

/** Calculates a display zoom without changing the document's pixel dimensions. */
export function fitViewportZoom({ documentWidth, documentHeight, canvasWidth, canvasHeight, horizontalMargin = 32, verticalMargin = 32 }: ViewportFitInput): number {
  if (![documentWidth, documentHeight, canvasWidth, canvasHeight].every(Number.isFinite) || documentWidth <= 0 || documentHeight <= 0) return MIN_CANVAS_ZOOM
  const availableWidth = Math.max(1, canvasWidth - horizontalMargin)
  const availableHeight = Math.max(1, canvasHeight - verticalMargin)
  return Math.min(100, Math.max(MIN_CANVAS_ZOOM, Math.min(availableWidth / documentWidth, availableHeight / documentHeight) * 100))
}

type Area = Pick<DOMRectReadOnly, 'left' | 'top' | 'right' | 'bottom'>

/** Choose the largest unobstructed fit, including when the composer has been dragged. */
export function fitCanvasArea(input: ViewportFitInput, area: Area, panel?: Area) {
  const fit = ({ left, top, right, bottom }: Area) => ({
    zoom: fitViewportZoom({ ...input, canvasWidth: right - left, canvasHeight: bottom - top }),
    x: (left + right - input.canvasWidth) / 2,
    y: (top + bottom - input.canvasHeight) / 2,
  })
  if (!panel || panel.bottom <= area.top || panel.top >= area.bottom ||
      panel.right <= area.left || panel.left >= area.right) return fit(area)
  const candidates = [
    { ...area, bottom: panel.top },
    { ...area, top: panel.bottom },
    { ...area, right: panel.left },
    { ...area, left: panel.right },
  ].filter(rect => rect.right - rect.left > 32 && rect.bottom - rect.top > 32)
  if (!candidates.length) return fit(area)
  return candidates.map(fit).reduce((best, next) => next.zoom > best.zoom ? next : best)
}
