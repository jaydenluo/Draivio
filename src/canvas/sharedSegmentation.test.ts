import { beforeEach, expect, it, vi } from 'vitest'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { requestSegmentation } from '../ai/vision/targetResolver'
import { selectObjectWithSam2, selectSubjectWithSharedModel } from './sharedSegmentation'

vi.mock('@tauri-apps/api/core', () => ({ isTauri: vi.fn(), invoke: vi.fn() }))
vi.mock('../ai/vision/targetResolver', async importOriginal => ({
  ...await importOriginal<typeof import('../ai/vision/targetResolver')>(), requestSegmentation: vi.fn(),
}))
const request = vi.mocked(requestSegmentation)

beforeEach(() => {
  localStorage.clear()
  vi.mocked(isTauri).mockReturnValue(false)
  request.mockReset()
  request.mockResolvedValue({ width: 2, height: 1, candidates: [{ id: 'subject', label: '主体', confidence: 1, alpha: new Uint8Array([0, 255]) }] })
})

it('uses the shared local U2Netp service by default', async () => {
  const selection = await selectSubjectWithSharedModel('data:image/png;base64,test')
  expect(request).toHaveBeenCalledWith(expect.objectContaining({ endpoint: 'http://127.0.0.1:8766/segment', model: 'u2netp', target: 'subject' }))
  expect(selection.path.type).toBe('raster')
})

it('follows the cutout model choice for subject selection', async () => {
  localStorage.setItem('draivio-segmentation-model-v1', 'u2net')
  await selectSubjectWithSharedModel('data:image/png;base64,test')
  expect(request).toHaveBeenCalledWith(expect.objectContaining({ model: 'u2net' }))
})

it('routes desktop subject selection to IPC with the shared model', async () => {
  vi.mocked(isTauri).mockReturnValue(true)
  localStorage.setItem('draivio-segmentation-model-v1', 'u2net')
  await selectSubjectWithSharedModel('data:image/png;base64,test')
  expect(request).toHaveBeenCalledWith(expect.objectContaining({ endpoint: 'native://segment', model: 'u2net' }))
})


it.each([{ prompt: [.3, .5] }, { prompt: [.1, .2, .8, .9] }])('uses the SAM 2 prompt through desktop IPC', async ({ prompt }) => {
  vi.mocked(isTauri).mockReturnValue(true)
  vi.mocked(invoke).mockResolvedValue({
    model: 'sam2-onnx', width: 2, height: 1,
    candidates: [{ id: 'subject', label: '主体', confidence: .5, alpha: [0, 255] }],
  })
  const image = 'data:image/png;base64,test'
  expect((await selectObjectWithSam2(image, prompt)).path.type).toBe('raster')
  expect(invoke).toHaveBeenLastCalledWith('image_segment', { model: 'sam2', image, prompt })
})
