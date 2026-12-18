import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { EditorProvider, useEditor, type EditorState } from '../state/editor'
import { AppShell } from '../app/AppShell'
import { Resvg } from '@resvg/resvg-js'
import * as raster from './rasterTools'
import { createSelection } from './selectionGeometry'
import * as tauri from '@tauri-apps/api/core'
import { encodeProject, decodeProject } from '../document/projectFormat'
import * as documentIO from './documentIO'

vi.mock('@tauri-apps/api/core', { spy: true })
afterEach(() => {
  vi.mocked(tauri.isTauri).mockReset()
  vi.mocked(tauri.invoke).mockReset()
  vi.restoreAllMocks()
})
let latest: EditorState
function Probe() {
  const {state,dispatch}=useEditor(); latest=state
  return <>
    <button onClick={()=>dispatch({type:'commit-brush-stroke',stroke:{
      id:'paint-selection',layerId:state.selectedLayerId,mode:'paint',points:[{x:30,y:30},{x:110,y:30}],
      size:12,opacity:100,hardness:100,smoothing:0,flow:100,color:'#ff0000'
    }})}>画到画板外</button>
    <button onClick={()=>dispatch({type:'commit-selection',selection:createSelection('rectangle',{x:20,y:20,width:30,height:40})})}>准备菜单选区</button>
    <button onClick={()=>dispatch({type:'toggle-layer-lock',id:state.selectedLayerId})}>锁定菜单图层</button>
    <button onClick={()=>dispatch({type:'set-composer-minimized',minimized:true})}>收起菜单AI</button>
    <button onClick={()=>dispatch({type:'undo'})}>撤销菜单操作</button>
    <button onClick={() => {
      dispatch({ type: 'create-clipping', id: 'art' })
      dispatch({ type: 'toggle-layer-lock', id: 'art' })
      dispatch({ type: 'select-layer', id: 'original' })
    }}>准备锁定的剪贴链</button>
  </>
}
function mount(){render(<EditorProvider><AppShell/><Probe/></EditorProvider>);fireEvent.click(screen.getByText('准备菜单选区'))}
function open(){fireEvent.contextMenu(screen.getByLabelText('主画布'),{clientX:500,clientY:280});return screen.getByRole('menu',{name:'选区操作'})}
function action(name:string){fireEvent.click(within(open()).getByRole('menuitem',{name}))}

