import { readPsd, writePsd, type PixelData } from 'ag-psd'
import { createCanvas } from 'batch-test-canvas'
import { expect, it } from 'vitest'
import { readLayeredPsd, writeLayeredPsd } from './psdLayers'
import { readBrowserProjectFile } from './projectStorage'

const red: PixelData = { width: 1, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255]) }
const blue: PixelData = { width: 1, height: 1, data: new Uint8ClampedArray([0, 0, 255, 255]) }

it('reads a layered PSD and writes the document in Photoshop stacking order with a composite', async () => {
  const input = writePsd({ width: 4, height: 4, children: [
    { name: '底层', imageData: blue },
    { name: '前景组', children: [{ name: '前景', left: -1, top: 2, opacity: .5, hidden: true, imageData: red }] },
  ] }, { noBackground: true })
  const session = await readLayeredPsd(input, '测试.psd', pixels => pixels.data[0] ? 'red' : 'blue')
  const [group, foreground, background] = session.state.layers
  expect(session.metadata.name).toBe('测试')
  expect(group.children).toEqual([foreground.id])
  expect(foreground).toMatchObject({ name: '前景', source: 'red', groupId: group.id, visible: false, transform: { rect: { x: -25, y: 50, width: 25, height: 25 } } })
  expect(foreground.opacity).toBeCloseTo(128 / 255 * 100)
  expect(background).toMatchObject({ name: '底层', source: 'blue' })
  const composite = { width: 4, height: 4, data: new Uint8ClampedArray(64) }
  composite.data.set(blue.data)
  const result = await writeLayeredPsd(session.state, async (_state, layer) => layer ? layer.id === foreground.id ? red : blue : composite)
  const decoded = readPsd(result, { useImageData: true })
  expect(decoded.children?.map(layer => layer.name)).toEqual(['底层', '前景组'])
  expect(decoded.children?.[1].children?.[0]).toMatchObject({ name: '前景', hidden: true })
  expect([...decoded.imageData!.data]).toEqual([...composite.data])

  const file = await readBrowserProjectFile(new File([result], '交稿.PSD'))
  expect(file.location).toEqual({ name: '交稿.PSD' })
  const reopened = await readLayeredPsd(file.psd!, file.location.name, pixels => {
    const canvas = createCanvas(pixels.width, pixels.height)
    const context = canvas.getContext('2d')
    const image = context.createImageData(pixels.width, pixels.height)
    image.data.set(pixels.data)
    context.putImageData(image, 0, 0)
    return canvas.toDataURL('image/png')
  })
  expect(reopened.state.layers.map(layer => layer.name)).toEqual(['前景组', '前景', '底层'])
  expect(reopened.state.layers[1].source).toMatch(/^data:image\/png;base64,/)
  expect(reopened.state.layers[1].visible).toBe(false)
})
