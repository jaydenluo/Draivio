import type { EditorState } from '../../state/editor'
import { effectiveLayerState } from '../../state/layerHierarchy'
import type { PlanStep } from '../planning/planner'
import { getEditorOperation, validateOperationArgs } from '../tools/editorOperations'
import { assertRegionRasterCapability } from '../../render/regionScene'

export type NumericEditParameter = { key: string; label: string; min?: number; max?: number; step: number }
/** Only numeric arguments of real reducer-backed EditorCommands are exposed. */
export const editNumericParameters: Partial<Record<PlanStep['tool'], readonly NumericEditParameter[]>> = {
 adjustment: [{ key: 'value', label: '颜色调整值', min: -100, max: 100, step: 1 }],
 move: [{ key: 'dx', label: '水平移动（像素）', step: 1 }, { key: 'dy', label: '垂直移动（像素）', step: 1 }],
 rotate: [{ key: 'degrees', label: '旋转（度）', step: 1 }],
 scale: [{ key: 'sx', label: '水平缩放', min: .01, step: .1 }, { key: 'sy', label: '垂直缩放', min: .01, step: .1 }],
 opacity: [{ key: 'value', label: '不透明度（%）', min: 0, max: 100, step: 1 }],
}
export type EditPreviewCandidate = {
 id: string; documentId: string; revision: EditorState; base: EditorState
 steps: PlanStep[]; scopeIds: string[]; document: EditorState
}
let serial = 0
export function validatePreviewStep(draft: EditorState, step: Pick<PlanStep,'tool'|'args'>, scopeIds: readonly string[], base = draft) {
 const operation = getEditorOperation(step.tool)
 if (!operation) throw new Error('计划使用了未注册的工具')
 validateOperationArgs(step.tool, step.args)
 if (draft.rasterPreviewOnly || draft.colorModel === 'cmyk') throw new Error('当前文档模式无法执行此编辑操作')
 if (operation.target === 'selected-layer' && step.args.layerId !== base.selectedLayerId) throw new Error('目标图层必须是发送指令时选中的图层')
 operation.validateTarget?.(draft, step.args)
 if (operation.target === 'document') return operation
 const single = step.args.layerId
 const multiple = step.args.layerIds
 if (single !== undefined && (typeof single !== 'string' || !single)) throw new Error('需要明确目标图层')
 if (multiple !== undefined && (!Array.isArray(multiple) || !multiple.length || multiple.some(id => typeof id !== 'string' || !id))) throw new Error('需要明确目标图层')
 const targets: string[] = [...(typeof single === 'string' ? [single] : []), ...(Array.isArray(multiple) ? multiple : [])]
 if (!targets.length) throw new Error('需要明确目标图层，不能回退当前选中对象')
 if (targets.some(id => !scopeIds.includes(id) || !draft.layers.some(layer => layer.id === id))) throw new Error('目标不在所选编辑范围内')
 for (const id of targets) {
  const layer = draft.layers.find(item => item.id === id)
  if (layer?.rasterRef) assertRegionRasterCapability({ width: layer.contentWidth ?? draft.documentWidth, height: layer.contentHeight ?? draft.documentHeight, rasterRef: layer.rasterRef, nativeTiles: false }, 'ai')
 }
 if (step.tool !== 'lock' && step.tool !== 'duplicate' && targets.some(id => effectiveLayerState(draft.layers,id).locked)) {
  throw new Error('目标或祖先图层已锁定')
 }
 return operation
}
export function executePreviewStep(draft: EditorState, step: Pick<PlanStep,'tool'|'args'>, scopeIds: readonly string[], base = draft): EditorState {
 const operation = validatePreviewStep(draft, step, scopeIds, base)
 if (!operation.apply) throw new Error('此工具需要异步准备预览')
 return operation.apply(draft, step.args)
}
function build(base: EditorState, steps: PlanStep[], scopeIds: string[]): EditorState {
 let draft = structuredClone(base)
 for (const step of steps) {
  draft = executePreviewStep(draft, step, scopeIds, base)
 }
 return { ...draft, undoStack: base.undoStack, redoStack: base.redoStack }
}
export function createEditPreview(base: EditorState, documentId: string, steps: PlanStep[], scopeIds: string[], executed?: EditorState): EditPreviewCandidate {
 const snapshot = structuredClone(base), copiedSteps = structuredClone(steps)
 return { id: `edit-preview-${++serial}`, documentId, revision: base, base: snapshot, steps: copiedSteps, scopeIds: [...scopeIds], document: executed ? { ...executed, undoStack: snapshot.undoStack, redoStack: snapshot.redoStack } : build(snapshot, copiedSteps, scopeIds) }
}
export function rebuildEditPreview(candidate: EditPreviewCandidate, stepId: string, key: string, value: number): EditPreviewCandidate {
 const step = candidate.steps.find(item => item.id === stepId)
 const field = step && editNumericParameters[step.tool]?.find(item => item.key === key)
 if (!field || !Number.isFinite(value) || (field.min !== undefined && value < field.min) || (field.max !== undefined && value > field.max)) throw new Error('参数无效，请输入工具允许范围内的数字')
 const steps = candidate.steps.map(item => item.id === stepId ? { ...item, args: { ...item.args, [key]: value } } : item)
 return { ...candidate, steps, document: build(candidate.base, steps, candidate.scopeIds) }
}
export function previewCanCommit(candidate: EditPreviewCandidate, state: EditorState, documentId: string): boolean {
 return candidate.revision === state && candidate.documentId === documentId
}
