import { initializeCanvas, readPsd, writePsd, type BlendMode as PsdBlend, type Layer as PsdLayer, type PixelData } from 'ag-psd'
import { imageToPng } from '../canvas/rasterTools'
import { defaultProfile, makeProfile } from '../color/iccPipeline'
import { embedProfile } from '../color/iccEmbedding'
import { resolveBlendMode } from '../render/blendModes'
import type { EditorState, Layer } from '../state/editor'
import { layerParentId } from '../state/layerHierarchy'
import { createDocumentSession } from './documentWorkspace'
import { dimensionError } from './documentGeometry'

export const MAX_PSD_BYTES = 64 * 1024 * 1024
const MAX_PSD_LAYER_PIXELS = 16_777_216
const MAX_PSD_LAYERS = 256
const MAX_PSD_DEPTH = 24
const PSD_RGB_COLOR_MODE = 3

initializeCanvas((width, height) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}, (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4), colorSpace: 'srgb' }))

function checkSize(width: number, height: number) {
  const error = dimensionError(width, height)
  if (error) throw new Error(error)
  if (width * height > MAX_PSD_LAYER_PIXELS) throw new Error('PSD 画布超过 1677 万像素处理上限')
}

export async function readLayeredPsd(
  bytes: ArrayBuffer,
  filename: string,
  encode = (pixels: PixelData) => imageToPng({ ...pixels, data: new Uint8ClampedArray(pixels.data) }),
) {
  if (bytes.byteLength < 26 || bytes.byteLength > MAX_PSD_BYTES) throw new Error('PSD 文件不完整或超过 64 MiB')
  const header = new DataView(bytes)
  if (header.getUint32(0) !== 0x38425053 || header.getUint16(4) !== 1) throw new Error('请选择有效的 PSD 文件')
  if (header.getUint16(22) !== 8 || header.getUint16(24) !== PSD_RGB_COLOR_MODE) throw new Error('首版支持 8 位 RGB PSD')
  const width = header.getUint32(18), height = header.getUint32(14)
  checkSize(width, height)

  const options = { useImageData: true, skipThumbnail: true, skipLinkedFilesData: true, throwForMissingFeatures: true, totalMemoryLimit: 192 * 1024 * 1024, imageResourcesWhitelist: ['iccProfile'] as const }
  let psd
  try {
    psd = readPsd(bytes, { ...options, imageResourcesWhitelist: [...options.imageResourcesWhitelist], skipCompositeImageData: true })
    if (!psd.children?.length) psd = readPsd(bytes, { ...options, imageResourcesWhitelist: [...options.imageResourcesWhitelist], skipLayerImageData: true })
  } catch (cause) {
    throw new Error('PSD 无法解码，文件可能损坏或超出处理预算', { cause })
  }
  const icc = psd.imageResources?.iccProfile
  const profile = icc?.length ? makeProfile('custom', icc) : undefined
  const toSource = async (pixels: PixelData) => {
    checkSize(pixels.width, pixels.height)
    if (!profile) return encode(pixels)
    const png = encode(pixels)
    const bytes = Uint8Array.from(atob(png.split(',')[1]), char => char.charCodeAt(0))
    const embedded = await embedProfile(bytes, profile, 'png')
    let binary = ''
    for (let index = 0; index < embedded.length; index += 8192) binary += String.fromCharCode(...embedded.subarray(index, index + 8192))
    return `data:image/png;base64,${btoa(binary)}`
  }

  const layers: Layer[] = []
  let decodedPixels = 0
  async function append(siblings: PsdLayer[], parent?: Layer, depth = 0) {
    if (depth > MAX_PSD_DEPTH) throw new Error('PSD 分组嵌套过深')
    const groupLayers: Layer[] = []
    const topFirst = [...siblings].reverse()
    for (const entry of topFirst) {
      if (layers.length >= MAX_PSD_LAYERS) throw new Error('PSD 超过 256 个图层')
      if (entry.artboard || entry.adjustment || entry.vectorMask || entry.mask && !entry.mask.disabled || entry.realMask && !entry.realMask.disabled || entry.effects && !entry.effects.disabled || (entry.fillOpacity ?? 1) !== 1) {
        throw new Error(`首版无法还原图层「${entry.name ?? '未命名'}」的画板、调整、蒙版、图层样式或填充不透明度`)
      }
      if (entry.blendMode === 'pass through' && ((entry.opacity ?? 1) !== 1 || entry.children?.some(child => child.blendMode && !['normal', 'pass through'].includes(child.blendMode)))) {
        throw new Error(`首版无法还原分组「${entry.name ?? '未命名'}」的穿透混合，请在 Photoshop 改为普通混合分组后再打开`)
      }
      const layer: Layer = {
        id: crypto.randomUUID(), name: (entry.name || '未命名图层').slice(0, 100), className: 'layer-art',
        kind: entry.children ? 'group' : 'image', groupId: parent?.id, visible: !entry.hidden,
        locked: !!entry.protected?.composite, opacity: (entry.opacity ?? 1) * 100,
        blendMode: resolveBlendMode(entry.blendMode === 'pass through' ? 'normal' : (entry.blendMode ?? 'normal').replaceAll(' ', '-')),
      }
      groupLayers.push(layer)
      layers.push(layer)
      if (entry.children) {
        layer.children = []
        layer.collapsed = entry.opened === false
        await append(entry.children, layer, depth + 1)
      } else if (entry.imageData) {
        const pixels = entry.imageData
        decodedPixels += pixels.width * pixels.height
        if (decodedPixels > 32 * 1024 * 1024) throw new Error('PSD 图层像素超过处理预算')
        layer.source = await toSource(pixels)
        layer.contentWidth = pixels.width
        layer.contentHeight = pixels.height
        layer.transform = {
          kind: 'transform', rotation: 0, flipX: false, flipY: false,
          rect: { x: (entry.left ?? 0) * 100 / width, y: (entry.top ?? 0) * 100 / height, width: pixels.width * 100 / width, height: pixels.height * 100 / height },
        }
      } else if (entry.text || entry.placedLayer || entry.vectorFill) {
        throw new Error(`图层「${layer.name}」缺少可用的像素预览`)
      }
    }
    let base: Layer | undefined
    for (let index = groupLayers.length - 1; index >= 0; index--) {
      const layer = groupLayers[index]
      if (!topFirst[index].clipping) base = layer
      else {
        if (!base || base.children || layer.children) throw new Error('PSD 含有当前无法还原的剪贴分组')
        layer.clipBaseId = base.id
      }
    }
    if (parent) parent.children = groupLayers.map(layer => layer.id)
  }
  if (psd.children?.length) await append(psd.children)
  else if (psd.imageData) await append([{ name: '背景', imageData: psd.imageData }])
  else throw new Error('PSD 没有可用的图层或合成画面')

  const session = createDocumentSession(filename.replace(/\.psd$/i, '').slice(0, 100) || '未命名 PSD', { width, height })
  const selectedLayerId = (layers.find(layer => !layer.children && layer.visible) ?? layers[0]).id
  session.state = {
    ...session.state, layers, selectedLayerId, selectedLayerIds: [selectedLayerId],
    artboards: session.state.artboards.map(board => ({ ...board, layerIds: layers.map(layer => layer.id) })),
  }
  return session
}