it('shows a grouped portal menu with pixel dimensions and real selection actions',()=>{
  mount();const menu=open()
  expect(menu.parentElement).toBe(document.body)
  for (const name of ['复制选区', '粘贴', '自由变换', '填充颜色', '画布视图']) {
    expect(within(menu).getByRole('menuitem', { name })).toBeEnabled()
  }
  expect(within(menu).getAllByRole('separator').length).toBeGreaterThanOrEqual(3)
  expect(within(menu).getByText('150 × 250 px')).toBeInTheDocument()
  expect(within(menu).queryByText('关闭菜单')).toBeNull()
  expect(within(menu).getByRole('menuitem',{name:'AI 局部修改'})).toHaveFocus()
})
it('opens from the selection resize handles as well as the canvas surface',()=>{
  mount();fireEvent.click(screen.getByLabelText('工具组：选区'))
  fireEvent.contextMenu(screen.getByRole('button',{name:'调整选区nw'}),{clientX:500,clientY:280})
  expect(screen.getByRole('menu',{name:'选区操作'})).toBeInTheDocument()
})
it('Escape and outside press close only the menu; arrows navigate without moving the canvas',()=>{
  mount();const before=latest.selection,menu=open()
  fireEvent.keyDown(document.activeElement!,{key:'ArrowDown'})
  expect(within(menu).getByRole('menuitem',{name:'内容识别填充'})).toHaveFocus()
  fireEvent.keyDown(document.activeElement!,{key:'Escape'})
  expect(screen.queryByRole('menu',{name:'选区操作'})).toBeNull();expect(latest.selection).toEqual(before);expect(latest.selectionVisible).toBe(true)
  open();fireEvent.pointerDown(document.body);expect(screen.queryByRole('menu',{name:'选区操作'})).toBeNull()
  open();fireEvent.pointerDown(screen.getByLabelText('主画布'));expect(screen.queryByRole('menu',{name:'选区操作'})).toBeNull()
})
it('inverts, expands, contracts, selects all and deselects through real editor commands',()=>{
  mount();const original=latest.selection
  action('反向选择');expect(latest.selection.path).not.toEqual(original.path)
  fireEvent.click(screen.getByText('撤销菜单操作'));expect(latest.selection).toEqual(original)
  action('扩展选区');expect(latest.selection.rect.width).toBeGreaterThan(original.rect.width)
  fireEvent.click(screen.getByText('撤销菜单操作'));action('收缩选区');expect(latest.selection.rect.width).toBeLessThan(original.rect.width)
  action('全部选择');expect(latest.selection.rect).toEqual({x:0,y:0,width:100,height:100})
  action('取消选择');expect(latest.selectionVisible).toBe(false)
})
it('creates a mask once and never silently replaces an existing mask',()=>{
  mount();action('从选区创建蒙版');const mask=latest.layerMasks[latest.selectedLayerId]
  expect(mask?.selection).toBeTruthy()
  expect(within(open()).getByRole('menuitem',{name:'从选区创建蒙版'})).toBeDisabled()
  expect(latest.layerMasks[latest.selectedLayerId]).toEqual(mask)
})
it('opens selection refinement and routes AI editing to the composer without starting a job',async()=>{
  mount();action('选择并遮住');expect(screen.getByRole('group',{name:'选择并遮住工作区'})).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button',{name:'取消'}))
  fireEvent.click(screen.getByText('收起菜单AI'));action('AI 局部修改')
  expect(latest.composerMinimized).toBe(false);expect(latest.composerMode).toBe('edit')
  await waitFor(()=>expect(screen.getByRole('textbox',{name:'AI 操作'})).toHaveFocus());expect(latest.isGenerating).toBe(false)
})
it('disables pixel writes for a locked layer but keeps selection operations usable',()=>{
  mount();fireEvent.click(screen.getByText('锁定菜单图层'));const menu=open()
  for(const name of ['内容识别填充','从选区创建蒙版'])expect(within(menu).getByRole('menuitem',{name})).toBeDisabled()
  expect(within(menu).getByRole('menuitem',{name:'反向选择'})).toBeEnabled()
})
it('preserves text-copy menus instead of opening a canvas menu on the composer input',()=>{
  mount();const input=screen.getByRole('textbox',{name:'AI 操作'}) as HTMLTextAreaElement
  fireEvent.change(input,{target:{value:'选中的文字'}});input.focus();input.setSelectionRange(0,3);fireEvent.contextMenu(input,{clientX:400,clientY:500})
  expect(screen.queryByRole('menu',{name:'选区操作'})).toBeNull()
  expect(screen.getByRole('menuitem',{name:'复制'})).toBeInTheDocument()
})
it('closes on scrolling or selection changes and clamps near the viewport edge',()=>{
  mount();vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue({left:0,top:0,width:244,height:360,right:244,bottom:360,x:0,y:0,toJSON(){}})
  fireEvent.contextMenu(screen.getByLabelText('主画布'),{clientX:window.innerWidth-1,clientY:window.innerHeight-1})
  expect(screen.getByRole('menu',{name:'选区操作'})).toHaveStyle({left:`${window.innerWidth-252}px`,top:`${window.innerHeight-368}px`})
  fireEvent.scroll(window);expect(screen.queryByRole('menu',{name:'选区操作'})).toBeNull()
  open();fireEvent.click(screen.getByText('准备菜单选区'));expect(screen.queryByRole('menu',{name:'选区操作'})).toBeNull()
})
it('opens current layer styles from a selection without consuming the selection',()=>{
 mount();const selection=latest.selection
 action('当前图层的混合选项…')
 expect(within(screen.getByRole('dialog',{name:'图层样式'})).getByText(/作用范围：整个图层/)).toBeInTheDocument()
 expect(latest.selection).toEqual(selection);expect(latest.selectionVisible).toBe(true)
 expect(latest.layers[0].effects).toBeUndefined()
})
it('offers layer styles without a selection and disables them on locked layers',()=>{
 render(<EditorProvider><AppShell/><Probe/></EditorProvider>)
 fireEvent.contextMenu(screen.getByLabelText('主画布'),{clientX:500,clientY:280})
 const menu=screen.getByRole('menu',{name:'画布图层操作'})
 expect(within(menu).getByRole('menuitem',{name:'当前图层的混合选项…'})).toBeEnabled()
  expect(within(menu).getByRole('menuitem',{name:'复制当前图层'})).toBeEnabled()
  expect(within(menu).getByRole('menuitem',{name:'粘贴'})).toBeEnabled()
 expect(within(menu).queryByRole('menuitem',{name:'扩展选区'})).not.toBeInTheDocument()
 fireEvent.keyDown(menu,{key:'Escape'});fireEvent.click(screen.getByText('锁定菜单图层'))
 fireEvent.contextMenu(screen.getByLabelText('主画布'),{clientX:500,clientY:280})
 expect(screen.getByRole('menuitem',{name:'当前图层的混合选项…'})).toBeDisabled()
})

