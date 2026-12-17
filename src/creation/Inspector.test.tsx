import { installComposerIntentFixture } from '../test/composerIntentFixture'
vi.mock('../ai/planning/semanticIntent', async () => ({understandIntent:(await import('../test/composerIntentFixture')).fixtureUnderstandIntent}))
vi.mock('../ai/context/editorPreview', async importOriginal => {
 const original = await importOriginal<typeof import('../ai/context/editorPreview')>()
 return {...original,captureRenderedEditorContext:(state:import('../state/editor').EditorState,id:string,scope:import('../ai/context/editorContext').EditorScope)=>original.captureRenderedEditorContext(state,id,scope,async ()=>'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==')}
})
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { act } from 'react'
import { test, expect, vi, afterEach, beforeEach } from 'vitest'
import { AppShell } from '../app/AppShell'
import { EditorProvider, initialEditorState, useEditor, type EditorState } from '../state/editor'
import { loadConnections } from './serviceConnections'

afterEach(() => vi.useRealTimers())
beforeEach(async () => {
  localStorage.setItem('draivio-service-connections-v1', JSON.stringify([{ id:'proxy', provider:'OpenAI', name:'中转', baseUrl:'https://proxy.example/v1', apiKey:'test-runtime-key', protocol:'openai_compatible', models:['gpt-image-2.5'], enabled:true, imageCapabilities:{'gpt-image-2.5':{generate:true,edit:true,reference:true,encoding:'base64-json'}}, generation:{multiImage:'split', concurrency:2, sendSize:false} }]))
  installComposerIntentFixture()
  await loadConnections()
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ data: [{ b64_json: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==' }] })))
})
function chooseLocalSource() {
  fireEvent.click(screen.getByRole('button', { name: '选择模型' }))
  fireEvent.click(screen.getByRole('button', { name: 'gpt-image-2.5 · OpenAI · 中转' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'AI 操作' }), { target: { value: '生成一张春日海报' } })
}

test('uses one AI composer for generation and editing', async () => {
  render(<EditorProvider><AppShell /></EditorProvider>)
  expect(screen.getByPlaceholderText('输入你的要求')).toBeInTheDocument()
})

test('opens a parameter popover from the AI composer', async () => {
  render(<EditorProvider><AppShell /></EditorProvider>)
  fireEvent.click(screen.getByRole('button', { name: '选择模型' }))
  expect(screen.getByRole('dialog', { name: '选择模型' })).toBeInTheDocument()
  expect(screen.getByRole('searchbox', { name: '搜索模型或服务来源' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'gpt-image-2.5 · OpenAI · 中转' }))
  expect(screen.getByRole('button', { name: '选择模型' })).toHaveTextContent('gpt-image-2.5')
})

test('opens a new canvas with one loading area per image and places results in their original slots', async () => {
  const pending: Array<(response: Response) => void> = []
  vi.mocked(fetch).mockImplementation(() => new Promise(resolve => pending.push(resolve)))
  let current: EditorState
  function Observer() { current = useEditor().state; return null }
  render(<EditorProvider><AppShell /><Observer /></EditorProvider>)
  chooseLocalSource()
  fireEvent.click(screen.getByRole('button', { name: '选择数量' }))
  fireEvent.click(screen.getByRole('button', { name: '2 张' }))
  const original = screen.getByRole('tab', { selected: true }).querySelector('.document-tab-name')!.textContent!
  const originalLayers = current!.layers
  fireEvent.click(screen.getByRole('button', { name: '执行 AI 操作' }))
  expect(await screen.findByRole('tab', { name: /AI 生图/, selected: true })).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: '生图画布进度' })).getAllByText('生成中…')).toHaveLength(2)
  await waitFor(() => expect(pending).toHaveLength(2))
  const response = () => new Response(JSON.stringify({ data: [{ b64_json: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==' }] }))
  await act(async () => pending[1](response()))
  expect(current!.layers.map(layer => layer.name)).toEqual(['生成图片 2'])
  expect(within(screen.getByRole('region', { name: '生图画布进度' })).getAllByText('生成中…')).toHaveLength(1)
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(original) }))
  expect(current!.layers).toBe(originalLayers)
  await act(async () => pending[0](response()))
  expect(current!.layers).toBe(originalLayers)
  fireEvent.click(screen.getByRole('tab', { name: /AI 生图/ }))
  expect(current!.layers.map(layer => layer.name)).toEqual(['生成图片 1', '生成图片 2'])
  expect(current!.layers[1].transform!.rect.x).toBeGreaterThan(current!.layers[0].transform!.rect.x)
  expect(screen.queryByText('生成中…')).not.toBeInTheDocument()
})

