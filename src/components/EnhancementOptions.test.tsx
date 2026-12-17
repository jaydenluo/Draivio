import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { EditorProvider, useEditor } from '../state/editor'
import { ToolOptionsBar } from './ToolOptionsBar'
import type { ComponentProps } from 'react'
import { modelApi } from '../models/modelApi'
import { initialModelState, MODEL_INSTALLATION_CHANGED } from '../models/modelManager'

afterEach(() => localStorage.removeItem('draivio-upscale-model'))

function Harness({ onManage, onRun }: { onManage: ComponentProps<typeof ToolOptionsBar>['onOpenModelManager']; onRun: ComponentProps<typeof ToolOptionsBar>['onRunEnhancement'] }) {
  const { dispatch } = useEditor()
  return <>
    <button onClick={() => dispatch({ type: 'select-tool', tool: 'cutout' })}>选择扣图</button>
    <button onClick={() => dispatch({ type: 'select-tool', tool: 'upscale' })}>选择超分</button>
    <ToolOptionsBar onOpenModelManager={onManage} onRunEnhancement={onRun} />
  </>
}

test('runs both enhancement tools from toolbar controls without opening an operation dialog', async () => {
  const onManage = vi.fn()
  const onRun = vi.fn()
  const installed = initialModelState()
  installed.u2netp.status = 'installed'
  vi.spyOn(modelApi, 'getState').mockResolvedValue(installed)
  render(<EditorProvider><Harness onManage={onManage} onRun={onRun} /></EditorProvider>)
  const toolbar = within(screen.getByRole('toolbar', { name: '工具选项' }))
  fireEvent.click(screen.getByRole('button', { name: '选择扣图' }))
  const cutoutControls = toolbar.getAllByRole('button')
  const modelTrigger = toolbar.getByRole('button', { name: '模型：基础扣图' })
  const manageModels = toolbar.getByRole('button', { name: '管理模型' })
  const runCutout = toolbar.getByRole('button', { name: '执行扣图' })
  expect(cutoutControls.slice(cutoutControls.indexOf(modelTrigger), cutoutControls.indexOf(modelTrigger) + 3))
    .toEqual([modelTrigger, manageModels, runCutout])
  fireEvent.click(toolbar.getByRole('button', { name: '模型：基础扣图' }))
  const cutoutModel = await screen.findByRole('menuitemradio', { name: /U2Netp ONNX/ })
  await waitFor(() => expect(cutoutModel).toBeEnabled())
  fireEvent.click(cutoutModel)
  expect(toolbar.queryByRole('textbox', { name: '本机分割服务' })).not.toBeInTheDocument()
  fireEvent.click(toolbar.getByRole('button', { name: '执行扣图' }))
  expect(onRun).toHaveBeenLastCalledWith({ kind: 'cutout', model: 'u2netp', endpoint: 'http://127.0.0.1:8766/segment' })

  fireEvent.click(screen.getByRole('button', { name: '选择超分' }))
  expect(toolbar.queryByRole('textbox', { name: '本机增强服务' })).not.toBeInTheDocument()
  const modelScales = within(toolbar.getByRole('group', { name: '放大倍数' }))
  expect(modelScales.getAllByRole('button').map(button => button.textContent)).toEqual(['2×', '4×'])
  fireEvent.click(toolbar.getByRole('button', { name: /模型：ESPCN/ }))
  fireEvent.click(screen.getByRole('menuitemradio', { name: '算法放大' }))
  const scaleOptions = within(toolbar.getByRole('group', { name: '放大倍数' }))
  expect(scaleOptions.getAllByRole('button').map(button => button.textContent)).toEqual(['2×', '4×', '6×', '8×', '10×'])
  expect(scaleOptions.getByRole('button', { name: '2×', pressed: true })).toBeInTheDocument()
  fireEvent.click(scaleOptions.getByRole('button', { name: '10×' }))
  expect(scaleOptions.getByRole('button', { name: '10×', pressed: true })).toBeInTheDocument()
  fireEvent.click(toolbar.getByRole('button', { name: '执行' }))
  expect(onRun).toHaveBeenLastCalledWith({ kind: 'upscale', model: 'basic', scale: 10, interpolation: 'bicubic' })
  fireEvent.click(toolbar.getByRole('button', { name: '管理模型' }))
  expect(onManage).toHaveBeenCalledWith('upscale')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  vi.restoreAllMocks()
})

