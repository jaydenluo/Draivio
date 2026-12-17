import { describe, expect, test } from 'vitest'
import { applySubjectAlpha, removeBackground, resizePixels, upscalePixels } from './enhancement'

describe('image enhancement operations', () => {
  test('uses distinct interpolation kernels for the same output size', () => {
    const image = { width: 4, height: 1, data: Uint8ClampedArray.from([0, 50, 210, 255].flatMap(value => [value, value, value, 255])) }
    const outputs = (['nearest', 'bilinear', 'bicubic', 'lanczos'] as const).map(method => {
      const result = resizePixels(image, 8, 2, method)
      expect(result).toMatchObject({ width: 8, height: 2 })
      return result.data
    })
    expect(new Set(outputs.map(data => data.join(','))).size).toBe(4)
    expect(outputs[1][3 * 4]).toBe(90)
  })

  test.each(['bilinear', 'bicubic', 'lanczos'] as const)('keeps transparent colors from bleeding with %s', method => {
    const image = { width: 2, height: 1, data: Uint8ClampedArray.of(255, 0, 0, 255, 0, 0, 255, 0) }
    const result = resizePixels(image, 4, 1, method)
    expect([...result.data.slice(4, 7)]).toEqual([255, 0, 0])
    expect(result.data[7]).toBeGreaterThan(0)
    expect(result.data[7]).toBeLessThan(255)
  })
  test('combines a subject mask with existing transparency', () => {
    const data = new Uint8ClampedArray([10, 20, 30, 128, 40, 50, 60, 255])
    const image = { width: 2, height: 1, data }
    expect([...applySubjectAlpha(image, Uint8Array.of(128, 0)).data]).toEqual([10, 20, 30, 64, 40, 50, 60, 0])
    expect(data[3]).toBe(128)
    expect(() => applySubjectAlpha(image, Uint8Array.of(255))).toThrow('主体蒙版尺寸与图像不匹配')
  })
  test('removes corner-connected background while preserving the subject', () => {
    const data = new Uint8ClampedArray(Array.from({ length: 9 }, (_, index) => index === 4 ? [255, 0, 0, 255] : [255, 255, 255, 255]).flat())
    const result = removeBackground({ width: 3, height: 3, data }, 8)
    expect(result.data[3]).toBe(0)
    expect(result.data[4 * 4 + 3]).toBe(255)
  })

  test('upscales pixels by an integer factor', () => {
    const result = upscalePixels({ width: 2, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]) }, 2)
    expect(result).toMatchObject({ width: 4, height: 2 })
    expect([...result.data.slice(0, 8)]).toEqual([255, 0, 0, 255, 255, 0, 0, 255])
  })

  test('resizes pixels to an explicit target resolution', () => {
    const result = resizePixels({ width: 2, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]) }, 3, 2)
    expect(result).toMatchObject({ width: 3, height: 2 })
    expect([...result.data.slice(0, 12)]).toEqual([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255])
  })
})
