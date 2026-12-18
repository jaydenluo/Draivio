import { describe, expect, it } from 'vitest'
import { fitCanvasArea, fitViewportZoom } from './viewportFit'

describe('fitViewportZoom', () => {
  it('fits a tall document using the viewport height and margins', () => {
    expect(fitViewportZoom({ documentWidth: 500, documentHeight: 625, canvasWidth: 620, canvasHeight: 492 })).toBeCloseTo(73.6)
  })

  it('does not reduce a document that already fits at 100 percent', () => {
    expect(fitViewportZoom({ documentWidth: 500, documentHeight: 625, canvasWidth: 1000, canvasHeight: 900 })).toBe(100)
  })

  it('keeps the zoom positive when there is almost no usable viewport space', () => {
    expect(fitViewportZoom({ documentWidth: 4000, documentHeight: 4000, canvasWidth: 32, canvasHeight: 32 })).toBe(0.1)
  })
})

describe('fitCanvasArea', () => {
  const input = { documentWidth: 500, documentHeight: 625, canvasWidth: 900, canvasHeight: 600 }
  const area = { left: 20, top: 18, right: 900, bottom: 560 }
  it('leaves space for the rulers and the bottom controls even without a panel', () => {
    expect(fitCanvasArea(input, area)).toEqual({ zoom: 81.6, x: 10, y: -11 })
  })
  it('uses the area above or below a floating panel depending on its position', () => {
    const below = fitCanvasArea(input, area, { left: 100, right: 800, top: 400, bottom: 540 })
    expect(below.y).toBe(-91)
    expect(below.zoom).toBeCloseTo(56)
    const above = fitCanvasArea(input, area, { left: 100, right: 800, top: 20, bottom: 160 })
    expect(above.y).toBe(60)
    expect(above.zoom).toBeCloseTo(58.88)
  })
  it('fits beside a tall panel and ignores a panel outside the viewport', () => {
    const panel = { left: 20, right: 440, top: 25, bottom: 520 }
    expect(fitCanvasArea(input, area, panel)).toEqual({ zoom: 81.6, x: 220, y: -11 })
    expect(fitCanvasArea(input, area, { ...panel, left: 901, right: 1200 })).toEqual(fitCanvasArea(input, area))
  })
})
