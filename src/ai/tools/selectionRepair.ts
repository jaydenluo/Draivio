import type { EditorState } from '../../state/editor'
import { editorReducer } from '../../state/editor'
import { retouchParentId, retouchScopeSvg } from '../../canvas/retouchScope'
import { rasterizeSvgPixels, imageToPng } from '../../canvas/rasterTools'
import { rasterizeSelectionMask } from '../../canvas/selectionRaster'
import { contentFill } from '../../retouch/contentFill'
import { repairCoveragePath, repairDeltaPixels } from '../../retouch/cloneHeal'
import { contentRevision } from '../context/editorContext'

export const MAX_REPAIR_PIXELS = 4_194_304

export async function repairSelection(state: EditorState, layerId: string, signal: AbortSignal): Promise<EditorState> {
 const [{createElement}, {renderToStaticMarkup}, {CanvasScene}] = await Promise.all([
  import('react'), import('react-dom/server'), import('../../canvas/CanvasScene'),
 ])
 signal.throwIfAborted()
 const markup = renderToStaticMarkup(createElement(CanvasScene,{state:{...state,documentBackground:'transparent'},serializationOnly:true}))
 const svg = new DOMParser().parseFromString(markup,'text/html').querySelector('svg')
 if (!svg) throw new Error('无法读取修复图层')
 const before = await rasterizeSvgPixels(retouchScopeSvg(svg,state.layers,layerId,'current'),signal)
 if (before.width !== state.documentWidth || before.height !== state.documentHeight) throw new Error('修复采样尺寸与当前画板不一致')
 const target = rasterizeSelectionMask(state.selection,before.width,before.height)
 const result = await contentFill(before,{target,signal})
 signal.throwIfAborted()
 const parentId = retouchParentId(state.layers,layerId,'current')
 const revision = contentRevision(state)
 const next = editorReducer(state,{
  type:'add-repair-layer',baseLayerId:layerId,name:'内容识别填充 · 本地',
  source:imageToPng(repairDeltaPixels(before,result.image)),repairCoverage:repairCoveragePath(before,result.image),
  repairSourceIds:[layerId],rootPlacement:!parentId,placementParentId:parentId,
  baseContentRevision:revision,baseUndoLength:state.undoStack.length,
  contentFill:{...result.metadata,sampling:'automatic',sourceLayerId:layerId,sourceRevision:revision},
 })
 if (next.layers === state.layers) throw new Error(next.notice || '无法创建修复图层')
 return next
}
