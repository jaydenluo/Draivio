import { getEditorOperation } from './editorOperations'

/** Single capability catalog: only planned tools may cross the model plan/executor boundary.
 * Manual adapters remain available to explicit typed callers, not arbitrary model JSON.
 */
export { editorOperationNames as plannedToolNames } from './editorOperations'
export const manualToolNames = ['brush','fill','gradientFill','pathBoolean','text','shape','retouch','relight','restoration','generate','reference','outpaint'] as const
export const toolCapabilities:Readonly<Record<string,{execution:'manual-only'|'unsupported';reason?:string}>> = Object.freeze({
 ...Object.fromEntries(manualToolNames.map(name=>[name,{execution:'manual-only' as const,reason:'仅供显式类型化手工适配调用；未接入模型计划参数协议，不允许模型计划执行。'}])),
 semanticPathSelection:{execution:'unsupported' as const,reason:'需要真实视觉模型候选及用户确认。'},
})
export function assertManualTool(name:string):void{if(!Object.hasOwn(toolCapabilities,name)||toolCapabilities[name].execution!=='manual-only')throw new Error(`工具未注册或不可用于手动入口：${name}`)}
export function isPlannedTool(name:string):boolean{return getEditorOperation(name)!==undefined}
