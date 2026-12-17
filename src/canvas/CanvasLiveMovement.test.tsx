import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { AppShell } from '../app/AppShell'
import { EditorProvider, useEditor } from '../state/editor'
import { createBrushStroke } from './BrushEngine'
import * as maskedEdit from '../ai/maskedEdit/workflow'
import * as raster from './rasterTools'

const red = `data:image/png;base64,${new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="red"/></svg>').render().asPng().toString('base64')}`
function Fixture({ smallImage = false }: { smallImage?: boolean }) {
  const { state, dispatch } = useEditor()
  return <><button onClick={() => dispatch({ type: 'restore-project', document: {
    documentWidth: 100, documentHeight: 100, documentBackground: 'transparent',
    layers: [{ id: 'content', name: '混合内容', className: 'layer-image', source: red, visible: true, opacity: 100, blendMode: '正常', ...(smallImage ? {
      contentWidth: 50, contentHeight: 50,
      transform: { kind: 'transform', rect: { x: 0, y: 0, width: 50, height: 50 }, rotation: 0, flipX: false, flipY: false },
    } : {}) }],
    selectedLayerId: 'content', selectedLayerIds: ['content'], selectionVisible: false,
    canvasShapes: [{ id: 'shape', layerId: 'content', kind: 'rectangle', rect: { x: 30, y: 20, width: 10, height: 10 }, color: '#00ff00', opacity: 100, strokeWidth: 0 }],
    brushStrokes: [createBrushStroke('stroke', 'paint', 'content', { x: 30, y: 50 }, { size: 8, hardness: 100, opacity: 100, flow: 100, smoothing: 0, color: '#0000ff' })],
    canvasTexts: [{ id: 'text', layerId: 'content', x: 65, y: 65, text: 'A', fontSize: 8, fontFamily: 'sans-serif', fontWeight: '400', color: '#ffffff', align: 'left' }], layerMasks: {}, sceneOrder: ['shape', 'stroke', 'text'],
  } })}>加载移动样例</button><button onClick={() => dispatch({type:'restore-project', document:{canvasTexts:[],canvasShapes:[],brushStrokes:[],sceneOrder:[]}})}>仅位图</button><button onClick={() => dispatch({ type: 'restore-project', document: { layers: [{ ...state.layers[0], id: 'cover', name: '覆盖图片' }, ...state.layers] } })}>覆盖文字</button><output data-testid="live-state">{JSON.stringify(state)}</output></>
}
function setup(tool: string, smallImage = false) {
  render(<EditorProvider><AppShell /><Fixture smallImage={smallImage} /></EditorProvider>)
  fireEvent.click(screen.getByText('加载移动样例'))
  if (tool === 'transform') {
    fireEvent.click(screen.getByLabelText('打开工具组菜单：裁剪/变换'))
    fireEvent.click(screen.getByRole('menuitem', { name: /^变换/ }))
  } else if (tool === 'move') {
    fireEvent.click(screen.getByLabelText('打开工具组菜单：选择/移动'))
    fireEvent.click(screen.getByRole('menuitem', { name: /^移动/ }))
  }
  const board = document.querySelector('.artboard') as HTMLElement
  vi.spyOn(board, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}) })
  return tool === 'transform' ? screen.getByLabelText('移动变换区域') : board
}
const current = () => JSON.parse(screen.getByTestId('live-state').textContent!)