it('executes a view submenu command and returns focus to the canvas', () => {
  mount()
  const view = within(open()).getByRole('menuitem', { name: '画布视图' })
  fireEvent.pointerEnter(view)
  fireEvent.click(screen.getByRole('menuitem', { name: '实际像素（100%）' }))
  expect(latest.zoom).toBe(100)
  expect(screen.queryByRole('menu', { name: '选区操作' })).toBeNull()
  expect(screen.getByLabelText('主画布')).toHaveFocus()
})

it('pastes text as a new top layer without breaking a locked clipping chain', async () => {
  mount()
  fireEvent.click(screen.getByText('准备锁定的剪贴链'))
  const before = latest
  expect(before.layers[0]).toMatchObject({ clipBaseId: before.selectedLayerId, locked: true })
  expect(fireEvent.paste(screen.getByLabelText('主画布'), {
    clipboardData: { files: [], items: [], getData: () => '第一行\r\n第二行' },
  })).toBe(false)
  await waitFor(() => expect(latest.canvasTexts).toHaveLength(before.canvasTexts.length + 1))
  expect(latest.canvasTexts.at(-1)).toMatchObject({ layerId: latest.selectedLayerId, text: '第一行\n第二行' })
  expect(latest.layers[0]).toMatchObject({ id: latest.selectedLayerId, kind: 'text', textObjectId: latest.canvasTexts.at(-1)?.id })
  expect(latest.layers.slice(1)).toEqual(before.layers)
  expect(latest.undoStack).toHaveLength(before.undoStack.length + 1)
  fireEvent.click(screen.getByText('撤销菜单操作'))
  expect(latest.canvasTexts).toEqual(before.canvasTexts)
  expect(latest.layers).toEqual(before.layers)
})

