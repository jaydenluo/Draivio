import { invoke, isTauri } from '@tauri-apps/api/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { CanvasScene } from '../canvas/CanvasScene'
import { rasterizeSvgPixels } from '../canvas/rasterTools'
import { writeLayeredPsd } from '../document/psdLayers'
import { layerParentId } from '../state/layerHierarchy'
import type { EditorState } from '../state/editor'
import { RequestError } from '../lib/request'
import { materializeColorAdjustments, validateExportResources } from './exportImage'

export function exportLayeredPsd(state: EditorState) {
  return writeLayeredPsd({ ...state, cropRect: null, curvePreviewOffLayerId: undefined }, async (document, layer) => {
    let renderState = document
    if (layer) {
      const ids = new Set([layer.id])
      let parent = layerParentId(document.layers, layer.id)
      while (parent && !ids.has(parent)) {
        ids.add(parent)
        parent = layerParentId(document.layers, parent)
      }
      renderState = {
        ...document,
        documentBackground: 'transparent',
        layers: document.layers.filter(item => ids.has(item.id)).map(item => ({
          ...item, visible: true, opacity: 100, blendMode: 'normal', clipBaseId: undefined,
          children: item.children?.filter(id => ids.has(id)),
        })),
      }
    }
    const source = renderToStaticMarkup(<CanvasScene state={renderState} serializationOnly />)
    validateExportResources(source)
    const svg = new DOMParser().parseFromString(await materializeColorAdjustments(source), 'image/svg+xml')
    if (svg.documentElement.localName !== 'svg') throw new Error('无法渲染 PSD 图层')
    return rasterizeSvgPixels(svg.documentElement as unknown as SVGElement)
  })
}

export async function saveLayeredPsd(state: EditorState) {
  const bytes = await exportLayeredPsd(state)
  if (isTauri()) {
    try { return await invoke<boolean>('save_psd_file', bytes) }
    catch (cause) { throw new RequestError('native', typeof cause === 'string' ? cause : 'PSD 保存失败') }
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/vnd.adobe.photoshop' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'draivio-canvas.psd'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return true
}