test.each(['selection', 'move'])('%s moves selected pixels and the marquee and undoes both together', async tool => {
  const board = setup('select')
  const source = new Uint8ClampedArray(100 * 100 * 4)
  source.set([200, 30, 20, 255], (20 * 100 + 20) * 4)
  source.set([10, 20, 30, 255], (80 * 100 + 80) * 4)
  const decode = vi.spyOn(raster, 'rasterizeSvgPixels').mockResolvedValue({ width: 100, height: 100, data: source })
  const encode = vi.spyOn(raster, 'imageToPng').mockReturnValue(red)
  try {
    fireEvent.click(screen.getByRole('button', { name: '工具组：选区' }))
    fireEvent.pointerDown(board, { pointerId: 1, clientX: 10, clientY: 10, button: 0 })
    fireEvent.pointerMove(board, { pointerId: 1, clientX: 30, clientY: 30, buttons: 1 })
    fireEvent.pointerUp(board, { pointerId: 1, clientX: 30, clientY: 30 })
    if (tool === 'move') {
      fireEvent.click(screen.getByLabelText('打开工具组菜单：选择/移动'))
      fireEvent.click(screen.getByRole('menuitem', { name: /^移动/ }))
    }
    const before = current()
    fireEvent.pointerDown(board, { pointerId: 2, clientX: 20, clientY: 20, button: 0 })
    fireEvent.pointerMove(board, { pointerId: 2, clientX: 40, clientY: 30, buttons: 1 })
    expect(screen.getByLabelText('局部选区')).toHaveStyle({ left: '30%', top: '20%' })
    fireEvent.pointerUp(board, { pointerId: 2, clientX: 40, clientY: 30 })
    await waitFor(() => expect(current().undoStack).toHaveLength(before.undoStack.length + 1))
    if (tool === 'selection') {
      expect(decode).not.toHaveBeenCalled()
      expect(current().layers).toEqual(before.layers)
      expect(current().selectionRect.x).toBe(30)
      return
    }
    const output = encode.mock.calls[0][0].data
    expect(output[(20 * 100 + 20) * 4 + 3]).toBe(0)
    expect([...output.slice((30 * 100 + 40) * 4, (30 * 100 + 40) * 4 + 4)]).toEqual([200, 30, 20, 255])
    expect([...output.slice((80 * 100 + 80) * 4, (80 * 100 + 80) * 4 + 4)]).toEqual([10, 20, 30, 255])
    expect(current()).toMatchObject({ selectionVisible: true, selectionRect: { x: 30, y: 20 }, canvasOffset: before.canvasOffset })
    fireEvent.click(screen.getByRole('region', { name: '主画布' }).querySelector('[aria-label="撤销"]')!)
    expect(current().selection).toEqual(before.selection)
    expect(current().layers).toEqual(before.layers)
  } finally {
    decode.mockRestore()
    encode.mockRestore()
  }
})

test('repeatedly moves only the lifted selection and restores pixels underneath it', async () => {
  const board = setup('select')
  const data = new Uint8ClampedArray(100 * 100 * 4)
  const redPixel = [200, 20, 10, 255]
  const bluePixel = [10, 20, 200, 255]
  const index = (x: number, y: number) => (y * 100 + x) * 4
  data.set(redPixel, index(20, 20))
  data.set(bluePixel, index(40, 20))
  data.set(bluePixel, index(44, 20))
  const readSource = vi.spyOn(raster, 'rasterizeSvgPixels').mockResolvedValue({ width: 100, height: 100, data })
  const images = new Map<string, raster.PixelImage>()
  const encode = vi.spyOn(raster, 'imageToPng').mockImplementation(image => {
    const source = `${red}#${images.size}`
    images.set(source, image)
    return source
  })
  const decode = vi.spyOn(maskedEdit, 'decodePixels').mockImplementation(async source => images.get(source)!)
  const drag = (pointerId: number, fromX: number, fromY: number, toX: number, toY: number) => {
    fireEvent.pointerDown(board, { pointerId, clientX: fromX, clientY: fromY, button: 0 })
    fireEvent.pointerMove(board, { pointerId, clientX: toX, clientY: toY, buttons: 1 })
    fireEvent.pointerUp(board, { pointerId, clientX: toX, clientY: toY })
  }
  const pixel = (x: number, y: number) => {
    const image = images.get(current().layers[0].source)!
    return [...image.data.slice(index(x, y), index(x, y) + 4)]
  }
  try {
    fireEvent.click(screen.getByRole('button', { name: '工具组：选区' }))
    drag(1, 10, 10, 30, 30)
    fireEvent.keyDown(window,{key:'v'})
    await act(async () => drag(2, 20, 20, 40, 20))
    await waitFor(() => expect(current().floatingSelection?.offset).toEqual({ x: 20, y: 0 }))
    expect(pixel(40, 20)).toEqual(redPixel)
    await act(async () => drag(3, 40, 20, 60, 20))
    expect(current().floatingSelection?.offset, current().notice ?? undefined).toEqual({ x: 40, y: 0 })
    expect(pixel(40, 20)).toEqual(bluePixel)
    expect(pixel(44, 20)).toEqual(bluePixel)
    expect(pixel(60, 20)).toEqual(redPixel)
    expect(pixel(64, 20)[3]).toBe(0)
    expect(current().layers.map((layer: { id: string }) => layer.id)).toEqual(['content'])
    expect(readSource).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('region', { name: '主画布' }).querySelector('[aria-label="撤销"]')!)
    expect(pixel(40, 20)).toEqual(redPixel)
    fireEvent.keyDown(board, { key: 'Delete' })
    expect(pixel(40, 20)).toEqual(bluePixel)
    expect(pixel(44, 20)).toEqual(bluePixel)
    expect(current().floatingSelection).toBeUndefined()
  } finally {
    readSource.mockRestore()
    encode.mockRestore()
    decode.mockRestore()
  }
})