test('submitting the AI composer shows loading and appends a result', async () => {
  let respond!: (response: Response) => void
  vi.mocked(fetch).mockImplementation(() => new Promise(resolve => { respond = resolve }))
  render(<EditorProvider><AppShell /></EditorProvider>)
  chooseLocalSource()
  fireEvent.click(screen.getByRole('button', { name: '执行 AI 操作' }))
  const progress = await screen.findByRole('region', { name: '生图画布进度' })
  expect(within(progress).getByText('生成中…')).toBeInTheDocument()
  await waitFor(() => expect(respond).toBeTypeOf('function'))
  await act(async () => respond(new Response(JSON.stringify({data:[{b64_json:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg=='}]}))))
  expect(screen.getByRole('button', { name: '执行 AI 操作' })).toBeEnabled()
  expect(screen.getByRole('button', { name: /预览生成图片/ })).toBeInTheDocument()
})

test('keeps failed and completed slots independent and retries only the failed image', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 400 }))
  render(<EditorProvider><AppShell /></EditorProvider>)
  chooseLocalSource()
  fireEvent.click(screen.getByRole('button', { name: '选择数量' }))
  fireEvent.click(screen.getByRole('button', { name: '2 张' }))
  fireEvent.click(screen.getByRole('button', { name: '移到右侧' }))
  fireEvent.click(screen.getByRole('button', { name: '执行 AI 操作' }))
  const progress = await screen.findByRole('region', { name: '生图画布进度' })
  await within(progress).findByText('生成失败')
  await waitFor(() => expect(within(progress).queryByText('生成中…')).not.toBeInTheDocument())
  expect(within(progress).getAllByRole('status')).toHaveLength(1)
  expect(screen.getByRole('button', { name: /预览生成图片/ })).toBeInTheDocument()
  fireEvent.click(screen.getAllByRole('button', { name: '重试失败 / 补齐' })[0])
  await waitFor(() => expect(progress).not.toBeInTheDocument())
  expect(fetch).toHaveBeenCalledTimes(3)
})

test('keeps the submitted scope and intent when the user changes them during execution', async () => {
  vi.useFakeTimers()
  let latest: EditorState
  function Observer() { latest = useEditor().state; return null }
  render(<EditorProvider><AppShell /><Observer /></EditorProvider>)
  chooseLocalSource()
  fireEvent.click(screen.getByRole('button', { name: '执行 AI 操作' }))
  await act(async () => {})
  fireEvent.keyDown(window, { key: 'Escape' })
  await act(async () => { await vi.runAllTimersAsync() })
  const result = latest!.aiResults[0]
  expect(result.request?.mode).toBe('generate')
  expect(result.request?.selection).toEqual(initialEditorState.selectionVisible ? initialEditorState.selection : null)
  expect(latest!.selectionVisible).toBe(initialEditorState.selectionVisible)
  expect(latest!.layers).toHaveLength(1)
  expect(result.adopted).toBe(true)
})

for (const count of [3, 6, 8]) {
  test(`selects ${count} images and adds each to a separate layer in the new canvas`, async () => {
    vi.useFakeTimers()
    let latest: EditorState
    function Observer() { latest = useEditor().state; return null }
    render(<EditorProvider><AppShell /><Observer /></EditorProvider>)
    chooseLocalSource()
    fireEvent.click(screen.getByRole('button', { name: '选择数量' }))
    for (const option of [1, 2, 3, 4, 6, 8]) expect(screen.getByRole('button', { name: `${option} 张` })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: `${count} 张` }))
    expect(screen.getByRole('button', { name: '选择数量' })).toHaveTextContent(`${count} 张`)
  fireEvent.click(screen.getByRole('button', { name: '执行 AI 操作' }))
    await act(async () => { await vi.runAllTimersAsync() })
    expect(latest!.aiResults).toHaveLength(count)
    expect(latest!.layers).toHaveLength(count)
    expect(latest!.aiResults.every(result => result.adopted)).toBe(true)
  })
}
