import { installComposerIntentFixture } from '../test/composerIntentFixture'
vi.mock('../ai/planning/semanticIntent', async () => ({understandIntent:(await import('../test/composerIntentFixture')).fixtureUnderstandIntent}))
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi, beforeEach, describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { EditorProvider, useEditor, type EditorState } from '../state/editor'
import { CanvasScene } from '../canvas/CanvasScene'
import { serializeExport } from '../render/serializeExport'
import { useDocumentWorkspace } from '../document/DocumentWorkspaceProvider'
import { AIComposer } from './AIComposer'
beforeEach(()=>{localStorage.clear();installComposerIntentFixture()})
let latest: EditorState
function Observe() {
 const { state, dispatch } = useEditor(); latest = state
 const { newDocument, workspace } = useDocumentWorkspace()
 return <><span data-testid="document-count">{workspace.documents.length}</span><button onClick={()=>newDocument()}>切换文档测试</button><CanvasScene state={state}/><button onClick={()=>dispatch({type:'redo'})}>重做测试</button><button onClick={()=>dispatch({type:'set-layer-opacity',id:'art',opacity:45})}>外部修改测试</button></>
}
function mount() { render(<EditorProvider><AIComposer/><Observe/></EditorProvider>);  fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'向右10像素然后旋转15度'}}); fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'})); }
async function confirm() { fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'})) }
function pixels(svg: SVGSVGElement) {
 Object.defineProperty(svg,'viewBox',{configurable:true,value:{baseVal:{x:0,y:0,width:500,height:625}}})
 const source=serializeExport(svg,{range:'canvas'}); if(!source.startsWith('<svg')) throw new Error(source.slice(0,500)); return new Resvg(source).render().pixels
}
describe('confirmed canvas edits',()=>{
 it('renders the edited canvas immediately and restores the pixels through undo/redo', async()=>{
  mount()
  const original = latest
  const basePixels = pixels(document.querySelector('.canvas-art')!)
  await confirm()
  await waitFor(()=>expect(latest.layers.find(layer=>layer.id==='art')?.transform?.rect.x).toBe(2))
  expect(screen.queryByRole('region',{name:'编辑效果预览'})).not.toBeInTheDocument()
  expect(document.querySelectorAll('.canvas-art')).toHaveLength(1)
  const resultPixels = pixels(document.querySelector('.canvas-art')!)
  expect(resultPixels).not.toEqual(basePixels)
  fireEvent.click(screen.getByRole('button',{name:'撤销本次编辑'}))
  expect(latest.layers).toEqual(original.layers)
  expect(pixels(document.querySelector('.canvas-art')!)).toEqual(basePixels)
  fireEvent.click(screen.getByText('重做测试'))
  expect(pixels(document.querySelector('.canvas-art')!)).toEqual(resultPixels)
 })
 it('blocks an executing plan after an external document edit', async()=>{
  mount()
  await confirm()
  fireEvent.click(screen.getByText('外部修改测试'))
  const changed = latest
  await screen.findByText('文档已更改，请重新执行')
  expect(latest.layers).toBe(changed.layers)
  expect(latest.undoStack).toBe(changed.undoStack)
 })
 it('cancels during execution without writes and ignores duplicate confirmation',async()=>{
  mount();const original=latest;const confirm=await screen.findByRole('button',{name:'确认执行计划'});fireEvent.click(confirm);fireEvent.keyDown(screen.getByRole('textbox',{name:'AI 操作'}),{key:'Enter'})
  fireEvent.click(screen.getByRole('button',{name:'停止当前任务'}));await waitFor(()=>expect(screen.getByText('已取消')).toBeInTheDocument())
  expect(latest.layers).toBe(original.layers);expect(latest.undoStack).toBe(original.undoStack);expect(screen.queryByRole('region',{name:'编辑效果预览'})).not.toBeInTheDocument()
 })
 it('ignores repeated execute and commits only once',async()=>{
  mount();const original=latest;fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}));fireEvent.keyDown(screen.getByRole('textbox',{name:'AI 操作'}),{key:'Enter'});fireEvent.keyDown(screen.getByRole('textbox',{name:'AI 操作'}),{key:'Enter'})
  await waitFor(()=>expect(latest.layers.find(l=>l.id==='art')?.transform?.rotation).toBe(15))
  expect(latest.undoStack).toHaveLength(original.undoStack.length+1)
 })
 it.each(['minimize','prompt'] as const)('does not commit a late edit after %s abandons a running plan',async path=>{
  mount();const original=latest;fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}))
  if(path==='minimize')fireEvent.click(screen.getByRole('button',{name:'最小化 AI 对话框'}))
  if(path==='prompt')fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'向左20像素'}})
  const afterInteraction=latest
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,20))})
  expect(latest.layers).toBe(original.layers);expect(latest.undoStack).toBe(afterInteraction.undoStack);expect(screen.queryByRole('region',{name:'编辑效果预览'})).not.toBeInTheDocument()
 })
 it('never writes an executing plan to another document',async()=>{
  mount();const original=latest;fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}));fireEvent.click(screen.getByText('切换文档测试'));const other=latest
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,20))})
  expect(latest.layers).toBe(other.layers);expect(latest.layers).not.toBe(original.layers);expect(latest.undoStack).toHaveLength(0);expect(screen.queryByRole('region',{name:'编辑效果预览'})).not.toBeInTheDocument()
 })

})