test('snaps a floating selection back with its original source and exact outline', async () => {
  const board = setup('select')
  const source = new Uint8ClampedArray(100 * 100 * 4)
  source.set([200, 30, 20, 128], (20 * 100 + 20) * 4)
  const read = vi.spyOn(raster, 'rasterizeSvgPixels').mockResolvedValue({ width: 100, height: 100, data: source })
  const encode = vi.spyOn(raster, 'imageToPng').mockReturnValue(`${red}#moved`)
  try {
    fireEvent.click(screen.getByRole('button', { name: '工具组：选区' }))
    fireEvent.pointerDown(board, { pointerId: 1, clientX: 10, clientY: 10, button: 0 })
    fireEvent.pointerUp(board, { pointerId: 1, clientX: 30, clientY: 30 })
    const original = current().selection
    fireEvent.keyDown(window,{key:'v'})
    await act(async () => {
      fireEvent.pointerDown(board, { pointerId: 2, clientX: 20, clientY: 20, button: 0 })
      fireEvent.pointerUp(board, { pointerId: 2, clientX: 45, clientY: 35 })
    })
    expect(current().floatingSelection?.offset).toEqual({ x: 25, y: 15 })
    fireEvent.pointerDown(board, { pointerId: 3, clientX: 45, clientY: 35, button: 0 })
    fireEvent.pointerMove(board, { pointerId: 3, clientX: 24, clientY: 23 })
    expect(screen.getByLabelText('吸附辅助线')).toBeInTheDocument()
    expect(screen.getByLabelText('局部选区')).toHaveStyle({ left: '10%', top: '10%' })
    fireEvent.pointerMove(board, { pointerId: 3, clientX: 24, clientY: 23, altKey: true })
    expect(screen.queryByLabelText('吸附辅助线')).toBeNull()
    expect(screen.getByLabelText('局部选区')).toHaveStyle({ left: '14%', top: '13%' })
    const encodesBeforeReturn = encode.mock.calls.length
    await act(async () => fireEvent.pointerUp(board, { pointerId: 3, clientX: 24, clientY: 23 }))
    expect(current().selection).toEqual(original)
    expect(current().floatingSelection?.offset).toEqual({ x: 0, y: 0 })
    expect(current().layers[0].source).toBe(red)
    expect(encode).toHaveBeenCalledTimes(encodesBeforeReturn)
    expect(screen.queryByLabelText('吸附辅助线')).toBeNull()
    fireEvent.click(screen.getByRole('region', { name: '主画布' }).querySelector('[aria-label="撤销"]')!)
    expect(current().floatingSelection?.offset).toEqual({ x: 25, y: 15 })
  } finally {
    read.mockRestore()
    encode.mockRestore()
  }
})