it('pastes clipboard images at their original pixel size without resizing the document', async () => {
  const bytes = new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="6" height="5"><rect width="6" height="5" fill="red"/></svg>').render().asPng()
  vi.spyOn(documentIO, 'readImageMetadata').mockResolvedValue({ width: 6, height: 5 })
  mount()
  const before = latest
  fireEvent.paste(screen.getByLabelText('主画布'), {
    clipboardData: { files: [new File([new Uint8Array(bytes)], 'clipboard.png', { type: 'image/png' })], items: [], getData: () => 'fallback text' },
  })
  await waitFor(() => expect(latest.layers).toHaveLength(before.layers.length + 1))
  expect(latest.layers[0].id).toBe(latest.selectedLayerId)
  expect(latest.selectionVisible).toBe(false)
  expect(latest.layers.slice(1)).toEqual(before.layers)
  expect(latest.layers[0].rasterBounds).toEqual({ x: 247, y: 310, width: 6, height: 5 })
  expect(latest.documentWidth).toBe(before.documentWidth)
  expect(latest.documentHeight).toBe(before.documentHeight)
  expect(latest.canvasTexts).toEqual(before.canvasTexts)
  fireEvent.click(screen.getByText('撤销菜单操作'))
  expect(latest.layers).toEqual(before.layers)
  expect(latest.selectionVisible).toBe(before.selectionVisible)
})

it('waits for a selection copy before pasting it into a selected new layer', async () => {
  const png = new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="3" height="4"><rect width="3" height="4" fill="red"/></svg>').render().asPng()
  vi.spyOn(raster, 'rasterizeSvgPixels').mockResolvedValue({
    width: 10, height: 10, data: new Uint8ClampedArray(400).fill(255),
  })
  const encode = vi.spyOn(raster, 'imageToPng').mockReturnValue(`data:image/png;base64,${png.toString('base64')}`)
  vi.spyOn(documentIO, 'readImageMetadata').mockResolvedValue({ width: 3, height: 4 })
  mount()
  const before = latest
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  vi.mocked(tauri.isTauri).mockReturnValue(true)
  let finishCopy!: () => void
  const invoke = vi.mocked(tauri.invoke).mockImplementation(async command => {
    if (command === 'write_editor_clipboard_png') await new Promise<void>(resolve => { finishCopy = resolve })
    return undefined as never
  })
  const canvas = screen.getByLabelText('主画布')
  fireEvent.keyDown(canvas, { key: 'c', metaKey: true })
  fireEvent.keyDown(canvas, { key: 'v', metaKey: true })
  await waitFor(() => expect(finishCopy).toBeTypeOf('function'))
  expect(latest.layers).toEqual(before.layers)
  expect(encode.mock.calls[0][0]).toMatchObject({ width: 3, height: 4 })
  await act(async () => finishCopy())
  await waitFor(() => expect(latest.layers).toHaveLength(before.layers.length + 1))
  expect(invoke.mock.calls.some(([command]) => command === 'read_editor_clipboard')).toBe(false)
  expect(latest.layers[0]).toMatchObject({ id: latest.selectedLayerId, name: '粘贴的图片' })
  expect(latest.layers.slice(1)).toEqual(before.layers)
  expect(latest.selectionVisible).toBe(false)
})

it('uses the browser clipboard from the context menu and leaves composer text paste alone', async () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const readText = vi.fn().mockResolvedValue('菜单粘贴')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText } })
  try {
    mount()
    const before = latest
    const input = screen.getByRole('textbox', { name: 'AI 操作' })
    expect(fireEvent.paste(input, { clipboardData: { files: [], items: [], getData: () => '提示词' } })).toBe(true)
    expect(latest.canvasTexts).toEqual(before.canvasTexts)
    action('粘贴')
    await waitFor(() => expect(latest.canvasTexts.at(-1)?.text).toBe('菜单粘贴'))
    const firstPaste = latest
    action('粘贴')
    await waitFor(() => expect(latest.layers).toHaveLength(before.layers.length + 2))
    expect(latest.layers[0]).toMatchObject({ id: latest.selectedLayerId, kind: 'text' })
    expect(latest.layers.slice(1)).toEqual(firstPaste.layers)
    expect(readText).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByText('撤销菜单操作'))
    expect(latest.layers).toEqual(firstPaste.layers)
  } finally {
    if (original) Object.defineProperty(navigator, 'clipboard', original)
    else Reflect.deleteProperty(navigator, 'clipboard')
  }
})

