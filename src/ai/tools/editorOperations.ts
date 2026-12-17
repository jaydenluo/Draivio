import { editorReducer, type EditorState } from '../../state/editor'
import { effectiveLayerState, layerParentId } from '../../state/layerHierarchy'
import { BLEND_MODES } from '../../render/blendModes'
import { executeEditorCommand, type EditorCommand } from './editorTools'
import { drawingToolAction, type DrawingToolArgs } from './drawingTools'
import type { CanvasShape } from '../../canvas/documentTypes'
import { applyRelight, defaultRelightSettings, type RelightSettings } from '../workflows/relight'
import { MAX_REPAIR_PIXELS, repairSelection } from './selectionRepair'
import { createTextLayerAction } from './textShapeTools'

type Parameter = {
 type: 'string' | 'number' | 'boolean' | 'array' | 'value'
 optional?: true
 min?: number
 max?: number
 enum?: readonly string[]
 pattern?: string
}
type Arguments = Record<string, unknown>
type Operation = {
 description: string
 parameters: Record<string, Parameter>
 target: 'layers' | 'selected-layer' | 'document'
 confirmation: 'automatic' | 'required' | 'preview'
 impact: 'safe' | 'destructive' | 'overwriting'
 unavailable?: (state: EditorState) => string | undefined
 validateTarget?: (state: EditorState, args: Arguments) => void
} & (
 | {apply: (state: EditorState, args: Arguments) => EditorState; prepare?: never}
 | {apply?: never; prepare: (state: EditorState, args: Arguments, signal: AbortSignal) => Promise<EditorState>}
)

const string = {type:'string'} as const
const number = {type:'number'} as const
const layerId = {...string, max:256}
const layerIds = {type:'array', max:128} as const
const layerTarget = {layerId: {...layerId, optional:true as const}, layerIds: {...layerIds, optional:true as const}}
const optionalNumber = {...number, optional:true as const}
const text = {...string, max:8192}
const hexColor = {...string,pattern:'^#[0-9a-fA-F]{6}$'}
const choice = (...values: string[]): Parameter => ({type:'string', enum:values})
const scope = {type:'string', enum:['layer','selection'], optional:true} as const
const layerOperation = (op: EditorCommand['op'], description: string, parameters: Operation['parameters'],
 impact: Operation['impact'] = 'safe'): Operation => ({
 description, parameters, impact, target:'layers', confirmation:'required',
 apply(state, args) {
  const next = executeEditorCommand(state, {...args, op} as EditorCommand)
  if (next.layers === state.layers && next.notice?.includes('锁定')) throw new Error(next.notice)
  return next
 },
})

function hasSelection(state: EditorState) {
 const rect = state.selection?.rect
 return state.selectionVisible && rect && [rect.x,rect.y,rect.width,rect.height].every(Number.isFinite)
   && rect.width > 0 && rect.height > 0 && rect.x < 100 && rect.y < 100 && rect.x + rect.width > 0 && rect.y + rect.height > 0
}

function canFillLayer(state: EditorState, id: string) {
 const layer = state.layers.find(item => item.id === id)
 return layer && layer.kind !== 'text' && !layer.textObjectId && layer.kind !== 'group' && layer.className !== 'layer-group'
   && !layer.children && layer.kind !== 'mask' && layer.kind !== 'adjustment' && !layer.smartObject
   && !layer.transform && !layerParentId(state.layers, id) && !effectiveLayerState(state.layers, id).locked
}

function isEditableImage(state: EditorState, id: string) {
 const layer = state.layers.find(item=>item.id===id)
 if (!layer || layer.children || layer.className === 'layer-group' || layer.highPrecision || layer.rasterRef ||
     (layer.kind !== undefined && layer.kind !== 'image') || (!layer.source && !layer.smartObject)) return false
 const access = effectiveLayerState(state.layers,id)
 return access.visible && !access.locked
}