test('keeps selected pixels dragged beyond the original raster bounds', async () => {
  const board = setup('select', true)
  const source = new Uint8ClampedArray(50 * 50 * 4)
  source.set([255, 0, 0, 255], (20 * 50 + 40) * 4)
  const decode = vi.spyOn(raster, 'rasterizeSvgPixels').mockResolvedValue({ width: 50, height: 50, data: source })
  const encode = vi.spyOn(raster, 'imageToPng').mockReturnValue(red)
  try {
    const drag = (pointerId: number, fromX: number, fromY: number, toX: number, toY: number) => {
      fireEvent.pointerDown(board, { pointerId, clientX: fromX, clientY: fromY, button: 0 })
      fireEvent.pointerMove(board, { pointerId, clientX: toX, clientY: toY, buttons: 1 })
      fireEvent.pointerUp(board, { pointerId, clientX: toX, clientY: toY })
    }
    fireEvent.click(screen.getByRole('button', { name: '工具组：选区' }))
    drag(1, 35, 15, 45, 25)
    fireEvent.click(screen.getByLabelText('打开工具组菜单：选择/移动'))
    fireEvent.click(screen.getByRole('menuitem', { name: /^移动/ }))
    drag(2, 40, 20, 60, 20)
    await waitFor(() => expect(current().layers[0].rasterBounds).toEqual({ x: 0, y: 0, width: 61, height: 50 }))
    const output = encode.mock.calls.map(([image]) => image).find(image => image.width === 61)!
    expect(output.data[(20 * 61 + 40) * 4 + 3]).toBe(0)
    expect([...output.data.slice((20 * 61 + 60) * 4, (20 * 61 + 60) * 4 + 4)]).toEqual([255, 0, 0, 255])
    expect(board.querySelector('[data-layer-raster="content"] image')?.getAttribute('width')).toBe('61')
  } finally {
    decode.mockRestore()
    encode.mockRestore()
  }
})

test.each(['select', 'move'])('%s moves visible image content outside the artboard without panning', tool => {
  const board = setup(tool)
  fireEvent.pointerDown(board, { pointerId: 21, clientX: 10, clientY: 90, button: 0 })
  fireEvent.pointerUp(board, { pointerId: 21, clientX: 130, clientY: 90, altKey: true })
  const before = current()
  expect(before.layers[0].sourceOffset.x).toBeCloseTo(120)

  const grid = screen.getByRole('region', { name: '主画布' }).querySelector('.canvas-grid')!
  const capture = vi.fn()
  Object.defineProperty(board, 'setPointerCapture', { value: capture })
  fireEvent.pointerDown(grid, { pointerId: 22, clientX: 130, clientY: 90, button: 0 })
  expect(capture).toHaveBeenCalledWith(22)
  fireEvent.pointerMove(board, { pointerId: 22, clientX: 150, clientY: 90, buttons: 1, altKey: true })
  fireEvent.pointerUp(board, { pointerId: 22, clientX: 150, clientY: 90, altKey: true })

  expect(current().layers[0].sourceOffset.x).toBeCloseTo(140)
  expect(current().canvasOffset).toEqual(before.canvasOffset)
  expect(current().brushStrokes).toEqual(before.brushStrokes)
  expect(current().undoStack).toHaveLength(before.undoStack.length + 1)
})

function pixels() {
  const svg = document.querySelector('.canvas-art')!
  const image = new Resvg(new XMLSerializer().serializeToString(svg), { font: { loadSystemFonts: false } }).render()
  return (x: number, y: number) => Array.from(image.pixels.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 4))
}

