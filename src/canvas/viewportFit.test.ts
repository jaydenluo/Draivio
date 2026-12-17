import { describe, expect, it } from 'vitest'
import { fitViewportZoom } from './viewportFit'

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