test.each([
  ['realesrgan-x4plus', 'Real-ESRGAN x4plus'],
  ['real-hat-gan', 'Real-HAT-GAN 4×（锐化）'],
  ['dat-x4', 'DAT 4×'],
] as const)('enables %s after installation and keeps the menu below its trigger', async (modelId, modelName) => {
  const installed = initialModelState()
  const getState = vi.spyOn(modelApi, 'getState').mockResolvedValue(installed)
  render(<EditorProvider><Harness onManage={vi.fn()} onRun={vi.fn()} /></EditorProvider>)
  fireEvent.click(screen.getByRole('button', { name: '选择超分' }))
  const trigger = screen.getByRole('button', { name: /模型：ESPCN/ })
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({ left: 130, bottom: 90, width: 150 } as DOMRect)
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  const menu = screen.getByRole('menu', { name: '选择模型' })
  expect(menu.parentElement).toBe(document.body)
  expect(menu.style.top).toBe('94px')
  expect(within(menu).getByRole('menuitemradio', { name: modelName + ' 未安装' })).toBeDisabled()
  getState.mockResolvedValue({ ...installed, [modelId]: { ...installed[modelId], status: 'installed' } })
  fireEvent(window, new Event(MODEL_INSTALLATION_CHANGED))
  const option = await within(menu).findByRole('menuitemradio', { name: modelName })
  expect(option).toBeEnabled()
  fireEvent.click(option)
  expect(screen.getByRole('button', { name: '模型：' + modelName })).toHaveFocus()
  expect(screen.getByRole('button', { name: '执行超分' })).toBeInTheDocument()
  getState.mockResolvedValue(installed)
  fireEvent(window, new Event(MODEL_INSTALLATION_CHANGED))
  await screen.findByRole('button', { name: /模型：ESPCN/ })
  vi.restoreAllMocks()
})

test('submits a locked target resolution for basic upscale', async () => {
  const user = userEvent.setup()
  const onRun = vi.fn()
  vi.spyOn(modelApi, 'getState').mockResolvedValue(initialModelState())
  render(<EditorProvider><Harness onManage={vi.fn()} onRun={onRun} /></EditorProvider>)
  fireEvent.click(screen.getByRole('button', { name: '选择超分' }))
  const toolbar = within(screen.getByRole('toolbar', { name: '工具选项' }))
  fireEvent.click(toolbar.getByRole('button', { name: /模型：ESPCN/ }))
  fireEvent.click(screen.getByRole('menuitemradio', { name: '算法放大' }))
  const resizeModes = within(toolbar.getByRole('group', { name: '放大方式' }))
  const scaleMode = resizeModes.getByRole('button', { name: '按倍数', pressed: true })
  const targetMode = resizeModes.getByRole('button', { name: '目标分辨率', pressed: false })
  targetMode.focus()
  await user.keyboard('[Space]')
  expect(targetMode).toHaveAttribute('aria-pressed', 'true')
  expect(scaleMode).toHaveAttribute('aria-pressed', 'false')
  fireEvent.change(toolbar.getByRole('spinbutton', { name: '目标宽度' }), { target: { value: '1000' } })
  fireEvent.click(toolbar.getByRole('button', { name: '增加宽度' }))
  expect(toolbar.getByRole('spinbutton', { name: '目标宽度' })).toHaveValue(1001)
  expect(toolbar.getByRole('spinbutton', { name: '目标高度' })).toHaveValue(1251)
  fireEvent.click(toolbar.getByRole('button', { name: '减少宽度' }))
  expect(toolbar.getByRole('spinbutton', { name: '目标高度' })).toHaveValue(1250)
  fireEvent.click(toolbar.getByRole('button', { name: '插值算法：双三次' }))
  const algorithms = within(screen.getByRole('menu', { name: '选择插值算法' }))
  expect(algorithms.getAllByRole('menuitemradio')).toHaveLength(4)
  fireEvent.click(algorithms.getByRole('menuitemradio', { name: 'Lanczos' }))
  const model = toolbar.getByRole('button', { name: '模型：算法放大' })
  model.focus()
  await user.tab()
  expect(toolbar.getByRole('button', { name: '管理模型' })).toHaveFocus()
  fireEvent.click(toolbar.getByRole('button', { name: '执行' }))
  expect(onRun).toHaveBeenLastCalledWith({ kind: 'upscale', model: 'basic', scale: 2, targetWidth: 1000, targetHeight: 1250, interpolation: 'lanczos' })
  fireEvent.click(scaleMode)
  expect(scaleMode).toHaveAttribute('aria-pressed', 'true')
  expect(within(toolbar.getByRole('group', { name: '放大倍数' })).getByRole('button', { name: '2×', pressed: true })).toBeInTheDocument()
  vi.restoreAllMocks()
})

test('remembers the last upscale model when reopening the tool and remounting the editor', async () => {
  const getState = vi.spyOn(modelApi, 'getState').mockResolvedValue(initialModelState())
  const mount = () => render(<EditorProvider><Harness onManage={vi.fn()} onRun={vi.fn()} /></EditorProvider>)
  const editor = mount()
  fireEvent.click(screen.getByRole('button', { name: '选择超分' }))
  fireEvent.click(screen.getByRole('button', { name: /^模型：ESPCN/ }))
  expect(screen.getByRole('menuitemradio', { name: 'ESPCN' })).toBeChecked()
  fireEvent.click(screen.getByRole('menuitemradio', { name: '算法放大' }))
  fireEvent.click(screen.getByRole('button', { name: '选择扣图' }))
  fireEvent.click(screen.getByRole('button', { name: '选择超分' }))
  expect(screen.getByRole('button', { name: '模型：算法放大' })).toBeInTheDocument()
  editor.unmount()
  mount()
  fireEvent.click(screen.getByRole('button', { name: '选择超分' }))
  expect(screen.getByRole('button', { name: '模型：算法放大' })).toBeInTheDocument()
  await waitFor(() => expect(getState).toHaveBeenCalled())
  vi.restoreAllMocks()
})
