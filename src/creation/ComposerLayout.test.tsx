import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { AppShell } from '../app/AppShell'
import { EditorProvider } from '../state/editor'
import { loadConnections } from './serviceConnections'

test('moves the same composer between the canvas and the sidebar without losing work', async () => {
  localStorage.setItem('draivio-service-connections-v1', JSON.stringify([{ id: 'layout-source', provider: 'OpenAI', name: '布局测试来源', baseUrl: 'https://layout.example/v1', apiKey: 'test-key', protocol: 'openai_compatible', models: ['layout-model'], modelCapabilities: {'layout-model':{image:true,text:false,vision:false}}, enabled: true }]))
  await loadConnections()
  render(<EditorProvider><AppShell /></EditorProvider>)
  const input = screen.getByRole('textbox', { name: 'AI 操作' })
  fireEvent.change(input, { target: { value: '把天空改成蓝色' } })
  fireEvent.click(screen.getByRole('button', { name: '选择模型' }))
  fireEvent.click(screen.getByRole('button', { name: 'layout-model · OpenAI · 布局测试来源' }))

  fireEvent.click(screen.getByRole('button', { name: '移到右侧' }))
  expect(screen.getByRole('region', { name: 'AI 操作' })).toHaveAttribute('data-placement', 'right')
  expect(input).toHaveValue('把天空改成蓝色')
  expect(screen.getByRole('button', { name: '选择模型' })).toHaveTextContent('layout-model')
  expect(screen.getByRole('button', { name: /^图层$/ })).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: '悬浮到画布底部' }))
  expect(screen.getByRole('region', { name: 'AI 操作' })).toHaveAttribute('data-placement', 'floating')
  expect(input).toHaveValue('把天空改成蓝色')
})

test('minimizes and restores the composer in either placement while preserving its draft', () => {
  render(<EditorProvider><AppShell /></EditorProvider>)
  fireEvent.change(screen.getByRole('textbox', { name: 'AI 操作' }), { target: { value: '保留这条修改描述' } })

  for (const placement of ['floating', 'right']) {
    if (placement === 'right') fireEvent.click(screen.getByRole('button', { name: '移到右侧' }))
    fireEvent.click(screen.getByRole('button', { name: '最小化 AI 对话框' }))
    expect(screen.getByRole('button', { name: '展开 AI 对话框' })).toBeInTheDocument()
    const zoomControl = document.querySelector('.zoom-control')
    expect(zoomControl?.querySelector('button[aria-label="展开 AI 对话框"]')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'AI 操作' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '执行 AI 操作' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'AI 操作' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '展开 AI 对话框' }))
    const composer = screen.getByRole('region', { name: 'AI 操作' })
    expect(composer).toHaveAttribute('data-placement', placement)
    expect(screen.getByRole('textbox', { name: 'AI 操作' })).toHaveValue('保留这条修改描述')
    expect(screen.getByRole('button', { name: '选择数量' })).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  }
})

test('hides the composer when minimized and restores it from the canvas controls', () => {
  render(<EditorProvider><AppShell /></EditorProvider>)
  fireEvent.click(screen.getByRole('button', { name: '最小化 AI 对话框' }))
  expect(screen.getByRole('button', { name: '展开 AI 对话框' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '生成图片' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '查看模型与参数指南' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '展开 AI 对话框' }))
  expect(screen.getByRole('button', { name: '最小化 AI 对话框' })).toBeInTheDocument()
})

test.each(['画布交互层', '主画布'])('minimizes the floating composer when pressing %s and retains its draft', label => {
  render(<EditorProvider><AppShell /></EditorProvider>)
  const input = screen.getByRole('textbox', { name: 'AI 操作' })
  fireEvent.pointerDown(input, { pointerId: 1, button: 0 })
  expect(input).toBeInTheDocument()
  fireEvent.change(input, { target: { value: '保留画布操作前的草稿' } })
  fireEvent.pointerDown(screen.getByLabelText(label), { pointerId: 2, button: 0 })
  expect(screen.queryByRole('region', { name: 'AI 操作' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '展开 AI 对话框' }))
  expect(screen.getByRole('textbox', { name: 'AI 操作' })).toHaveValue('保留画布操作前的草稿')
})

