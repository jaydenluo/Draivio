import type { EditorState, Layer } from '../../state/editor'
import type { PixelImage } from '../../canvas/rasterTools'
import { decodePixels, encodePixels } from '../maskedEdit/workflow'
import { dimensionError } from '../../document/documentGeometry'
import { upscaleGeometry } from '../../document/upscaleGeometry'
import { layerWriteIsLocked } from '../../state/layerHierarchy'

export async function upscaleDocument(
  state: EditorState,
  size: { width: number; height: number },
  upscalePixels: (image: PixelImage, width: number, height: number) => PixelImage | Promise<PixelImage>,
  options: { signal?: AbortSignal; onLayerProgress?: (completed: number, total: number) => void },
) {
  if (state.rasterPreviewOnly || state.colorModel === 'cmyk') throw new Error('整图超分需要可编辑的 RGB 文档')
  if (layerWriteIsLocked(state, { type: 'resize-document', ...size, mode: 'image' })) throw new Error('请先解锁文档中的图层，再执行整图超分')
  const geometry = upscaleGeometry(state, size.width, size.height)
  const smartSources = { ...state.smartObjectSources }
  const smartIds = new Set<string>()
  const checkLayer = (layer: Layer) => {
    if (layer.rasterRef || layer.highPrecision || layer.rawSource) throw new Error(`图层「${layer.name}」需要原精度或区域像素，当前无法整图超分`)
    if (!layer.smartObject || smartIds.has(layer.smartObject.sourceId)) return
    const source = smartSources[layer.smartObject.sourceId]
    if (!source) throw new Error(`图层「${layer.name}」的智能对象源缺失`)
    smartIds.add(source.id)
    source.document?.layers.forEach(checkLayer)
  }
  state.layers.forEach(checkLayer)

  const scaleX = size.width / state.documentWidth
  const scaleY = size.height / state.documentHeight
  const isRaster = (source?: string) => !!source && source !== 'fixture'
  const layerHasPixels = (layer: Layer) => !layer.smartObject && !layer.children && isRaster(layer.source)
  const total = geometry.layers.filter(layerHasPixels).length + [...smartIds].reduce((count, id) => {
    const source = smartSources[id]
    return count + (source.document ? source.document.layers.filter(layerHasPixels).length : Number(isRaster(source.source)))
  }, 0)
  let completed = 0
  let encodedBytes = 0
  const resized = new Map<string, string>()
  const restoreSource = async (source: string) => {
    options.signal?.throwIfAborted()
    options.onLayerProgress?.(completed, total)
    let result = resized.get(source)
    if (result === undefined) {
      const original = await decodePixels(source)
      options.signal?.throwIfAborted()
      const width = Math.max(1, Math.round(original.width * scaleX))
      const height = Math.max(1, Math.round(original.height * scaleY))
      const error = dimensionError(width, height)
      if (error) throw new Error(error)
      const pixels = await upscalePixels(original, width, height)
      options.signal?.throwIfAborted()
      result = encodePixels(pixels)
      if (!result.startsWith('data:image/png;base64,')) throw new Error('无法编码超分图层')
      encodedBytes += result.length
      if (encodedBytes > 128 * 1024 * 1024) throw new Error('整图超分的图层数据超过内存预算，请降低输出尺寸')
      resized.set(source, result)
    }
    options.onLayerProgress?.(++completed, total)
    return result
  }
  const restoreLayers = async (layers: Layer[]) => {
    const updated: Layer[] = []
    for (const layer of layers) {
      if (!layerHasPixels(layer)) { updated.push(layer); continue }
      const source = await restoreSource(layer.source!)
      updated.push({ ...layer, source, thumbnail: source })
    }
    return updated
  }

  const layers = await restoreLayers(geometry.layers)
  for (const id of smartIds) {
    const source = smartSources[id]
    if (source.document) {
      smartSources[id] = { ...source, revision: source.revision + 1, document: { ...source.document, layers: await restoreLayers(source.document.layers) } }
    } else if (isRaster(source.source)) {
      smartSources[id] = { ...source, revision: source.revision + 1, source: await restoreSource(source.source!) }
    }
  }
  options.signal?.throwIfAborted()
  return { ...geometry, layers, smartObjectSources: smartSources }
}
