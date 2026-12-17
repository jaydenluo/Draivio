import { expect, test } from 'vitest'
import { resizeTransformRect } from './transformGeometry'
import type { SelectionRect } from './selectionGeometry'
import type { Layer } from '../state/editor'
import { multiplyPoint, type AffineMatrix } from './layerCoordinates'
import { layerWorldPixelMatrix } from './layerWorldMatrix'
import { inverseFrameRect, rasterFrameCanvasBounds, rasterFrameOuterMatrix, rasterFrameRect, rebaseTransformRect } from './rasterTransformFrame'

const rect = { x: 20, y: 20, width: 40, height: 50 }
const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

function oppositePoint(value: SelectionRect, handle: string, rotation: number, ratio: number) {
  const x = (handle.includes('w') ? 1 : handle.includes('e') ? -1 : 0) * value.width * ratio / 2
  const y = (handle.includes('n') ? 1 : handle.includes('s') ? -1 : 0) * value.height / 2
  const angle = rotation * Math.PI / 180
  return {
    x: (value.x + value.width / 2) * ratio + x * Math.cos(angle) - y * Math.sin(angle),
    y: value.y + value.height / 2 + x * Math.sin(angle) + y * Math.cos(angle),
  }
}

test.each([0, 30, 90, 180, 270])('all eight handles retain the opposite point at %s degrees on a nonsquare artboard', (rotation) => {
  for (const handle of handles) {
    const next = resizeTransformRect(rect, handle, { x: 8, y: -6 }, rotation, false)
    const before = oppositePoint(rect, handle, rotation, .8)
    const after = oppositePoint(next, handle, rotation, .8)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
    expect(next.width).toBeGreaterThan(0)
    expect(next.height).toBeGreaterThan(0)
  }
})

test('rotated Shift corners preserve both the ratio and opposite corner', () => {
  for (const handle of ['nw', 'ne', 'sw', 'se']) {
    const next = resizeTransformRect(rect, handle, { x: 12, y: 15 }, 35, true)
    expect(next.width / next.height).toBeCloseTo(rect.width / rect.height)
    const before = oppositePoint(rect, handle, 35, .8)
    const after = oppositePoint(next, handle, 35, .8)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  }
})

test('unrotated proportional enlargement stops at the artboard edge', () => {
  const next = resizeTransformRect(rect, 'se', { x: 200, y: 0 }, 0, true)
  expect(next.x).toBeCloseTo(20)
  expect(next.y).toBeCloseTo(20)
  expect(next.y + next.height).toBeCloseTo(100)
  expect(next.x + next.width).toBeLessThanOrEqual(100)
  expect(next.width / next.height).toBeCloseTo(rect.width / rect.height)
})

test('rotation uses the supplied artboard proportions', () => {
  const next = resizeTransformRect(rect, 'e', { x: 0, y: 10 }, 90, false, 2)
  expect(next.width).toBeCloseTo(45)
  expect(next.x).toBeCloseTo(17.5)
  expect(next.y).toBeCloseTo(25)
})

test('a fitted raster with an offset follows the full transform of its rotated and flipped parent', () => {
  const width = 500, height = 625
  const transform = { kind: 'transform' as const, rect, rotation: 25, flipX: true, flipY: false,
    affine: [1, .15, -.2, 1, 4, -8] as AffineMatrix }
  const base = { name: '测试图层', className: 'layer-art', opacity: 100, visible: true, blendMode: '正常' }
  const layer: Layer = { ...base, id: 'image', groupId: 'group', transform,
    contentWidth: 400, contentHeight: 480, rasterBounds: { x: -20, y: 80, width: 440, height: 320 }, sourceOffset: { x: 10, y: -5 } }
  const parent: Layer = { ...base, id: 'group', children: [layer.id],
    transform: { kind: 'transform', rect: { x: 6, y: -12, width: 85, height: 73 }, rotation: 45, flipX: false, flipY: true } }
  const layers = [parent, layer]
  const source = rasterFrameRect(layer, width, height, 2)
  // The 440 × 220 raster is vertically centered in its 440 × 320 SVG image box.
  const sourceCorners = [{ x: 20, y: 106 }, { x: 460, y: 106 }, { x: 20, y: 326 }, { x: 460, y: 326 }]
  const frame = rebaseTransformRect(transform, source, width, height)
  const bounds = rasterFrameCanvasBounds(frame, width, height, rasterFrameOuterMatrix(layers, layer.id, transform.affine, width, height))
  const world = layerWorldPixelMatrix(layers, layer.id, width, height)
  const corners = sourceCorners.map(point => multiplyPoint(world, point))
  expect(bounds.x).toBeCloseTo(Math.min(...corners.map(point => point.x)))
  expect(bounds.y).toBeCloseTo(Math.min(...corners.map(point => point.y)))
  expect(bounds.x + bounds.width).toBeCloseTo(Math.max(...corners.map(point => point.x)))
  expect(bounds.y + bounds.height).toBeCloseTo(Math.max(...corners.map(point => point.y)))
  const roundTrip = rebaseTransformRect(frame, inverseFrameRect(source), width, height)
  for (const key of ['x', 'y', 'width', 'height'] as const) expect(roundTrip.rect[key]).toBeCloseTo(transform.rect[key])
})
