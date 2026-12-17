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
