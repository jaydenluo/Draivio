import type { PixelImage } from './rasterTools'
import type { Selection } from './selectionGeometry'
import { splitSelectedPixels } from './selectionPixelMove'

export async function prepareSelectedPixels(image: PixelImage, selection: Selection, signal: AbortSignal): Promise<ReturnType<typeof splitSelectedPixels>> {
  signal.throwIfAborted()
  if (typeof Worker === 'undefined') return splitSelectedPixels(image, selection)
  let worker: Worker
  try { worker = new Worker(new URL('./selectionPixelMoveWorker.ts', import.meta.url), { type: 'module' }) }
  catch { return splitSelectedPixels(image, selection) }
  return new Promise((resolve, reject) => {
    const close = () => { signal.removeEventListener('abort', abort); worker.terminate() }
    const abort = () => { close(); reject(signal.reason) }
    worker.onmessage = ({ data }: MessageEvent<{ parts: ReturnType<typeof splitSelectedPixels> } | { error: string }>) => {
      close()
      if ('error' in data) reject(new Error(data.error))
      else resolve(data.parts)
    }
    worker.onerror = () => { close(); reject(new Error('选区像素处理失败，请重试')) }
    signal.addEventListener('abort', abort, { once: true })
    try { worker.postMessage({ image, selection }, [image.data.buffer]) }
    catch (error) { close(); reject(error) }
  })
}