test.each(['transform'])('%s previews actual image, shape and brush pixels before committing', (tool) => {
  const target = setup(tool)
  const before = current()
  const original = pixels()
  expect(original(10, 10)).toEqual([255, 0, 0, 255])
  expect(original(35, 25)).toEqual([0, 255, 0, 255])
  expect(original(30, 50)).toEqual([0, 0, 255, 255])
  fireEvent.pointerDown(target, { pointerId: 1, clientX: 10, clientY: 90, button: 0 })
  fireEvent.pointerMove(target, { pointerId: 1, clientX: 30, clientY: 90, buttons: 1 })
  const preview = pixels()
  expect(preview(10, 10)).toEqual([0, 0, 0, 0])
  expect(preview(30, 10)).toEqual([255, 0, 0, 255])
  expect(preview(55, 25)).toEqual([0, 255, 0, 255])
  expect(preview(50, 50)).toEqual([0, 0, 255, 255])
  expect(current().layers).toEqual(before.layers)
  expect(current().undoStack).toHaveLength(before.undoStack.length)
  fireEvent.pointerUp(target, { pointerId: 1, clientX: 30, clientY: 90, button: 0 })
  if (tool === 'transform') fireEvent.click(screen.getByLabelText('确认变换'))
  expect(pixels()(55, 25)).toEqual(preview(55, 25))
  expect(current().undoStack).toHaveLength(before.undoStack.length + 1)
  fireEvent.click(screen.getByRole('region', { name: '主画布' }).querySelector('[aria-label="撤销"]')!)
  expect(pixels()(35, 25)).toEqual(original(35, 25))
})

test('Escape restores the layer pixels after a live movement without creating history', () => {
  const target = setup('move')
  const before = current()
  fireEvent.pointerDown(target, { pointerId: 2, clientX: 10, clientY: 90, button: 0 })
  fireEvent.pointerMove(target, { pointerId: 2, clientX: 30, clientY: 90, buttons: 1 })
  fireEvent.keyDown(window, { key: 'Escape' })
  fireEvent.pointerUp(target, { pointerId: 2, clientX: 30, clientY: 90, button: 0 })
  expect(pixels()(10, 10)).toEqual([255, 0, 0, 255])
  expect(current().layers).toEqual(before.layers)
  expect(current().undoStack).toHaveLength(before.undoStack.length)
})


test.each(['select', 'move'])('%s moves only the clicked shape on a mixed layer, with live pixels and one undo', tool => {
  const target = setup(tool)
  const before = current()
  fireEvent.pointerDown(target, { pointerId: 3, clientX: 35, clientY: 25, button: 0 })
  fireEvent.pointerMove(target, { pointerId: 3, clientX: 55, clientY: 25, buttons: 1, altKey: true })
  expect(pixels()(35, 25)).toEqual([255, 0, 0, 255])
  expect(pixels()(55, 25)).toEqual([0, 255, 0, 255])
  expect(pixels()(30, 50)).toEqual([0, 0, 255, 255])
  expect(current().canvasShapes).toEqual(before.canvasShapes)
  fireEvent.pointerUp(target, { pointerId: 3, clientX: 55, clientY: 25, button: 0, altKey: true })
  expect(current().layers).toEqual(before.layers)
  expect(current().canvasShapes[0].rect.x).toBeCloseTo(50)
  expect(current().canvasTexts).toEqual(before.canvasTexts)
  expect(current().undoStack).toHaveLength(before.undoStack.length + 1)
  fireEvent.click(screen.getByRole('region', { name: '主画布' }).querySelector('[aria-label="撤销"]')!)
  expect(current().canvasShapes).toEqual(before.canvasShapes)
})

test.each(['select', 'move'])('%s moves the clicked brush stroke without shifting its background or shape', tool => {
  const target = setup(tool)
  const before = current()
  fireEvent.pointerDown(target, { pointerId: 4, clientX: 30, clientY: 50, button: 0 })
  fireEvent.pointerMove(target, { pointerId: 4, clientX: 50, clientY: 50, buttons: 1, altKey: true })
  expect(pixels()(30, 50)).toEqual([255, 0, 0, 255])
  expect(pixels()(50, 50)).toEqual([0, 0, 255, 255])
  expect(pixels()(35, 25)).toEqual([0, 255, 0, 255])
  fireEvent.pointerUp(target, { pointerId: 4, clientX: 50, clientY: 50, button: 0, altKey: true })
  expect(current().layers).toEqual(before.layers)
  expect(current().canvasShapes).toEqual(before.canvasShapes)
  expect(current().brushStrokes[0].points[0].x).toBe(50)
  expect(current().brushStrokes).toHaveLength(1)
})