it.each([
  ['MacIntel', { metaKey: true }, { ctrlKey: true }],
  ['Win32', { ctrlKey: true }, { metaKey: true }],
])('uses the native clipboard once per %s shortcut and skips text input', async (platform, shortcut, wrongKey) => {
  mount()
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)
  vi.mocked(tauri.isTauri).mockReturnValue(true)
  const invoke = vi.mocked(tauri.invoke).mockImplementation(async command =>
    command === 'read_editor_clipboard' ? { text: '来自系统剪贴板' } as never : undefined as never)
  const canvas = screen.getByLabelText('主画布')
  const input = screen.getByRole('textbox', { name: 'AI 操作' })
  fireEvent.keyDown(input, { key: 'v', ...shortcut })
  fireEvent.keyDown(canvas, { key: 'v', ...wrongKey })
  fireEvent.keyDown(canvas, { key: 'v', ...shortcut })
  fireEvent.keyDown(canvas, { key: 'v', repeat: true, ...shortcut })
  await waitFor(() => expect(latest.canvasTexts.at(-1)?.text).toBe('来自系统剪贴板'))
  expect(invoke.mock.calls.filter(([command]) => command === 'read_editor_clipboard')).toHaveLength(1)
})

it('discards a pending paste after the document changes', async () => {
  mount()
  let resolve!: (result: { text: string }) => void
  vi.mocked(tauri.isTauri).mockReturnValue(true)
  vi.mocked(tauri.invoke).mockImplementation(async command => {
    if (command === 'read_editor_clipboard') return new Promise<{ text: string }>(done => { resolve = done }) as never
    return undefined as never
  })
  action('粘贴')
  fireEvent.click(screen.getByText('撤销菜单操作'))
  const contents = latest.canvasTexts
  await act(async () => resolve({ text: '这次粘贴已经过期' }))
  expect(latest.canvasTexts).toEqual(contents)
  expect(latest.notice).toContain('文档已更改')
})

it('keeps the source during Alt-drag and saves the previewed copy at its final off-board position', async () => {
  const rasterize = vi.spyOn(raster, 'rasterizeSvgPixels').mockImplementation(async svg => {
    const image = new Resvg(raster.serializeSvg(svg).source).render()
    return { width: image.width, height: image.height, data: new Uint8ClampedArray(image.pixels) }
  })
  const source = new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="250"><rect width="150" height="250" fill="red"/></svg>').render().asPng()
  vi.spyOn(raster, 'imageToPng').mockReturnValue(`data:image/png;base64,${source.toString('base64')}`)
  mount()
  fireEvent.keyDown(window, { key: 'v' })
  const before = latest
  const board = document.querySelector<HTMLElement>('.artboard')!
  vi.spyOn(board, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 500, 625))
  const pointer = { pointerId: 7, altKey: true, button: 0, clientY: 200 }
  fireEvent.pointerDown(board, { ...pointer, clientX: 150 })
  fireEvent.pointerMove(board, { ...pointer, clientX: 400, buttons: 1 })
  await waitFor(() => expect(board.querySelector('[data-selection-copy]')).toHaveAttribute('x', '350'))
  expect(board.querySelectorAll('[data-layer-raster] image')).toHaveLength(0)
  fireEvent.pointerMove(board, { ...pointer, clientX: 600, clientY: 225, shiftKey: true, buttons: 1 })
  fireEvent.pointerUp(board, { ...pointer, clientX: 600, clientY: 225, shiftKey: true })
  await waitFor(() => expect(latest.layers).toHaveLength(before.layers.length + 1))
  expect(rasterize).toHaveBeenCalledOnce()
  expect(latest.layers.slice(1)).toEqual(before.layers)
  expect(latest.layers[0].rasterBounds).toEqual({ x: 550, y: 125, width: 150, height: 250 })
  expect(board.querySelector('[data-selection-copy]')).toBeNull()
  const reopened = decodeProject(await encodeProject(latest, { id: 'alt-copy', name: '选区副本' }))
  expect(reopened.document.layers[0]).toMatchObject({ source: latest.layers[0].source, rasterBounds: latest.layers[0].rasterBounds })
  fireEvent.click(screen.getByText('撤销菜单操作'))
  expect(latest.layers).toEqual(before.layers)
  expect(latest.selectionVisible).toBe(true)
})