type PsdRasterizer = (state: EditorState, layer?: Layer) => Promise<PixelData>

export async function writeLayeredPsd(state: EditorState, rasterize: PsdRasterizer): Promise<ArrayBuffer> {
  const { documentWidth: width, documentHeight: height } = state
  checkSize(width, height)
  if (state.colorModel === 'cmyk' || state.artboards.length > 1) throw new Error('分层 PSD 导出支持单画板 RGB 文档')
  if (state.layers.length >= MAX_PSD_LAYERS) throw new Error('PSD 导出超过图层数量上限')
  if (state.layers.some(layer => layer.kind === 'adjustment' || layer.maskedCompositeSourceIds?.length || layer.repairSourceIds?.length || (layer.children && (layer.adjustments || layer.effects?.items.some(effect => effect.enabled) || state.layerMasks[layer.id]?.applied)))) {
    throw new Error('请先栅格化独立调整图层、带效果的分组或跨图层合成，再导出分层 PSD')
  }

  const parents = new Map<string | undefined, Layer[]>()
  for (const layer of state.layers) {
    const parent = layerParentId(state.layers, layer.id)
    const siblings = parents.get(parent) ?? []
    siblings.push(layer)
    parents.set(parent, siblings)
  }
  let retainedPixels = 0
  async function build(parent?: string, depth = 0): Promise<PsdLayer[]> {
    if (depth > MAX_PSD_DEPTH) throw new Error('PSD 分组嵌套过深')
    const output: PsdLayer[] = []
    for (const layer of [...(parents.get(parent) ?? [])].reverse()) {
      const blendMode = resolveBlendMode(layer.blendMode).replaceAll('-', ' ') as PsdBlend
      const properties = { name: layer.name, hidden: !layer.visible, opacity: layer.opacity / 100, blendMode, clipping: !!layer.clipBaseId, protected: layer.locked ? { composite: true } : undefined }
      if (layer.children || layer.kind === 'group') {
        output.push({ ...properties, opened: !layer.collapsed, children: await build(layer.id, depth + 1) })
      } else {
        const bitmap = trimTransparent(await rasterize(state, layer))
        retainedPixels += (bitmap.imageData?.width ?? 0) * (bitmap.imageData?.height ?? 0)
        if (retainedPixels * 4 > MAX_PSD_BYTES) throw new Error('PSD 图层像素超过导出预算')
        output.push({ ...properties, ...bitmap })
      }
    }
    return output
  }
  const children = await build()
  if (state.documentBackground !== 'transparent') {
    const imageData = await rasterize({ ...state, layers: [] })
    children.unshift({ name: '文档背景', imageData, protected: { composite: true } })
  }
  const imageData = await rasterize(state)
  const bytes = writePsd({ width, height, children, imageData, imageResources: { iccProfile: defaultProfile().bytes } }, { noBackground: true })
  if (bytes.byteLength > MAX_PSD_BYTES) throw new Error('导出的 PSD 文件超过 64 MiB')
  return bytes
}

function trimTransparent(pixels: PixelData): Partial<PsdLayer> {
  const { width, height, data } = pixels
  let left = width, right = 0, top = height, bottom = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!data[(y * width + x) * 4 + 3]) continue
    left = Math.min(left, x); right = Math.max(right, x + 1)
    top = Math.min(top, y); bottom = Math.max(bottom, y + 1)
  }
  if (left >= right) return {}
  if (left === 0 && right === width && top === 0 && bottom === height) return { imageData: pixels }
  const croppedWidth = right - left
  const cropped = new Uint8ClampedArray(croppedWidth * (bottom - top) * 4)
  for (let y = top; y < bottom; y++) {
    cropped.set(data.subarray((y * width + left) * 4, (y * width + right) * 4), (y - top) * croppedWidth * 4)
  }
  return { left, top, imageData: { width: croppedWidth, height: bottom - top, data: cropped } }
}