test.each(['select', 'move'])('%s moves only the clicked text and does not create history on a stationary click', tool => {
  const target = setup(tool)
  const before = current()
  fireEvent.pointerDown(target, { pointerId: 5, clientX: 67, clientY: 69, button: 0 })
  fireEvent.pointerUp(target, { pointerId: 5, clientX: 67, clientY: 69, button: 0 })
  expect(current().undoStack).toHaveLength(before.undoStack.length)
  fireEvent.pointerDown(target, { pointerId: 6, clientX: 67, clientY: 69, button: 0 })
  fireEvent.pointerMove(target, { pointerId: 6, clientX: 82, clientY: 79, buttons: 1, altKey: true })
  expect(document.querySelector('.canvas-art [data-text="text"]')?.getAttribute('x')).toBe('80')
  fireEvent.pointerUp(target, { pointerId: 6, clientX: 82, clientY: 79, button: 0, altKey: true })
  expect(current().canvasTexts[0]).toMatchObject({ x: 80, y: 75 })
  expect(current().layers).toEqual(before.layers)
  expect(current().canvasShapes).toEqual(before.canvasShapes)
})

test.each(['select', 'move'])('%s Shift-selects two objects and moves both without moving the image', tool => {
  const board = setup(tool)
  const before = current()
  fireEvent.pointerDown(board, { pointerId: 10, clientX: 35, clientY: 25, button: 0 })
  fireEvent.pointerUp(board, { pointerId: 10, clientX: 35, clientY: 25, button: 0 })
  fireEvent.pointerDown(board, { pointerId: 11, clientX: 30, clientY: 50, button: 0, shiftKey: true })
  fireEvent.pointerUp(board, { pointerId: 11, clientX: 30, clientY: 50, button: 0, shiftKey: true })
  fireEvent.pointerDown(board, { pointerId: 12, clientX: 35, clientY: 25, button: 0 })
  fireEvent.pointerMove(board, { pointerId: 12, clientX: 45, clientY: 35, buttons: 1, altKey: true })
  expect(pixels()(45, 35)).toEqual([0, 255, 0, 255])
  expect(pixels()(40, 60)).toEqual([0, 0, 255, 255])
  expect(pixels()(10, 10)).toEqual([255, 0, 0, 255])
  fireEvent.pointerUp(board, { pointerId: 12, clientX: 45, clientY: 35, button: 0, altKey: true })
  expect(current().layers).toEqual(before.layers)
  expect(current().undoStack).toHaveLength(before.undoStack.length + 1)
  fireEvent.click(screen.getByRole('region', { name: '主画布' }).querySelector('[aria-label="撤销"]')!)
  expect(current().canvasShapes).toEqual(before.canvasShapes)
  expect(current().brushStrokes).toEqual(before.brushStrokes)
})

test.each(['select', 'move'])('%s does not drag the previously selected content when starting on empty space', tool => {
  const board = setup(tool)
  fireEvent.pointerDown(board, { pointerId: 13, clientX: 35, clientY: 25, button: 0 })
  fireEvent.pointerUp(board, { pointerId: 13, clientX: 35, clientY: 25, button: 0 })
  const before = current()
  fireEvent.pointerDown(board, { pointerId: 14, clientX: 110, clientY: 25, button: 0 })
  fireEvent.pointerMove(board, { pointerId: 14, clientX: 130, clientY: 35, buttons: 1 })
  fireEvent.pointerUp(board, { pointerId: 14, clientX: 130, clientY: 35, button: 0 })
  expect(current().layers).toEqual(before.layers)
  expect(current().canvasShapes).toEqual(before.canvasShapes)
  expect(current().undoStack).toHaveLength(before.undoStack.length)
  expect(screen.queryByLabelText('已选对象边框')).toBeNull()
})

test.each(['select', 'move'])('%s pans the canvas when dragging empty space', tool => {
  const board = setup(tool)
  expect(current().canvasOffset).toEqual({ x: 0, y: 0 })
  fireEvent.pointerDown(board, { pointerId: 18, clientX: 110, clientY: 25, button: 0 })
  fireEvent.pointerMove(board, { pointerId: 18, clientX: 130, clientY: 35, buttons: 1 })
  expect(current().canvasOffset).toEqual({ x: 20, y: 10 })
  fireEvent.pointerUp(board, { pointerId: 18, clientX: 130, clientY: 35, button: 0 })
})