it('copies only selected pixels to a new layer and can undo in one step',async()=>{
  const rasterize=vi.spyOn(raster,'rasterizeSvgPixels').mockImplementation(async svg=>{
    const {source}=raster.serializeSvg(svg)
    const image=new Resvg(source).render()
    return {width:image.width,height:image.height,data:new Uint8ClampedArray(image.pixels)}
  })
  const encode=vi.spyOn(raster,'imageToPng').mockReturnValue('data:image/png;base64,copy')
  mount()
  const before=latest
  action('将选区复制到新图层')
  await waitFor(()=>expect(latest.layers,latest.notice??'').toHaveLength(before.layers.length+1))
  expect(rasterize).toHaveBeenCalledOnce()
  const {width,height,data}=encode.mock.calls[0][0]
  expect([width,height]).toEqual([150,250])
  expect(latest.layers[0].rasterBounds).toEqual({x:100,y:125,width,height})
  expect(data[(25*width+20)*4+3]).toBeGreaterThan(0)
  expect(latest.layers[0]).toMatchObject({id:latest.selectedLayerId,source:'data:image/png;base64,copy'})
  expect(latest.layers.slice(1)).toEqual(before.layers)
  expect(latest.undoStack).toHaveLength(before.undoStack.length+1)
  fireEvent.click(screen.getByText('撤销菜单操作'))
  expect(latest.layers).toEqual(before.layers)
})

it.each(['Delete', 'Backspace', 'context menu'])('clears only the selected pixels with %s and undoes in one step', async entry => {
  const width = 10, height = 10
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255)
  vi.spyOn(raster, 'rasterizeSvgPixels').mockResolvedValue({ width, height, data: pixels })
  const encode = vi.spyOn(raster, 'imageToPng').mockReturnValue('data:image/png;base64,selection-cleared')
  mount()
  const before = latest
  if (entry === 'context menu') action('删除选区内容')
  else fireEvent.keyDown(screen.getByLabelText('主画布'), { key: entry })
  await waitFor(() => expect(latest.layers[0].source).toBe('data:image/png;base64,selection-cleared'))
  expect(latest.layers[0].id).toBe(before.layers[0].id)
  expect(latest.layers.slice(1)).toEqual(before.layers.slice(1))
  expect(latest.selection).toBe(before.selection)
  expect(latest.selectionVisible).toBe(true)
  expect(latest.undoStack).toHaveLength(before.undoStack.length + 1)
  const output = encode.mock.calls[0][0].data
  expect(output[(3 * width + 3) * 4 + 3]).toBe(0)
  expect(Array.from(output.slice(0, 4))).toEqual([255, 255, 255, 255])
  expect(pixels[(3 * width + 3) * 4 + 3]).toBe(255)
  fireEvent.click(screen.getByText('撤销菜单操作'))
  expect(latest.layers).toEqual(before.layers)
})

it('keeps keyboard deletion inside text fields and guards locked and empty selections', () => {
  const decode = vi.spyOn(raster, 'rasterizeSvgPixels')
  mount()
  const before = latest
  const input = screen.getByRole('textbox', { name: 'AI 操作' })
  expect(fireEvent.keyDown(input, { key: 'Backspace' })).toBe(true)
  expect(decode).not.toHaveBeenCalled()
  expect(latest.layers).toEqual(before.layers)
  fireEvent.click(screen.getByText('锁定菜单图层'))
  const lockedLayers = latest.layers
  const menu = open()
  expect(within(menu).getByRole('menuitem', { name: '删除选区内容' })).toBeDisabled()
  fireEvent.keyDown(menu, { key: 'Escape' })
  fireEvent.keyDown(screen.getByLabelText('主画布'), { key: 'Delete' })
  expect(latest.layers).toEqual(lockedLayers)
  expect(decode).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('锁定菜单图层'))
  action('取消选择')
  fireEvent.click(screen.getByLabelText('工具组：选区'))
  const layersWithoutSelection = latest.layers
  fireEvent.keyDown(screen.getByLabelText('主画布'), { key: 'Delete' })
  expect(latest.layers).toBe(layersWithoutSelection)
  expect(latest.notice).toBe('请先建立有效选区')
})