function repairUnavailable(state: EditorState) {
 if (!hasSelection(state)) return '请先建立有效的待修复选区'
 const layer = state.layers.find(item=>item.id===state.selectedLayerId)
 if (!layer || !isEditableImage(state,layer.id) || layer.smartObject || layer.className === 'layer-repair') {
  return '请选择可见、未锁定且支持本地像素修复的普通图片图层'
 }
 if (state.documentWidth * state.documentHeight > MAX_REPAIR_PIXELS) return '当前画板超过本地补洞的像素上限'
}

function editableDocument(state: EditorState) {
 if (state.rasterPreviewOnly || state.colorModel === 'cmyk') return '当前文档模式无法执行此编辑操作'
}

function selectionFill(description: string, parameters: Operation['parameters'], gradient = false): Operation {
 return {
  description, parameters, target:'selected-layer', confirmation:'automatic', impact:'safe',
  unavailable(state) {
   if (!hasSelection(state)) return '请先建立有效选区'
   if (!canFillLayer(state,state.selectedLayerId)) return '请先选中未锁定、未变换的可填充图层'
  },
  apply(state, args) {
   if (!hasSelection(state)) throw new Error('请先建立有效选区')
   if (!canFillLayer(state,args.layerId as string)) throw new Error('目标图层无法填充，请检查图层类型、锁定和变换')
   const drawingArgs = args as DrawingToolArgs
   const action = gradient
    ? drawingToolAction(state, 'gradient-fill', {...drawingArgs,direction:drawingArgs.direction ?? 'left-to-right'})
    : drawingToolAction(state, 'fill', drawingArgs)
   const next = editorReducer(state, action)
   if (next.canvasShapes === state.canvasShapes) throw new Error(next.notice || '无法填充选区')
   return next
  },
 }
}

