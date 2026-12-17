import type { EditorState } from '../state/editor'
import { layerParentId, layerSubtreeIds } from '../state/layerHierarchy'
import { invertMatrix, layerMatrix, type AffineMatrix } from '../canvas/layerCoordinates'
import { layerWorldPixelMatrix } from '../canvas/layerWorldMatrix'
import { dimensionError } from './documentGeometry'

export function upscaleGeometry(state: EditorState, width: number, height: number) {
  const error = dimensionError(width, height)
  if (error) throw new Error(error)
  const scaleX = width / state.documentWidth
  const scaleY = height / state.documentHeight
  const canvas = { width: state.documentWidth, height: state.documentHeight }
  const bases = new Map<string, typeof canvas>()
  const artboards = state.artboards.map(board => {
    const active = board.id === state.activeArtboardId || state.artboards.length === 1
    const original = active ? canvas : board
    for (const id of board.layerIds) {
      for (const child of layerSubtreeIds(state.layers, id)) bases.set(child, original)
    }
    const next = {
      ...board, x: board.x * scaleX, y: board.y * scaleY,
      width: active ? width : Math.max(1, Math.round(board.width * scaleX)),
      height: active ? height : Math.max(1, Math.round(board.height * scaleY)),
    }
    const problem = dimensionError(next.width, next.height)
    if (problem) throw new Error(`画板「${board.name}」：${problem}`)
    return next
  })
  const layers = state.layers.map(layer => {
    const basis = bases.get(layer.id) ?? canvas
    const nextWidth = Math.max(1, Math.round(basis.width * scaleX))
    const nextHeight = Math.max(1, Math.round(basis.height * scaleY))
    const contentWidth = layer.contentWidth ?? basis.width
    const contentHeight = layer.contentHeight ?? basis.height
    if (layer.repairCoverage) throw new Error(`图层「${layer.name}」包含依赖原画布坐标的修复区域，当前无法整图超分`)

    // Preserve each group's local coordinate system and scale only at its root.
    const parent = layerParentId(state.layers, layer.id)
    if (!parent && !layer.documentSpace && (!layer.transform?.rotation || nextWidth / basis.width === nextHeight / basis.height)) {
      return { ...layer, contentWidth, contentHeight }
    }
    let matrix: AffineMatrix
    if (layer.documentSpace) {
      matrix = invertMatrix(layerWorldPixelMatrix(state.layers, layer.id, basis.width, basis.height))
    } else {
      const [a, b, c, d, x, y] = layer.transform ? layerMatrix(layer.transform, basis.width, basis.height) : [1, 0, 0, 1, 0, 0]
      matrix = [a * basis.width / contentWidth, b * basis.height / contentWidth, c * basis.width / contentHeight, d * basis.height / contentHeight, x * basis.width / 100, y * basis.height / 100]
    }
    const [a, b, c, d, x, y] = matrix
    const xScale = parent ? 1 : nextWidth / basis.width
    const yScale = parent ? 1 : nextHeight / basis.height
    const affine: AffineMatrix = [
      a * xScale, b * yScale * nextWidth / nextHeight, c * xScale * nextHeight / nextWidth, d * yScale,
      x * xScale * 100 / nextWidth, y * yScale * 100 / nextHeight,
    ]
    return {
      ...layer, contentWidth, contentHeight, documentSpace: false,
      transform: { kind: 'transform' as const, rect: { x: 0, y: 0, width: contentWidth * 100 / nextWidth, height: contentHeight * 100 / nextHeight }, rotation: 0, flipX: false, flipY: false, affine },
    }
  })
  const { grid, guides } = state.guideSettings
  const guideSettings = {
    ...state.guideSettings,
    guides: guides.map(guide => ({ ...guide, position: guide.position * (guide.axis === 'x' ? scaleX : scaleY) })),
    grid: { ...grid, spacingX: grid.spacingX * scaleX, spacingY: grid.spacingY * scaleY, originX: grid.originX * scaleX, originY: grid.originY * scaleY },
  }
  return { documentWidth: width, documentHeight: height, artboards, layers, guideSettings }
}
