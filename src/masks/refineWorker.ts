import { refineMaskAlpha } from './refineMask'

type WorkerScope = { onmessage: (event: MessageEvent) => void; postMessage: (value: unknown, transfer?: Transferable[]) => void }
const workerScope = self as unknown as WorkerScope
workerScope.onmessage = (event: MessageEvent<{ input: Uint8Array; width: number; height: number; params: Parameters<typeof refineMaskAlpha>[3]; source?: Uint8ClampedArray }>) => {
  const { input, width, height, params, source } = event.data
  const result = refineMaskAlpha(input, width, height, params, source)
  workerScope.postMessage(result, [result.buffer] as unknown as Transferable[])
}