export const editorOperations = {
 move: layerOperation('move','移动图层，dx 和 dy 使用文档像素', {...layerTarget,dx:number,dy:number}),
 scale: layerOperation('scale','按比例缩放图层', {...layerTarget,sx:{...number,min:Number.MIN_VALUE},sy:{...optionalNumber,min:Number.MIN_VALUE}}),
 rotate: layerOperation('rotate','旋转图层，角度使用度数', {...layerTarget,degrees:number}),
 flip: layerOperation('flip','水平或垂直翻转图层', {...layerTarget,axis:choice('horizontal','vertical')}),
 opacity: layerOperation('opacity','调整图层不透明度', {layerId,value:{...number,min:0,max:100}}, 'overwriting'),
 visibility: layerOperation('visibility','显示或隐藏图层', {layerId,visible:{type:'boolean'}}, 'overwriting'),
 blend: layerOperation('blend','设置图层混合模式', {layerId,blendMode:choice(...BLEND_MODES.flatMap(mode=>[mode.id,mode.label]))}, 'overwriting'),
 rename: layerOperation('rename','重命名图层', {layerId,name:{...string,max:256}}, 'overwriting'),
 duplicate: layerOperation('duplicate','复制图层', {layerId}, 'overwriting'),
 delete: layerOperation('delete','删除图层', {layerId}, 'destructive'),
 lock: layerOperation('lock','锁定或解锁图层', {layerId,locked:{type:'boolean'}}, 'overwriting'),
 reorder: layerOperation('reorder','向上或向下调整图层顺序', {layerId,direction:choice('up','down')}, 'overwriting'),
 group: layerOperation('group','将图层按原顺序集中到最上方所选图层处编组，可能改变与中间图层的叠放关系', {layerIds}, 'overwriting'),
 align: layerOperation('align','按画布或选区对齐图层', {layerIds,mode:choice('left','right','top','bottom','center-horizontal','center-vertical','top-left','top-right','bottom-left','bottom-right'),target:{...choice('canvas','selection'),optional:true}}),
 distribute: layerOperation('distribute','等距分布图层', {layerIds,axis:choice('horizontal','vertical')}),
 adjustment: layerOperation('adjustment','调整颜色和效果。key 如 temperature、highlights、exposureEV、whiteBalance、curves、levels、hsl.red.saturation、reset.temperature、effect.shadow。图层效果仅支持 layer', {layerId,key:string,value:{type:'value'},scope}),
 filter: layerOperation('filter','应用智能滤镜', {layerId,kind:choice('gaussian','motion','radial','pixelate','grain','vignette','sharpen','denoise'),radius:optionalNumber,amount:optionalNumber,angle:optionalNumber,size:optionalNumber,seed:optionalNumber,threshold:optionalNumber,scope}),
 relightLayer: {
  description:'本地补光或重新布光，使用图层调色及接触阴影。direction 为左、右或顶部，intensity 为 0–100',
  parameters:{layerId,direction:choice('left','right','top'),intensity:{...number,min:0,max:100},
   temperature:{...optionalNumber,min:-100,max:100},contactShadow:{...optionalNumber,min:0,max:100}},
  target:'layers', confirmation:'preview', impact:'overwriting',
  unavailable:state=>state.layers.some(layer=>isEditableImage(state,layer.id)) ? undefined : '请先选择可见且未锁定的图片图层',
  validateTarget(state,args) {
   if (!isEditableImage(state,args.layerId as string)) throw new Error('布光需要可见且未锁定的图片图层')
  },
  apply(state,args) {
   const { layerId, ...settings } = args as Partial<RelightSettings> & {layerId:string}
   const next = applyRelight(state,layerId,{...defaultRelightSettings(),...settings})
   if (next.layers === state.layers) throw new Error(next.notice || '无法应用补光')
   return next
  },
 },
 repairSelection: {
  description:'使用邻近像素局部修复或移除小瑕疵。仅修复当前选区和发送时选中的图片图层，显示预览供采用',
  parameters:{layerId},
  target:'selected-layer', confirmation:'preview', impact:'safe',
  unavailable:repairUnavailable,
  validateTarget(state) {
   const reason = repairUnavailable(state)
   if (reason) throw new Error(reason)
  },
  prepare:(state,args,signal)=>repairSelection(state,args.layerId as string,signal),
 },
 createText: {
  description:'新增独立的可编辑文字图层。text 使用用户原文，x、y、fontSize 使用文档像素，未指定时省略',
  parameters:{text,x:{...optionalNumber,min:0},y:{...optionalNumber,min:0},fontSize:{...optionalNumber,min:1,max:4096}},
  target:'document', confirmation:'automatic', impact:'safe',
  apply(state, args) {
   const next = editorReducer(state, createTextLayerAction(state, {
    text:args.text as string,x:args.x as number | undefined,y:args.y as number | undefined,fontSize:args.fontSize as number | undefined,
   }))
   if (next.canvasTexts === state.canvasTexts) throw new Error(next.notice || '无法创建文字图层')
   return next
  },
 },
 editText: {
  description:'替换已有可编辑文字的内容，保留文字样式。layerId 来自文档，同层有多段文字时须指定 textId',
  parameters:{layerId,textId:{...layerId,optional:true},text},
  target:'layers', confirmation:'automatic', impact:'overwriting',
  unavailable:state=>state.canvasTexts.some(text=>state.layers.some(layer=>layer.id===text.layerId) && !effectiveLayerState(state.layers,text.layerId).locked)
    ? undefined : '请先选择或创建可编辑文字',
  apply(state, args) {
   const matches = state.canvasTexts.filter(text=>text.layerId===args.layerId && (args.textId===undefined || text.id===args.textId))
   if (matches.length !== 1) throw new Error(matches.length ? '同一图层有多段文字，请明确要改哪一段' : '目标图层没有匹配的可编辑文字')
   const [object] = matches
   if (object.text === args.text) return state
   const next = editorReducer(state, {type:'upsert-text',object:{...object,text:args.text as string}})
   if (next.canvasTexts === state.canvasTexts) throw new Error(next.notice || '无法修改文字图层')
   return next
  },
 },
 fillSelection: selectionFill('用纯色填充当前选区。layerId 使用当前选中的可填充图层，color 使用六位十六进制颜色',{layerId,color:hexColor}),
 fillGradient: selectionFill('用双色线性渐变填充当前选区。layerId 使用当前选中的可填充图层，color 和 endColor 是起止颜色，默认从左到右',{
  layerId,color:hexColor,endColor:hexColor,
  direction:{...choice('left-to-right','right-to-left','top-to-bottom','bottom-to-top'),optional:true},
 },true),
 createShape: {
  description:'新增独立可编辑的矩形、椭圆、直线或箭头图层。x、y、width、height 使用文档像素，线条从左上起点到右下终点。color 使用六位十六进制颜色',
  parameters:{
   kind:choice('rectangle','ellipse','line','arrow'),x:{...number,min:0},y:{...number,min:0},
   width:{...number,min:0},height:{...number,min:0},color:hexColor,
  },
  target:'document',confirmation:'automatic',impact:'safe',
  apply(state, args) {
   const {kind,x,y,width,height,color} = args as {kind:CanvasShape['kind'];x:number;y:number;width:number;height:number;color:string}
   const line = kind === 'line' || kind === 'arrow'
   if (line ? width === 0 && height === 0 : width === 0 || height === 0) throw new Error('形状尺寸必须大于零')
   if (x+width>state.documentWidth || y+height>state.documentHeight) throw new Error('形状超出当前画板')
   const rect = {
    x:x/state.documentWidth*100,y:y/state.documentHeight*100,
    width:width/state.documentWidth*100,height:height/state.documentHeight*100,
   }
   const next = editorReducer(state,{type:'create-shape-layer',shape:{
    id:crypto.randomUUID(),layerId:crypto.randomUUID(),kind,rect,color,strokeWidth:line ? 3 : 0,
   }})
   if (next.canvasShapes === state.canvasShapes) throw new Error(next.notice || '无法创建形状图层')
   return next
  },
 },
} satisfies Record<string, Operation>