test('keeps a docked composer expanded when pressing on the artboard or the surrounding canvas', () => {
  render(<EditorProvider><AppShell /></EditorProvider>)
  fireEvent.click(screen.getByRole('button', { name: '移到右侧' }))
  for (const label of ['画布交互层', '主画布']) {
    fireEvent.pointerDown(screen.getByLabelText(label), { pointerId: 1, button: 0 })
    fireEvent.pointerUp(screen.getByLabelText(label), { pointerId: 1, button: 0 })
    expect(screen.getByRole('region', { name: 'AI 操作' })).toHaveAttribute('data-placement', 'right')
  }
})

test('retains a pasted attachment when the real app docks and undocks', async () => {
  render(<EditorProvider><AppShell /></EditorProvider>)
  fireEvent.paste(screen.getByRole('textbox', {name:'AI 操作'}), {clipboardData:{files:[new File(['png'], 'dock.png', {type:'image/png'})], items:[]}})
  await screen.findByAltText('已添加图片 dock.png')
  fireEvent.click(screen.getByRole('button', {name:'移到右侧'}))
  expect(screen.getByAltText('已添加图片 dock.png')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', {name:'悬浮到画布底部'}))
  expect(screen.getByAltText('已添加图片 dock.png')).toBeInTheDocument()
})

test('shows the named chat window and resizes it independently of the title bar', () => {
  render(<EditorProvider><AppShell /></EditorProvider>)
  const composer = screen.getByRole('region', {name:'AI 操作'})
  expect(within(composer).getByRole('heading', {name:'数码小智'})).toBeVisible()
  const resize = within(composer).getByRole('button', {name:'调整聊天窗口高宽'})
  Object.defineProperties(composer.parentElement!, {clientWidth:{value:1000}, clientHeight:{value:800}})
  Object.defineProperties(composer, {
    offsetWidth:{get:()=>Number.parseFloat(composer.style.width) || 500},
    offsetHeight:{get:()=>Number.parseFloat(composer.style.height) || 250},
  })
  vi.spyOn(composer, 'getBoundingClientRect').mockImplementation(() => new DOMRect(100, Number.parseFloat(composer.style.top) || 200, composer.offsetWidth, composer.offsetHeight))
  fireEvent.keyDown(resize, {key:'ArrowRight'})
  fireEvent.keyDown(resize, {key:'ArrowUp'})
  expect(composer).toHaveStyle({width:'516px', height:'266px'})
  fireEvent.click(within(composer).getByRole('button', {name:'最小化 AI 对话框'}))
  fireEvent.click(screen.getByRole('button', {name:'展开 AI 对话框'}))
  expect(screen.getByRole('region', {name:'AI 操作'})).toHaveStyle({width:'516px', height:'266px'})
})

test.each([
  ['n', 0, -30, 100, 170, 500, 280],
  ['ne', 40, -30, 100, 170, 540, 280],
  ['e', 40, 0, 100, 200, 540, 250],
  ['se', 40, 30, 100, 200, 540, 280],
  ['s', 0, 30, 100, 200, 500, 280],
  ['sw', -40, 30, 60, 200, 540, 280],
  ['w', -40, 0, 60, 200, 540, 250],
  ['nw', -40, -30, 60, 170, 540, 280],
])('resizes the floating chat from %s with the opposite edge anchored', (edge, dx, dy, left, top, width, height) => {
  localStorage.removeItem('draivio-chat-size-floating')
  try {
    render(<EditorProvider><AppShell /></EditorProvider>)
    const composer = screen.getByRole('region', {name:'AI 操作'})
    const handle = composer.querySelector(`[data-resize-edge="${edge}"]`)!
    expect(handle).not.toHaveAttribute('title')
    Object.defineProperties(composer.parentElement!, {clientWidth:{value:900}, clientHeight:{value:700}})
    vi.spyOn(composer.parentElement!, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 900, 700))
    vi.spyOn(composer, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 200, 500, 250))
    fireEvent.pointerDown(handle, {pointerId:1, button:0, clientX:200, clientY:250})
    fireEvent.pointerMove(handle, {pointerId:1, clientX:200 + dx, clientY:250 + dy})
    expect(composer).toHaveStyle({left:`${left}px`, top:`${top}px`, width:`${width}px`, height:`${height}px`})
    fireEvent.pointerUp(handle, {pointerId:1, clientX:200 + dx, clientY:250 + dy})
    expect(JSON.parse(localStorage.getItem('draivio-chat-size-floating')!)).toEqual({width, height})
  } finally {
    localStorage.removeItem('draivio-chat-size-floating')
  }
})
