import { installComposerIntentFixture } from '../test/composerIntentFixture'
vi.mock('../ai/planning/semanticIntent', async () => ({understandIntent:(await import('../test/composerIntentFixture')).fixtureUnderstandIntent}))
import { act, createEvent, fireEvent, render, screen } from '@testing-library/react'
import {beforeEach, expect, test, vi } from 'vitest'
beforeEach(installComposerIntentFixture)
import { AIComposer } from './AIComposer'
import { EditorProvider } from '../state/editor'
import * as composerImages from './composerImage'

function mount() {
  render(<EditorProvider><AIComposer /></EditorProvider>)
}

test('keeps generation quantity visible with empty, generation and edit prompts', () => {
  mount()
  expect(screen.queryByRole('combobox', { name: 'AI 操作模式' })).not.toBeInTheDocument()
  for (const name of ['生成图片', '编辑', '自动理解']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  }
  const input = screen.getByRole('textbox', { name: 'AI 操作' })
  expect(input).toHaveValue('')
  const count = screen.getByRole('button', { name: '选择数量' })
  expect(count).toHaveTextContent('1 张')
  fireEvent.click(count)
  fireEvent.click(screen.getByRole('button', { name: '3 张' }))
  expect(count).toHaveTextContent('3 张')
  fireEvent.change(input, { target: { value: '帮我生成图片' } })
  expect(screen.getByRole('button', { name: '选择数量' })).toBeEnabled()
  fireEvent.change(input, { target: { value: '把天空改成黄昏' } })
  expect(count).toHaveTextContent('3 张')
  expect(screen.getByRole('combobox', { name: /^修改/ })).toBeInTheDocument()
  fireEvent.change(input, { target: { value: '把上传的图片重绘成水彩' } })
  expect(screen.getByRole('combobox', { name: '修改上传原图' })).toBeInTheDocument()
})

test('accepts a pasted image and shows a removable attachment', async () => {
  mount()
  const input = screen.getByRole('textbox', { name: 'AI 操作' })
  const file = new File(['png'], 'pasted.png', { type: 'image/png' })
  fireEvent.paste(input, { clipboardData: { files: [file], items: [] } })
  expect(await screen.findByAltText('已添加图片 pasted.png')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '移除图片' }))
  expect(screen.queryByAltText('已添加图片 pasted.png')).not.toBeInTheDocument()
})

test('preserves attachments across modes, minimizing and docking', async () => {
  mount()
  fireEvent.change(screen.getByLabelText('选择图片'), { target: { files: [new File(['png'], 'reference.png', { type: 'image/png' })] } })
  await screen.findByAltText('已添加图片 reference.png')
  for (const value of ['画一张插画', '把背景换成蓝色']) {
    fireEvent.change(screen.getByRole('textbox', { name: 'AI 操作' }), { target: { value } })
    expect(screen.getByAltText('已添加图片 reference.png')).toBeInTheDocument()
  }
  fireEvent.click(screen.getByRole('button', { name: '移到右侧' }))
  fireEvent.click(screen.getByRole('button', { name: '最小化 AI 对话框' }))
  expect(screen.getByRole('button', { name: '展开 AI 对话框' })).toBeEnabled()
  expect(screen.queryByRole('button', { name: '添加图片' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '展开 AI 对话框' }))
  expect(screen.getByAltText('已添加图片 reference.png')).toBeInTheDocument()
})

test('does not intercept text paste or discard an attachment when file selection is canceled', async () => {
  mount()
  const input = screen.getByRole('textbox', { name: 'AI 操作' })
  const paste = createEvent.paste(input, { clipboardData: { files: [], items: [], getData: () => '粘贴文字' } })
  fireEvent(input, paste)
  expect(paste.defaultPrevented).toBe(false)
  fireEvent.change(screen.getByLabelText('选择图片'), { target: { files: [new File(['png'], 'keep.png', { type: 'image/png' })] } })
  await screen.findByAltText('已添加图片 keep.png')
  fireEvent.change(screen.getByLabelText('选择图片'), { target: { files: [] } })
  expect(screen.getByAltText('已添加图片 keep.png')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('选择图片'), { target: { files: [new File(['bad'], 'bad.gif', { type: 'image/gif' })] } })
  expect(await screen.findByRole('alert')).toHaveTextContent('请选择 PNG、JPEG 或 WebP 图片')
  expect(screen.getByAltText('已添加图片 keep.png')).toBeInTheDocument()
})

test('keeps only the latest asynchronous image read and blocks sending until it finishes', async () => {
  const reads: Array<(image: composerImages.ComposerImage) => void> = []
  const read = vi.spyOn(composerImages, 'readComposerImage').mockImplementation(() => new Promise(resolve => reads.push(resolve)))
  try {
    mount()
    const fileInput = screen.getByLabelText('选择图片')
    for (const name of ['old.png', 'new.png']) fireEvent.change(fileInput, {target:{files:[new File(['png'], name, {type:'image/png'})]}})
    expect(screen.getByRole('button', {name:'执行 AI 操作'})).toBeDisabled()
    await act(async () => reads[1]({source:'data:image/png;base64,bmV3', name:'new.png'}))
    await act(async () => reads[0]({source:'data:image/png;base64,b2xk', name:'old.png'}))
    expect(screen.getByAltText('已添加图片 new.png')).toBeInTheDocument()
    expect(screen.queryByAltText('已添加图片 old.png')).not.toBeInTheDocument()
  } finally { read.mockRestore() }
})

test('uses Enter to submit smart operations and Shift+Enter for a newline', async () => {
  mount()
  const input = screen.getByRole('textbox', { name: 'AI 操作' })
  fireEvent.change(input, { target: { value: '把标题移到左上角' } })
  fireEvent.keyDown(input, { key: 'Shift', shiftKey: true })
  fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
  expect(input).toHaveValue('把标题移到左上角')
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(await screen.findByRole('region', { name: '编辑计划预览' })).toBeInTheDocument()
})

test('removing an attachment cancels a pending replacement without leaving sending disabled', async () => {
  const reads: Array<(image: composerImages.ComposerImage) => void> = []
  const read = vi.spyOn(composerImages, 'readComposerImage').mockImplementation(() => new Promise(resolve => reads.push(resolve)))
  try {
    mount()
    fireEvent.change(screen.getByRole('textbox', { name: 'AI 操作' }), { target: { value: '把标题移到左上角' } })
    const input = screen.getByLabelText('选择图片')
    fireEvent.change(input, {target:{files:[new File(['png'], 'first.png', {type:'image/png'})]}})
    await act(async () => reads[0]({source:'data:image/png;base64,Zmlyc3Q=', name:'first.png'}))
    fireEvent.change(input, {target:{files:[new File(['png'], 'second.png', {type:'image/png'})]}})
    expect(screen.getByRole('button', {name:'执行 AI 操作'})).toBeDisabled()
    fireEvent.click(screen.getByRole('button', {name:'移除图片'}))
    expect(screen.getByRole('button', {name:'执行 AI 操作'})).toBeEnabled()
    await act(async () => reads[1]({source:'data:image/png;base64,c2Vjb25k', name:'second.png'}))
    expect(screen.queryByAltText('已添加图片 second.png')).not.toBeInTheDocument()
  } finally { read.mockRestore() }
})
