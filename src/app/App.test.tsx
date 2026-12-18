import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, test, expect, vi } from 'vitest'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { App } from './App'
import { createDocumentSession } from '../document/documentWorkspace'
import { encodeProject } from '../document/projectFormat'
import { encodeWorkspace, WORKSPACE_RECOVERY_KEY } from '../document/workspaceRecovery'

vi.mock('@tauri-apps/api/core', async importOriginal => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  isTauri: vi.fn(() => false),
  invoke: vi.fn(async () => []),
}))
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({ listen: async () => () => {}, onCloseRequested: async () => () => {} }),
}))

afterEach(() => {
  vi.mocked(isTauri).mockReturnValue(false)
  vi.mocked(invoke).mockReset()
  localStorage.removeItem(WORKSPACE_RECOVERY_KEY)
})

test('renders the Draivio workbench landmarks', () => {
  render(<App />)
  expect(screen.getByRole('banner')).toHaveTextContent('Draivio')
  expect(screen.queryByText('AI 图片创作')).not.toBeInTheDocument()
  expect(screen.getByRole('region', { name: '主画布' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'AI 操作' })).toBeInTheDocument()
  expect(screen.getByRole('tabpanel')).toBeInTheDocument()
})

test('desktop starts without a document and creates a blank one when asked', () => {
  vi.mocked(isTauri).mockReturnValue(true)
  render(<App />)

  expect(screen.queryByRole('tab', { selected: true })).not.toBeInTheDocument()
  expect(screen.queryByRole('region', { name: '主画布' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '打开项目' })).toBeEnabled()
  fireEvent.keyDown(window, { key: 'Tab', ctrlKey: true })
  fireEvent.click(screen.getByRole('button', { name: '新建文档' }))

  expect(screen.getByRole('tab', { name: /未命名作品 1/, selected: true })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: '主画布' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '图层 1图层' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '春日海报 · 变体 1图层' })).not.toBeInTheDocument()
})

test('desktop can restore an existing document from the empty workspace', async () => {
  vi.mocked(isTauri).mockReturnValue(true)
  const previous = createDocumentSession('上次编辑的项目')
  localStorage.setItem(WORKSPACE_RECOVERY_KEY, await encodeWorkspace({ documents: [previous], activeId: previous.id }))
  render(<App />)

  await screen.findByRole('dialog', { name: '恢复编辑' })
  expect(screen.queryByRole('tab', { selected: true })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '恢复副本' }))
  expect(await screen.findByRole('tab', { name: /上次编辑的项目/, selected: true })).toBeInTheDocument()
})

test('desktop removes only the closed recovered document from disk', async () => {
  vi.mocked(isTauri).mockReturnValue(true)
  const closed = createDocumentSession('关闭的副本')
  const kept = createDocumentSession('保留的副本')
  const manifests = new Map(await Promise.all([closed, kept].map(async document => [
    document.id,
    { documentId: document.id, revision: 'test', savedAt: 1, project: await encodeProject(document.state, document.metadata) },
  ] as const)))
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    if (command === 'recovery_list') return [...manifests.values()] as never
    if (command === 'recovery_discard') manifests.delete((args as { documentId: string }).documentId)
    return [] as never
  })
  const view = render(<App />)
  await screen.findByRole('dialog', { name: '恢复编辑' })
  fireEvent.click(screen.getByRole('button', { name: '恢复副本' }))
  fireEvent.click(screen.getByRole('button', { name: '关闭文档：关闭的副本' }))
  fireEvent.click(screen.getByRole('button', { name: '不保存' }))
  await waitFor(() => expect([...manifests.keys()]).toEqual([kept.id]))
  view.unmount()
  render(<App />)
  await screen.findByText('发现 1 个未关闭文档')
  expect(screen.getByText('保留的副本')).toBeInTheDocument()
})

test('desktop can open a project directly from the empty workspace', async () => {
  vi.mocked(isTauri).mockReturnValue(true)
  const project = createDocumentSession('已保存的项目')
  const contents = await encodeProject(project.state, project.metadata)
  vi.mocked(invoke).mockImplementation(async command => (
    command === 'pick_document_files' ? [['project-token','作品.draivio']] : command === 'open_project_token' ? { name: '作品.draivio', token: 'project-token', contents } : []
  ) as never)
  render(<App />)

  fireEvent.click(screen.getByRole('button', { name: '打开项目' }))
  expect(await screen.findByRole('tab', { name: '已保存的项目', selected: true })).toBeInTheDocument()
})

test('opens enhancement tools inline and opens model management from the toolbar', async () => {
  render(<App />)
  for (const tool of ['扣图', '超分']) {
    fireEvent.click(screen.getByRole('button', { name: `工具组：${tool}` }))
    expect(screen.getByRole('button', { name: /^模型：/ })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  }
  fireEvent.click(screen.getByRole('button', { name: '管理模型' }))
  const dialog = await screen.findByRole('dialog', { name: '模型管理' })
  expect(dialog.parentElement?.parentElement).toBe(document.body)
  expect(screen.getByRole('button', { name: '超分', pressed: true })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '关闭模型管理' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /模型：ESPCN/ })).toBeInTheDocument()
})