export type EditorOperationName = keyof typeof editorOperations
export const editorOperationNames = Object.keys(editorOperations) as EditorOperationName[]

export function getEditorOperation(name: string): Operation | undefined {
 return Object.hasOwn(editorOperations,name) ? editorOperations[name as EditorOperationName] : undefined
}

export function operationUnavailable(name: string, state: EditorState) {
 const operation = getEditorOperation(name)
 return operation ? editableDocument(state) ?? operation.unavailable?.(state) : undefined
}

export function discoverEditorOperations(state: EditorState) {
 return editorOperationNames.filter(name=>!operationUnavailable(name,state))
}

export function validateOperationArgs(name: string, args: Arguments) {
 const operation = getEditorOperation(name)
 if (!operation) throw new Error('计划使用了未注册的工具')
 for (const key of Object.keys(args)) {
  if (!Object.hasOwn(operation.parameters,key)) throw new Error('工具包含未声明的参数')
 }
 for (const [key,rule] of Object.entries(operation.parameters)) {
  const value = args[key]
  if (value === undefined && rule.optional) continue
  if (name==='adjustment' && key==='value' && value===undefined && typeof args.key==='string' && args.key.startsWith('reset.')) continue
  let valid = value !== undefined
  switch (rule.type) {
   case 'number': valid = typeof value === 'number' && Number.isFinite(value) && value >= (rule.min ?? -1_000_000) && value <= (rule.max ?? 1_000_000); break
   case 'string': valid = typeof value === 'string' && !!value.trim() && value.length <= (rule.max ?? 8192) && (!rule.enum || rule.enum.includes(value)) && (!rule.pattern || new RegExp(rule.pattern).test(value)); break
   case 'array': valid = Array.isArray(value) && value.length > 0 && value.length <= (rule.max ?? 128) && value.every(id=>typeof id==='string' && !!id && id.length<=256); break
   case 'boolean': valid = typeof value === 'boolean'; break
  }
  if (!valid) throw new Error(`工具参数 ${key === 'layerId' || key === 'layerIds' ? '目标图层' : key} 无效`)
 }
}

export function describeEditorOperations(capabilities: readonly string[]) {
 return capabilities.flatMap(name=>{
  const operation = getEditorOperation(name)
  return operation ? [{name,description:operation.description,parameters:operation.parameters,target:operation.target}] : []
 })
}
