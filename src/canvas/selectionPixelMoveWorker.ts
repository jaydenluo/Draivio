import { splitSelectedPixels } from './selectionPixelMove'
import type { Selection } from './selectionGeometry'
import type { PixelImage } from './rasterTools'

self.onmessage = ({ data }: MessageEvent<{ image: PixelImage; selection: Selection }>) => {
  try {
    const parts = splitSelectedPixels(data.image, data.selection)
    self.postMessage({ parts }, { transfer: [parts.remaining.data.buffer, parts.lifted.data.buffer] })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : '无法分离选区像素' })
  }
}
