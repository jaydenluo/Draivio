import { expect, it } from 'vitest'
import { initialEditorState, type Layer } from '../state/editor'
import { layerWorldPixelMatrix } from '../canvas/layerWorldMatrix'
import { upscaleGeometry } from './upscaleGeometry'

it('scales nested layer placement once and preserves mask and drawing coordinates', () => {
  const original = initialEditorState.layers[0]
  const root: Layer = { ...original, id: 'group', source: undefined, kind: 'group', children: [original.id] }
  const child: Layer = {
    ...original, groupId: root.id, contentWidth: 150, contentHeight: 200,
    transform: { kind: 'transform', rect: { x: 11, y: 17, width: 25, height: 30 }, rotation: 30, flipX: false, flipY: false },
  }
  const state = { ...initialEditorState, layers: [root, child] }
  const result = upscaleGeometry(state, 1000, 1875)
  const before = layerWorldPixelMatrix(state.layers, child.id, 500, 625)
  const after = layerWorldPixelMatrix(result.layers, child.id, 1000, 1875)
  after.forEach((value, index) => expect(value).toBeCloseTo(before[index] * (index % 2 === 0 ? 2 : 3)))
  expect(result.layers[1]).toMatchObject({ id: child.id, groupId: root.id, contentWidth: 150, contentHeight: 200 })
})