test('starts a rectangular selection outside the artboard and drags across the edge', () => {
  setup('select')
  fireEvent.click(screen.getByRole('button', { name: '工具组：选区' }))
  const canvas = screen.getByRole('region', { name: '主画布' })
  const grid = canvas.querySelector('.canvas-grid')!
  fireEvent.pointerDown(grid, { pointerId: 19, clientX: 130, clientY: 10, button: 0 })
  fireEvent.pointerMove(canvas, { pointerId: 20, clientX: 140, clientY: 60, buttons: 1 })
  expect(screen.queryByLabelText('局部选区')).not.toBeInTheDocument()
  fireEvent.pointerMove(canvas, { pointerId: 19, clientX: 80, clientY: 30, buttons: 1 })
  expect(screen.getByLabelText('局部选区')).toHaveStyle({ left: '80%', width: '50%' })
  fireEvent.pointerUp(canvas, { pointerId: 19, clientX: 80, clientY: 30, button: 0 })
  expect(current()).toMatchObject({ selectionRect: { x: 80, y: expect.closeTo(10), width: 50, height: 20 }, canvasOffset: { x: 0, y: 0 } })
  fireEvent.pointerDown(grid, { pointerId: 21, clientX: 130, clientY: 20, button: 0 })
  fireEvent.pointerMove(canvas, { pointerId: 21, clientX: 160, clientY: 20, buttons: 1 })
  fireEvent.pointerUp(canvas, { pointerId: 21, clientX: 160, clientY: 20, button: 0 })
  expect(current().selectionRect.x).toBeCloseTo(110)
  fireEvent.pointerDown(grid, { pointerId: 22, clientX: 160, clientY: 20, button: 0 })
  fireEvent.pointerMove(canvas, { pointerId: 22, clientX: 170, clientY: 20, buttons: 1 })
  fireEvent.pointerUp(canvas, { pointerId: 22, clientX: 170, clientY: 20, button: 0 })
  expect(current().selectionRect.x).toBeCloseTo(120)
})

test('middle button still pans the viewport with the brush active', () => {
  const board = setup('select')
  fireEvent.click(screen.getByRole('button', { name: '工具组：画笔' }))
  const canvas = screen.getByRole('region', { name: '主画布' })
  const before = current()
  fireEvent.pointerDown(board, { pointerId: 19, clientX: 90, clientY: 10, button: 1 })
  fireEvent.pointerMove(canvas, { pointerId: 19, clientX: 130, clientY: 30, buttons: 4 })
  fireEvent.pointerUp(canvas, { pointerId: 19, clientX: 130, clientY: 30, button: 1 })
  expect(current()).toMatchObject({ canvasOffset: { x: 40, y: 20 }, brushStrokes: before.brushStrokes })
})

test('excludes canvas controls and ends background panning when capture is lost', () => {
  setup('select')
  const canvas = screen.getByRole('region', { name: '主画布' })
  const zoom = screen.getByRole('button', { name: '放大' })
  const background = canvas.querySelector('.canvas-grid')!
  const before = current().canvasOffset

  fireEvent.pointerDown(zoom, { pointerId: 1, clientX: 110, button: 0 })
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 150, buttons: 1 })
  expect(current().canvasOffset).toEqual(before)
  fireEvent.pointerDown(background, { pointerId: 1, clientX: 110, button: 0 })
  fireEvent.lostPointerCapture(canvas, { pointerId: 1 })
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 150, buttons: 1 })
  expect(current().canvasOffset).toEqual(before)
})

