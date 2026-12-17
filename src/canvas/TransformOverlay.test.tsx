import { ToolWorkspaceProvider, ToolWorkspaceSlot } from '../components/ToolWorkspace'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { TransformOverlay, type TransformDraft } from './TransformOverlay'

const draft: TransformDraft = { kind: 'transform', rect: { x: 10, y: 10, width: 70, height: 70 }, rotation: 0, flipX: false, flipY: false }

test('transform has eight resize handles and real rotation/flip controls', () => {
  const change = vi.fn(), commit = vi.fn(), cancel = vi.fn()
  render(<TransformOverlay draft={draft} onChange={change} onCommit={commit} onCancel={cancel} toPoint={(x, y) => ({ x, y })} />)
  expect(screen.getAllByRole('button', { name: /^变换控制点/ })).toHaveLength(8)
  fireEvent.click(screen.getByRole('button', { name: '水平翻转' }))
  expect(change).toHaveBeenCalledWith({ ...draft, flipX: true })
  fireEvent.change(screen.getByRole('spinbutton', { name: '变换旋转角度' }), { target: { value: '30' } })
  expect(change).toHaveBeenCalledWith({ ...draft, rotation: 30 })
  fireEvent.click(screen.getByRole('button', { name: '确认变换' }))
  expect(commit).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: '取消变换' }))
  expect(cancel).toHaveBeenCalledOnce()
})

test('resizing a rotated east handle follows its visual axis and fixes the opposite edge', () => {
  const change = vi.fn()
  render(<TransformOverlay draft={{ ...draft, rotation: 90 }} onChange={change} onCommit={vi.fn()} onCancel={vi.fn()} toPoint={(x, y) => ({ x, y })} />)
  const east = screen.getByRole('button', { name: '变换控制点e' })
  fireEvent.pointerDown(east, { pointerId: 1, clientX: 0, clientY: 0 })
  fireEvent.pointerMove(east, { pointerId: 1, clientX: 0, clientY: 10 })
  const rect = change.mock.lastCall?.[0].rect
  expect(rect.width).toBeCloseTo(82.5)
  expect(rect.height).toBe(70)
  expect(rect.x).toBeCloseTo(3.75)
  expect(rect.y).toBeCloseTo(15)
})

test.each(['nw', 'ne', 'sw', 'se'])('Default resizing %s keeps the opposite corner fixed', (handle) => {
  const change = vi.fn()
  render(<TransformOverlay draft={draft} onChange={change} onCommit={vi.fn()} onCancel={vi.fn()} toPoint={(x, y) => ({ x, y })} />)
  const corner = screen.getByRole('button', { name: `变换控制点${handle}` })
  fireEvent.pointerDown(corner, { pointerId: 1, clientX: 0, clientY: 0 })
  fireEvent.pointerMove(corner, { pointerId: 1, clientX: handle.includes('w') ? 10 : -10, clientY: 0 })
  const rect = change.mock.lastCall?.[0].rect
  expect(rect.width).toBeCloseTo(60)
  expect(rect.height).toBeCloseTo(60)
  expect(rect.x).toBeCloseTo(handle.includes('w') ? 20 : 10)
  expect(rect.y).toBeCloseTo(handle.includes('n') ? 20 : 10)
})

test('Default corner resizing responds to vertical movement', () => {
  const change = vi.fn()
  render(<TransformOverlay draft={draft} onChange={change} onCommit={vi.fn()} onCancel={vi.fn()} toPoint={(x, y) => ({ x, y })} />)
  const corner = screen.getByRole('button', { name: '变换控制点se' })
  fireEvent.pointerDown(corner, { pointerId: 1, clientX: 0, clientY: 0 })
  fireEvent.pointerMove(corner, { pointerId: 1, clientX: 0, clientY: 10 })
  expect(change.mock.lastCall?.[0].rect).toEqual({ x: 10, y: 10, width: 80, height: 80 })
})

test('crop options are in the toolbar and cancel without opening a dialog', () => {
  const cancel = vi.fn(), change = vi.fn()
  render(<ToolWorkspaceProvider>
    <div role="toolbar" aria-label="工具选项"><ToolWorkspaceSlot target="controls" /></div>
    <TransformOverlay draft={{ ...draft, kind:'crop' }} onChange={change} onCommit={vi.fn()} onCancel={cancel} toPoint={(x,y)=>({x,y})} />
  </ToolWorkspaceProvider>)
  const options = screen.getByRole('group', { name: '变换操作' })
  expect(screen.getByRole('toolbar', { name: '工具选项' })).toContainElement(options)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '取消变换' }))
  expect(cancel).toHaveBeenCalledOnce()
})
