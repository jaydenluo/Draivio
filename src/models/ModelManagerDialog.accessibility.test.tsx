import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ModelManagerDialog } from './ModelManagerDialog'
import { modelApi } from './modelApi'

vi.mock('./modelApi', () => ({ supportsLocalModels: true, modelApi: {
  getState: vi.fn(async () => ({ u2net: { modelId: 'u2net', status: 'downloading', downloadedBytes: 10, totalBytes: 100 } })),
  start: vi.fn(async () => { throw '下载失败：404 Not Found' }),
  onProgress: vi.fn(async () => () => {}),
} }))

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => '/app-data',
  homeDir: async () => '/home/user',
  join: async (...parts: string[]) => parts.join('/'),
}))

test('keeps model details and exact placement visible while downloading', async () => {
  const user = userEvent.setup()
  render(<ModelManagerDialog open onClose={vi.fn()} />)
  const u2net = screen.getByRole('heading', { name: 'U2Net' }).closest('article')!
  expect(within(u2net).getByText('特点')).toBeVisible()
  expect(within(u2net).getByText('使用条件')).toBeVisible()
  expect(await within(u2net).findByText('/app-data/models/u2net/model.bin')).toBeVisible()
  expect(within(u2net).getByRole('link', { name: '手动下载' })).toHaveAttribute('href', expect.stringContaining('modelscope.cn'))
  expect(within(u2net).getByRole('progressbar')).toBeVisible()

  const sam = screen.getByRole('heading', { name: 'SAM 2' }).closest('article')!
  expect(within(sam).getByRole('link', { name: '下载编码器' })).toBeVisible()
  expect(within(sam).getByRole('link', { name: '下载解码器' })).toBeVisible()
  expect(within(sam).getByText('/app-data/models/sam2/decoder.onnx')).toBeVisible()

  await user.click(screen.getByRole('button', { name: '超分' }))
  const espcn = screen.getByRole('heading', { name: 'ESPCN' }).closest('article')!
  expect(within(espcn).getByText('/home/user/.cache/draivio/espcn')).toBeVisible()
  const dat = screen.getByRole('heading', { name: 'DAT 4×' }).closest('article')!
  expect(await within(dat).findByText('/app-data/models/dat-x4/model.bin')).toBeVisible()
  await user.click(screen.getByRole('button', { name: '重新检测' }))
  expect(modelApi.getState).toHaveBeenCalledTimes(2)
})

test('shows the desktop download error and starts RMBG installation', async () => {
  const user = userEvent.setup()
  render(<ModelManagerDialog open onClose={vi.fn()} />)
  await screen.findByRole('progressbar', { name: 'U2Net 下载进度' })
  const rmbg = screen.getByRole('heading', { name: 'RMBG-2.0' }).closest('article')!
  await user.click(within(rmbg).getByRole('button', { name: '安装' }))
  expect(modelApi.start).toHaveBeenCalledWith('rmbg-2.0')
  const u2netp = screen.getByRole('heading', { name: 'U2Netp ONNX' }).closest('article')!
  await user.click(within(u2netp).getByRole('button', { name: '安装' }))
  expect(modelApi.start).toHaveBeenCalledWith('u2netp')
  expect(await within(u2netp).findByText('下载失败：404 Not Found')).toBeInTheDocument()
})

function Harness() {
  const [open, setOpen] = useState(false)
  return <><button onClick={() => setOpen(true)}>打开模型管理</button><button>背景操作</button><ModelManagerDialog open={open} onClose={() => setOpen(false)} /></>
}

test('moves focus into the modal, contains keyboard navigation and restores its opener on Escape', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  const opener = screen.getByRole('button', { name: '打开模型管理' })
  await user.click(opener)
  const dialog = screen.getByRole('dialog', { name: '模型管理' })
  expect(dialog).toHaveFocus()
  await user.tab()
  const first = within(dialog).getByRole('button', { name: '关闭模型管理' })
  expect(first).toHaveFocus()
  await user.tab({ shift: true })
  expect(within(dialog).getByRole('button', { name: '完成' })).toHaveFocus()
  await user.tab()
  expect(first).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog', { name: '模型管理' })).not.toBeInTheDocument()
  expect(opener).toHaveFocus()
})

test('names model progress and exposes keyboard-operable model type controls', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('button', { name: '打开模型管理' }))
  expect(await screen.findByRole('progressbar', { name: 'U2Net 下载进度' })).toHaveAttribute('aria-valuenow', '10')
  const cutout = screen.getByRole('button', { name: '扣图' })
  expect(cutout).toHaveAttribute('aria-pressed', 'true')
  const upscale = screen.getByRole('button', { name: '超分' })
  upscale.focus()
  await user.keyboard('{Enter}')
  expect(upscale).toHaveAttribute('aria-pressed', 'true')
  expect(cutout).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('heading', { name: 'Real-ESRGAN x4plus' })).toBeInTheDocument()
})
