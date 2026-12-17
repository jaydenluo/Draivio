import { invokeCommand } from '../lib/native'
import { isTauri } from '@tauri-apps/api/core'
import { parseSegmentation, requestSegmentation } from '../ai/vision/targetResolver'
import { isSegmentationModel, type SegmentationModel } from '../models/modelCatalog'
import { maskSelection } from '../ai/tools/selectionTools'
import type { Selection } from './selectionGeometry'

export const LOCAL_SEGMENTATION_ENDPOINT = 'http://127.0.0.1:8766/segment'
export const NATIVE_SEGMENTATION_ENDPOINT = 'native://segment'
export const SEGMENTATION_MODEL_STORAGE_KEY = 'draivio-segmentation-model-v1'

export function storedSegmentationModel(): SegmentationModel | undefined {
  try {
    const model = localStorage.getItem(SEGMENTATION_MODEL_STORAGE_KEY)
    if (isSegmentationModel(model)) return model
  } catch {
    return undefined
  }
}

export function segmentationEndpoint() {
  return isTauri() ? NATIVE_SEGMENTATION_ENDPOINT : LOCAL_SEGMENTATION_ENDPOINT
}

/** Shared local segmentation entry point for subject selection and cutout. */
export async function selectSubjectWithSharedModel(image: string, signal?: AbortSignal): Promise<Selection> {
  const model = storedSegmentationModel() ?? 'u2netp'
  const result = await requestSegmentation({
    endpoint: segmentationEndpoint(),
    model,
    image,
    target: 'subject',
    signal,
  })
  if (result.candidates.length !== 1) throw new Error('分割服务返回了多个主体，请使用语义目标与蒙版明确选择')
  return maskSelection(result.candidates[0].alpha, result.width, result.height)
}

export async function selectObjectWithSam2(image: string, prompt: readonly number[], signal?: AbortSignal): Promise<Selection> {
  if (!isTauri()) throw new Error('SAM 2 对象选择需要桌面版')
  signal?.throwIfAborted()
  const data = await invokeCommand<{ model?: string }>('image_segment', { image, model: 'sam2', prompt })
  signal?.throwIfAborted()
  if (data?.model !== 'sam2-onnx') throw new Error('本机分割进程返回了错误的模型')
  const result = parseSegmentation(data)
  return maskSelection(result.candidates[0].alpha, result.width, result.height)
}
