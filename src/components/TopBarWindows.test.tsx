import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { EditorProvider } from '../state/editor'
import { TopBar } from './TopBar'
import { ToolWorkspaceSlot } from './ToolWorkspace'

afterEach(() => vi.restoreAllMocks())

test('opens board settings in the toolbar and restores focus on close', () => {
  render(<EditorProvider><TopBar /><div role="toolbar" aria-label="工具选项"><ToolWorkspaceSlot target="controls" /></div></EditorProvider>)
  fireEvent.click(screen.getByRole('menuitem',{name:'工具'}))
  fireEvent.click(screen.getByRole('menuitem',{name:'画板管理'}))
  const controls = screen.getByRole('group', {name:'画板管理'})
  expect(screen.getByRole('toolbar',{name:'工具选项'})).toContainElement(controls)
  fireEvent.click(within(controls).getByRole('button',{name:'完成'}))
  expect(controls).not.toBeInTheDocument()
  expect(screen.getByRole('toolbar',{name:'快捷操作'})).toHaveFocus()
})

test('document canvas size opens an independent window from its image menu', () => {
  render(<EditorProvider><TopBar /><div role="toolbar" aria-label="工具选项"><ToolWorkspaceSlot target="controls" /></div></EditorProvider>)
  fireEvent.click(screen.getByRole('menuitem',{name:'图像'}))
  fireEvent.click(screen.getByRole('menuitem',{name:'画布大小'}))
  const child = screen.getByRole('dialog',{name:'文档尺寸设置'})
  expect(child.closest('.app-titlebar')).toBeNull()
  expect(child.parentElement?.parentElement).toBe(document.body)
  fireEvent.keyDown(child,{key:'Escape'})
  expect(child).not.toBeInTheDocument()
})

test('board duplication opens in the toolbar and Escape returns to board controls',()=>{
 render(<EditorProvider><TopBar/><div role="toolbar" aria-label="工具选项"><ToolWorkspaceSlot target="controls" /></div></EditorProvider>)
 fireEvent.click(screen.getByRole('menuitem',{name:'工具'}))
 fireEvent.click(screen.getByRole('menuitem',{name:'画板管理'}))
 const parent=screen.getByRole('group',{name:'画板管理'})
 fireEvent.click(within(parent).getByRole('button',{name:'复制规格'}))
 const child=screen.getByRole('group',{name:'画板规格复制'})
 expect(parent).toContainElement(child)
 fireEvent.keyDown(child,{key:'Escape'})
 expect(child).not.toBeInTheDocument()
 expect(parent).toBeInTheDocument()
})

test('account window also escapes the header and dismisses on outside click', () => {
  render(<EditorProvider><TopBar /><div role="toolbar" aria-label="工具选项"><ToolWorkspaceSlot target="controls" /></div></EditorProvider>)
  fireEvent.click(screen.getByRole('button',{name:'账户设置'}))
  const panel=screen.getByRole('dialog',{name:'账户设置'})
  expect(panel.parentElement).toBe(document.body)
  expect(panel.style.position).toBe('fixed')
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('dialog',{name:'账户设置'})).toBeNull()
})
