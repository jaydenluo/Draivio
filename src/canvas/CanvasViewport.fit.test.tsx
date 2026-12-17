import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EditorProvider, useEditor } from '../state/editor'
import { useToolShortcuts } from '../tools/useToolShortcuts'
import { CanvasViewport } from './CanvasViewport'

let canvasHeight = 492
const resizeCallbacks = new Set<() => void>()

function Harness() {
  useToolShortcuts()
  const { state, dispatch } = useEditor()
  return <><button onClick={() => dispatch({ type: 'select-tool', tool: 'pan' })}>平移工具</button><button onClick={() => dispatch({ type: 'resize-document', width: 15000, height: 2000, mode: 'canvas' })}>扩大画布</button><output data-testid="view-state">{JSON.stringify({ zoom: state.zoom, offset: state.canvasOffset, undo: state.undoStack.length })}</output><CanvasViewport /></>
}
const view = () => JSON.parse(screen.getByTestId('view-state').textContent!)
const flush = () => { act(() => { vi.runOnlyPendingTimers() }); act(() => { vi.runOnlyPendingTimers() }) }

beforeEach(() => {
  canvasHeight = 492
  resizeCallbacks.clear()
  vi.useFakeTimers()
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
  vi.stubGlobal('ResizeObserver', class {
    constructor(private callback: () => void) { resizeCallbacks.add(callback) }
    observe() {}
    disconnect() { resizeCallbacks.delete(this.callback) }
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.classList.contains('canvas-area') ? 620 : 0 })
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) { return this.classList.contains('canvas-area') ? canvasHeight : 0 })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const height = this.classList.contains('ai-composer') ? this.classList.contains('is-minimized') ? 40 : 160 : 0
    return { x: 0, y: 0, width: 620, height, left: 0, top: 0, right: 620, bottom: height, toJSON() {} }
  })
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })

test('fits on startup and centers within the full viewport with the floating composer open', () => {
  render(<EditorProvider><Harness /></EditorProvider>)
  flush()
  expect(view().zoom).toBeCloseTo(73.6)
  expect(view()).toMatchObject({ offset: { x: 0, y: 0 }, undo: 0 })
})

test('100 percent shortcut stays at actual pixels instead of immediately fitting again', () => {
  render(<EditorProvider><Harness /></EditorProvider>)
  flush()
  fireEvent.keyDown(window, { key: '1', ctrlKey: true })
  flush()
  expect(view().zoom).toBe(100)
})

test('follows canvas container resizing while in fit mode', () => {
  render(<EditorProvider><Harness /></EditorProvider>)
  flush()
  canvasHeight = 700
  act(() => resizeCallbacks.forEach((callback) => callback()))
  flush()
  expect(view().zoom).toBe(100)
})

test('keeps manual zoom during container resizing and restores fitting with Ctrl+0', () => {
  render(<EditorProvider><Harness /></EditorProvider>)
  flush()
  fireEvent.click(screen.getByRole('button', { name: '放大' }))
  canvasHeight = 700
  act(() => resizeCallbacks.forEach((callback) => callback()))
  flush()
  expect(view().zoom).toBeCloseTo(83.6)
  fireEvent.keyDown(window, { key: '0', ctrlKey: true })
  flush()
  expect(view().zoom).toBe(100)
})

test('commits the typed zoom on Enter or blur and restores the current zoom on Escape', () => {
  render(<EditorProvider><Harness /></EditorProvider>)
  flush()
  const input = screen.getByRole('spinbutton', { name: '画布缩放百分比' })
  act(() => input.focus())
  fireEvent.change(input, { target: { value: '125.5' } })
  expect(view().zoom).toBeCloseTo(73.6)
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(view().zoom).toBe(125.5)

  act(() => input.focus())
  fireEvent.change(input, { target: { value: '500' } })
  act(() => input.blur())
  expect(view().zoom).toBe(400)
  expect(input).toHaveValue(400)

  act(() => input.focus())
  fireEvent.change(input, { target: { value: '25' } })
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(input).toHaveValue(400)
  expect(view().zoom).toBe(400)

  fireEvent.click(screen.getByRole('button', { name: '缩小' }))
  expect(input).toHaveValue(390)
  fireEvent.click(screen.getByRole('button', { name: '适应画布' }))
  expect(input).toHaveValue(73.6)
})

test('preserves the fitted view when minimizing and reopening the floating composer', () => {
  render(<EditorProvider><Harness /></EditorProvider>)
  flush()
  const fitted = view()
  fireEvent.click(screen.getByRole('button', { name: '最小化 AI 对话框' }))
  flush()
  expect(view()).toEqual(fitted)
  fireEvent.click(screen.getByRole('button', { name: '适应画布' }))
  expect(view()).toEqual(fitted)
  fireEvent.click(screen.getByRole('button', { name: '展开 AI 对话框' }))
  flush()
  expect(view()).toEqual(fitted)
})

test('keeps a manually panned view during composer and container changes', () => {
  const { container } = render(<EditorProvider><Harness /></EditorProvider>)
  flush()
  fireEvent.click(screen.getByText('平移工具'))
  const board = container.querySelector('.artboard')!
  fireEvent.pointerDown(board, { pointerId: 1, clientX: 100, clientY: 100, button: 0 })
  fireEvent.pointerMove(board, { pointerId: 1, clientX: 150, clientY: 130 })
  fireEvent.pointerUp(board, { pointerId: 1, clientX: 150, clientY: 130 })
  const before = view()
  expect(before.offset).toEqual({ x: 50, y: 30 })
  const reopenComposer = screen.getByRole('button', { name: '展开 AI 对话框' })
  canvasHeight = 700
  act(() => resizeCallbacks.forEach((callback) => callback()))
  flush()
  expect(view()).toEqual(before)
  fireEvent.click(reopenComposer)
  flush()
  expect(view()).toEqual(before)
})


test('fits the resized canvas even after manual zoom and can fit below ten percent', () => {
  render(<EditorProvider><Harness /></EditorProvider>)
  flush()
  fireEvent.click(screen.getByRole('button', { name: '放大' }))
  fireEvent.click(screen.getByText('扩大画布'))
  flush()

  expect(view().zoom).toBeGreaterThan(0)
  expect(view().zoom).toBeLessThan(5)
  expect(view().offset).toEqual({ x: 0, y: 0 })
  const fitted = view()
  fireEvent.click(screen.getByRole('button', { name: '放大' }))
  fireEvent.click(screen.getByRole('button', { name: '适应画布' }))
  expect(view()).toEqual(fitted)
})
