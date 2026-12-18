import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { AppShell } from '../app/AppShell'
import { EditorProvider } from '../state/editor'

function renderShell() {
  return render(<EditorProvider><AppShell /></EditorProvider>)
}

function activeTool() {
  return document.querySelector('.artboard')?.getAttribute('data-active-tool')
}

test('switches to each documented tool shortcut', () => {
  renderShell()

  const shortcuts = [
    ['V', 'move'],
    ['M', 'rectangle-select'],
    ['L', 'lasso-select'],
    ['P', 'pen'],
    ['B', 'brush'],
    ['E', 'eraser'],
    ['Q', 'mask'],
    ['C', 'crop'],
    ['T', 'text'],
    ['I', 'picker'],
    ['H', 'pan'],
    ['Z', 'zoom'],
    ['R', 'rotate'],
  ] as const

  for (const [key, tool] of shortcuts) {
    fireEvent.keyDown(window, { key })
    expect(activeTool()).toBe(tool)
  }
})

test('repeating a shortcut keeps its tool and Shift cycles within the Photoshop tool family', () => {
  renderShell()

  fireEvent.keyDown(window, { key: 'm' })
  expect(activeTool()).toBe('rectangle-select')
  fireEvent.keyDown(window, { key: 'm' })
  expect(activeTool()).toBe('rectangle-select')
  fireEvent.keyDown(window, { key: 'm', shiftKey: true })
  expect(activeTool()).toBe('ellipse-select')
  fireEvent.keyDown(window, { key: 'm', shiftKey: true })
  expect(activeTool()).toBe('rectangle-select')
})

test('Space temporarily activates pan and restores the previous tool', () => {
  renderShell()

  fireEvent.keyDown(window, { key: 'b' })
  fireEvent.keyDown(window, { key: ' ' })
  expect(activeTool()).toBe('pan')
  fireEvent.keyUp(window, { key: ' ' })
  expect(activeTool()).toBe('brush')
})

test('switching tabs while holding Space restores the original document tool', () => {
  renderShell()
  fireEvent.keyDown(window, { key: 'b' })
  fireEvent.keyDown(window, { key: ' ' })
  expect(activeTool()).toBe('pan')
  fireEvent.click(screen.getByLabelText('新建文档标签'))
  fireEvent.keyUp(window, { key: ' ' })
  expect(activeTool()).toBe('select')
  fireEvent.click(screen.getByRole('tab', { name: '未命名作品 未保存' }))
  expect(activeTool()).toBe('brush')
})

test('window blur resets composition and restores shortcuts', () => {
  renderShell()
  fireEvent.compositionStart(window)
  fireEvent.keyDown(window, { key: 'b' })
  expect(activeTool()).toBe('select')
  fireEvent.blur(window)
  fireEvent.keyDown(window, { key: 'b' })
  expect(activeTool()).toBe('brush')
})

test('ignores tool shortcuts while editing text or account fields', () => {
  renderShell()

  const composer = screen.getByRole('textbox', { name: 'AI 操作' })
  composer.focus()
  fireEvent.keyDown(composer, { key: 'b' })
  expect(activeTool()).toBe('select')

  const select = document.createElement('select')
  document.body.append(select)
  select.focus()
  fireEvent.keyDown(select, { key: 'b' })
  expect(activeTool()).toBe('select')
  select.remove()

  const editable = document.createElement('div')
  editable.contentEditable = 'true'
  document.body.append(editable)
  editable.focus()
  fireEvent.keyDown(editable, { key: 'b' })
  expect(activeTool()).toBe('select')
  editable.remove()

  fireEvent.click(screen.getByRole('button', { name: '账户设置' }))
  fireEvent.click(screen.getByRole('button', { name: '服务来源' }))
  fireEvent.click(screen.getByRole('button', { name: '添加来源' }))
  const accountInput = within(screen.getByRole('dialog', { name: '添加服务来源' })).getByRole('textbox', { name: '名称' })
  accountInput.focus()
  fireEvent.keyDown(accountInput, { key: 'b' })
  expect(activeTool()).toBe('select')
})

test('maps command shortcuts to undo, redo, and canvas zoom', () => {
  renderShell()

  const prompt = screen.getByRole('textbox', { name: 'AI 操作' })
  fireEvent.change(prompt, { target: { value: 'changed' } })
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
  expect(prompt).toHaveValue('')
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true })
  expect(prompt).toHaveValue('changed')

  fireEvent.keyDown(window, { key: '+', ctrlKey: true })
  const zoom = screen.getByRole('spinbutton', { name: '画布缩放百分比' })
  expect(zoom).toHaveValue(110)
  fireEvent.keyDown(window, { key: '-', ctrlKey: true })
  expect(zoom).toHaveValue(100)
  fireEvent.keyDown(window, { key: '1', ctrlKey: true })
  expect(zoom).toHaveValue(100)
  fireEvent.keyDown(window, { key: '0', ctrlKey: true })
  expect(zoom).toHaveValue(100)
})