test('Escape restores the independently moved shape and records no history', () => {
  const board = setup('move')
  const before = current()
  fireEvent.pointerDown(board, { pointerId: 15, clientX: 35, clientY: 25, button: 0 })
  fireEvent.pointerMove(board, { pointerId: 15, clientX: 55, clientY: 25, buttons: 1, altKey: true })
  expect(pixels()(55, 25)).toEqual([0, 255, 0, 255])
  fireEvent.keyDown(window, { key: 'Escape' })
  fireEvent.pointerUp(board, { pointerId: 15, clientX: 55, clientY: 25, button: 0 })
  expect(pixels()(35, 25)).toEqual([0, 255, 0, 255])
  expect(current().canvasShapes).toEqual(before.canvasShapes)
  expect(current().undoStack).toHaveLength(before.undoStack.length)
})


test('select does not edit text hidden behind a front image, even when its invisible DOM overlay receives the click', () => {
  setup('select')
  fireEvent.click(screen.getByText('覆盖文字'))
  const text = document.querySelector('.canvas-text-object')!
  fireEvent.pointerDown(text, { pointerId: 16, clientX: 67, clientY: 69, button: 0 })
  fireEvent.pointerUp(text, { pointerId: 16, clientX: 67, clientY: 69, button: 0 })
  fireEvent.click(text)
  expect(current().selectedLayerId).toBe('cover')
  expect(screen.queryByLabelText('编辑画布文字')).toBeNull()
})

test.each(['select', 'move'])('%s moves only the clicked background image, keeping objects on the same layer fixed', tool => {
  const board = setup(tool)
  const before = current()
  fireEvent.pointerDown(board, { pointerId: 17, clientX: 10, clientY: 90, button: 0 })
  fireEvent.pointerMove(board, { pointerId: 17, clientX: 30, clientY: 90, buttons: 1, altKey: true })
  expect(pixels()(10, 10)).toEqual([0, 0, 0, 0])
  expect(pixels()(35, 25)).toEqual([0, 255, 0, 255])
  expect(pixels()(30, 50)).toEqual([0, 0, 255, 255])
  fireEvent.pointerUp(board, { pointerId: 17, clientX: 30, clientY: 90, button: 0, altKey: true })
  expect(current().canvasTexts).toEqual(before.canvasTexts)
  expect(current().canvasShapes).toEqual(before.canvasShapes)
  expect(current().brushStrokes).toEqual(before.brushStrokes)
  expect(current().undoStack).toHaveLength(before.undoStack.length + 1)
  fireEvent.click(screen.getByRole('region', { name: '主画布' }).querySelector('[aria-label="撤销"]')!)
  expect(current().layers).toEqual(before.layers)
})

test('commits an off-artboard paint stroke to the raster layer and undoes its bounds', async () => {
  setup('select')
  fireEvent.click(screen.getByText('仅位图'))
  fireEvent.click(screen.getByRole('button', { name: '工具组：画笔' }))
  const canvas = screen.getByRole('region', { name: '主画布' })
  const grid = canvas.querySelector('.canvas-grid')!
  const before = current()
  const decode = vi.spyOn(raster, 'rasterizeSvgPixels').mockImplementation(async svg => {
    const [, , width, height] = svg.getAttribute('viewBox')!.split(' ').map(Number)
    return { width, height, data: new Uint8ClampedArray(width * height * 4) }
  })
  const encode = vi.spyOn(raster, 'imageToPng').mockReturnValue(red)
  try {
    fireEvent.pointerDown(grid, { pointerId: 23, clientX: 120, clientY: 30, button: 0 })
    fireEvent.pointerMove(canvas, { pointerId: 23, clientX: 140, clientY: 30, buttons: 1 })
    fireEvent.pointerUp(canvas, { pointerId: 23, clientX: 140, clientY: 30, button: 0 })
    await waitFor(() => expect(current().layers[0].rasterBounds?.width).toBeGreaterThan(140))
    const { width, data } = encode.mock.calls[0][0]
    expect(data[(30 * width + 130) * 4 + 3]).toBeGreaterThan(0)
    expect(current().canvasOffset).toEqual(before.canvasOffset)
    fireEvent.click(canvas.querySelector('[aria-label="撤销"]')!)
    expect(current().layers).toEqual(before.layers)
  } finally {
    decode.mockRestore()
    encode.mockRestore()
  }
})