it('places every dropped picture in the original document and keeps the selection', async () => {
  const png = new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="6" height="5"><rect width="6" height="5" fill="red"/></svg>').render().asPng()
  vi.spyOn(documentIO,'readImageMetadata').mockResolvedValue({width:6,height:5})
  mount()
  const before = latest
  const files = ['first.png','second.png'].map(name=>new File([new Uint8Array(png)],name,{type:'image/png'}))
  fireEvent.drop(screen.getByLabelText('主画布'),{dataTransfer:{files,types:['Files']}})
  await waitFor(()=>expect(latest.layers).toHaveLength(before.layers.length+2))
  expect(latest.layers.slice(0,2).map(l=>l.name)).toEqual(['second.png','first.png'])
  expect(latest.selection).toEqual(before.selection)
  expect(latest.selectionVisible).toBe(true)
})

it('keeps selected pixels and history intact when the clipboard rejects a cut',async()=>{
  vi.spyOn(raster,'rasterizeSvgPixels').mockResolvedValue({width:10,height:10,data:new Uint8ClampedArray(400).fill(255)})
  vi.spyOn(raster,'imageToPng').mockReturnValue('data:image/png;base64,eA==')
  mount()
  const before=latest
  vi.mocked(tauri.isTauri).mockReturnValue(true)
  vi.mocked(tauri.invoke).mockImplementation(async command=>{
    if(command==='write_editor_clipboard_png') throw new Error('clipboard unavailable')
    return undefined as never
  })
  fireEvent.keyDown(screen.getByLabelText('主画布'),{key:'x',ctrlKey:true})
  await waitFor(()=>expect(latest.notice).toContain('clipboard unavailable'))
  expect(latest.layers).toBe(before.layers)
  expect(latest.undoStack).toBe(before.undoStack)
})

it.each([false,true])('clears the painted region and preserves off-board ink, blank=%s',async blank=>{
  vi.spyOn(raster,'rasterizeSvgPixels').mockImplementation(async svg=>{
    const image=new Resvg(raster.serializeSvg(svg).source).render()
    return {width:image.width,height:image.height,data:new Uint8ClampedArray(image.pixels)}
  })
  const encode=vi.spyOn(raster,'imageToPng').mockReturnValue('data:image/png;base64,paint')
  mount()
  if(blank) fireEvent.click(screen.getByLabelText('新建文档标签'))
  fireEvent.click(screen.getByText('画到画板外'))
  fireEvent.click(screen.getByText('准备菜单选区'))
  const before=latest
  fireEvent.keyDown(screen.getByLabelText('主画布'),{key:'Delete'})
  await waitFor(()=>expect(latest.brushStrokes).toHaveLength(0))
  const image=encode.mock.calls[0][0]
  const pixel=(fraction:number)=>image.data[(Math.round(before.documentHeight*.3)*image.width+Math.round(before.documentWidth*fraction))*4+3]
  expect(pixel(.35)).toBe(0)
  expect(pixel(1.05)).toBe(255)
  expect(latest.layers[0].rasterBounds?.width).toBe(image.width)
  expect(latest.sceneOrder).not.toContain('paint-selection')
  fireEvent.click(screen.getByText('撤销菜单操作'))
  expect(latest.brushStrokes).toEqual(before.brushStrokes)
  expect(latest.layers).toEqual(before.layers)
})
