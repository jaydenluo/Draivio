import { installComposerIntentFixture } from '../test/composerIntentFixture'
vi.mock('../ai/planning/semanticIntent', async () => ({understandIntent:(await import('../test/composerIntentFixture')).fixtureUnderstandIntent}))
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { vi,beforeEach, describe, expect, it } from 'vitest'
beforeEach(installComposerIntentFixture)
import { EditorProvider, useEditor, type EditorState } from '../state/editor'
import { CanvasViewport } from '../canvas/CanvasViewport'
import { AIComposer } from './AIComposer'
let latest: EditorState
function Observe() { const { state, dispatch } = useEditor(); latest = state; return <><button onClick={() => dispatch({type:'set-composer-placement',placement:state.composerPlacement === 'right' ? 'floating' : 'right'})}>停靠测试</button><button onClick={() => dispatch({type:'toggle-layer-lock',id:'art'})}>锁定测试</button></> }
function mount() { render(<EditorProvider><AIComposer/><Observe/></EditorProvider>);  }
function input(value:string) { fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value}}) }
describe('Composer one sentence edits',()=>{
 it('keeps a submitted plan available when pressing the canvas minimizes the composer', async () => {
  render(<EditorProvider><CanvasViewport /></EditorProvider>)
  input('向右10像素然后旋转15度')
  fireEvent.click(screen.getByRole('button', { name: '执行 AI 操作' }))
  const canvas = screen.getByLabelText('主画布')
  const pointer = { pointerId: 1, button: 0, clientX: 1200, clientY: 50 }
  fireEvent.pointerDown(canvas, pointer)
  fireEvent.pointerUp(canvas, pointer)
  expect(screen.queryByRole('region', { name: 'AI 操作' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '展开 AI 对话框' }))
  const composer = screen.getByRole('region', { name: 'AI 操作' })
  expect(await within(composer).findByRole('button', { name: '确认执行计划' })).toBeEnabled()
 })
 it('confirms a plan, applies two changes directly and undoes once',async()=>{mount();input('向右10像素然后旋转15度');const before=latest.layers;const undoLength=latest.undoStack.length;fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}));expect(latest.layers).toBe(before);expect(await screen.findByLabelText('编辑计划预览')).toBeInTheDocument();fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}));await waitFor(()=>expect(latest.layers.find(l=>l.id==='art')?.transform?.rotation).toBe(15));expect(latest.layers.find(l=>l.id==='art')?.transform?.rect.x).toBe(2);expect(latest.undoStack).toHaveLength(undoLength+1);expect(screen.queryByRole('region',{name:'编辑效果预览'})).not.toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'撤销本次编辑'}));expect(latest.layers).toEqual(before);expect(screen.getByRole('textbox',{name:'AI 操作'})).toHaveFocus()})
 it('sends with Enter, keeps IME and Shift+Enter from submitting, and cancellation writes nothing',async()=>{mount();input('删除当前图层');const before=latest.layers;const box=screen.getByRole('textbox',{name:'AI 操作'});fireEvent.keyDown(box,{key:'Enter',shiftKey:true});expect(screen.queryByLabelText('编辑计划预览')).not.toBeInTheDocument();fireEvent.keyDown(box,{key:'Enter',isComposing:true});expect(screen.queryByLabelText('编辑计划预览')).not.toBeInTheDocument();fireEvent.keyDown(box,{key:'Enter'});expect(await screen.findByLabelText('编辑计划预览')).toHaveTextContent('更改内容');fireEvent.click(screen.getByRole('button',{name:'取消计划'}));expect(latest.layers).toBe(before)})
 it('infers scope automatically and preserves floating/docked controls',()=>{mount();expect(screen.queryByRole('combobox',{name:'智能操作作用对象'})).not.toBeInTheDocument();expect(screen.queryByLabelText('AI 自动识别')).not.toBeInTheDocument();expect(screen.queryByRole('button',{name:'更多 AI 设置'})).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'添加图片'})).toBeInTheDocument();fireEvent.click(screen.getByText('停靠测试'));expect(screen.getByRole('region',{name:'AI 操作'})).toHaveAttribute('data-placement','right');fireEvent.click(screen.getByText('停靠测试'));expect(screen.getByRole('region',{name:'AI 操作'})).toHaveAttribute('data-placement','floating')})
 it('rejects a plan after the target changes',async()=>{render(<EditorProvider><AIComposer/><Observe/></EditorProvider>);expect(screen.queryByRole('combobox',{name:'智能操作作用对象'})).not.toBeInTheDocument();input('向右10像素');fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}));await screen.findByLabelText('编辑计划预览');fireEvent.click(screen.getByText('锁定测试'));const before=latest.layers;fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}));expect(screen.getByText('文档已更改，请重新预览计划')).toBeInTheDocument();expect(latest.layers).toBe(before);expect(screen.queryByRole('region',{name:'编辑效果预览'})).not.toBeInTheDocument()})
 it('rolls back a locked target rather than claiming success',async()=>{mount();fireEvent.click(screen.getByText('锁定测试'));input('向右10像素然后旋转15度');const before=latest.layers;fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}));fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}));await waitFor(()=>expect(screen.getByText('执行失败')).toBeInTheDocument());expect(latest.layers).toBe(before)})
})
