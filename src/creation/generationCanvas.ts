import { MAX_DOCUMENT_PIXELS } from '../document/documentGeometry'
import type { SelectionRect } from '../canvas/selectionGeometry'
import type { ImageOverrides } from './chatImageParameters'
import type { ImageAttachment } from './ImageGeneration'

export type GenerationCanvas = {
  width: number
  height: number
  slots: SelectionRect[]
  attachment?: ImageAttachment
  overrides?: ImageOverrides
}

export function createGenerationCanvas(size: string, ratio: string, quantity: string, attachment?: ImageAttachment): GenerationCanvas {
  const count = Math.min(8, Math.max(1, Number.parseInt(quantity, 10) || 1))
  const columns = Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / columns)
  const dimensions = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(size)
  const parts = /^(\d+):(\d+)$/.exec(ratio)
  const aspect = parts && Number(parts[1]) > 0 && Number(parts[2]) > 0 ? Number(parts[1]) / Number(parts[2]) : 1
  const imageWidth = Math.max(1, dimensions ? Number(dimensions[1]) : Math.min(1024, 1024 * aspect))
  const imageHeight = Math.max(1, dimensions ? Number(dimensions[2]) : Math.min(1024, 1024 / aspect))
  // Fit the sheet to the document budget while preserving each source at its returned resolution.
  const scale = Math.min(1, 16384 / (columns * imageWidth), 16384 / (rows * imageHeight),
    Math.sqrt(MAX_DOCUMENT_PIXELS / (columns * rows * imageWidth * imageHeight)))
  const cellWidth = Math.max(1, Math.floor(imageWidth * scale))
  const cellHeight = Math.max(1, Math.floor(imageHeight * scale))
  return {
    width: columns * cellWidth,
    height: rows * cellHeight,
    slots: Array.from({ length: count }, (_, index) => ({
      x: index % columns * 100 / columns,
      y: Math.floor(index / columns) * 100 / rows,
      width: 100 / columns,
      height: 100 / rows,
    })),
    attachment,
  }
}
