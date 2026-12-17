import { SelectField } from '../../ui/SelectField'
import { Checkbox } from '../../ui/Checkbox'
import { useEffect,useMemo,useRef,useState } from 'react'
import { useEditor } from '../../state/editor'
import { ToolWorkspaceContent } from '../../components/ToolWorkspace'
import { NumericScrubber } from '../../components/NumericScrubber'
import { expansionFromAnchor,expansionFromEdges,tilePlan,type Edges } from './geometry'
import { generateOutpaint } from './workflow'
import { maskedEditCapability } from '../../creation/imageEditCapabilities'
import { getConnections,getModelsForSource } from '../../creation/modelSources'
import { resolveGenerationOptions } from '../../creation/generationOptions'
import { aiManualToolCoverage } from '../tools/toolCoverage'
import { captureEditorContext,contextCanCommit } from '../context/editorContext'
import { contextPreviewSvg } from '../context/editorPreview'
import type { DocumentAnchor } from '../../document/documentGeometry'
const anchors:DocumentAnchor[]=['top-left','top','top-right','left','center','right','bottom-left','bottom','bottom-right']
const labels=['左上','上','右上','左','中心','右','左下','下','右下']
export function OutpaintButton(){const [open,setOpen]=useState(false);return open ? <OutpaintDialog onClose={()=>setOpen(false)}/> : <button type="button" onClick={()=>setOpen(true)}>生成扩展</button>}
export function OutpaintDialog({onClose}:{onClose:()=>void}){
 const {state,dispatch,documentId}=useEditor(),latest=useRef({state,documentId});latest.current={state,documentId}
 const margin=Math.max(1,Math.round(Math.min(state.documentWidth,state.documentHeight)*.15))
 const [edges,setEdges]=useState<Edges>({left:margin,right:margin,top:margin,bottom:margin}),[anchor,setAnchor]=useState<DocumentAnchor>('center'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(''),[approved,setApproved]=useState(false)
 const abort=useRef<AbortController|null>(null),mounted=useRef(true),drag=useRef<{edge:string;clientX:number;clientY:number;scaleX:number;scaleY:number;edges:Edges}|null>(null)
 useEffect(()=>()=>{mounted.current=false;abort.current?.abort();dispatch({type:'set-generating',value:false})},[dispatch])
 const connection=getConnections().find(c=>c.id===state.composerSourceId),model=getModelsForSource(state.composerSourceId).find(m=>m.displayName===state.composerParameters.model)?.code??'',capability=connection?maskedEditCapability(connection,model):null
 const limit=capability?.maxDimension??1024,overlap=Math.min(32,Math.floor(limit/8))
 useEffect(()=>{setApproved(false)},[state.composerSourceId,model,limit,state.documentWidth,state.documentHeight])
 let expansion:ReturnType<typeof expansionFromEdges>|undefined,plan:ReturnType<typeof tilePlan>=[],validation=''
 try{expansion=expansionFromEdges(state.documentWidth,state.documentHeight,edges);plan=tilePlan(expansion,limit,overlap)}catch(e){validation=e instanceof Error?e.message:'扩展范围无效'}
 let locked=false;try{captureEditorContext(state,documentId,'layer')}catch{locked=true}
 const source=useMemo(()=>{try{const c=captureEditorContext(state,documentId,'document');return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(contextPreviewSvg(state,c))}`}catch{return ''}},[state,documentId])
 const invalidate=()=>{setApproved(false);setError('')}
 const chooseSize=(width:number,height:number,nextAnchor=anchor)=>{try{const e=expansionFromAnchor(state.documentWidth,state.documentHeight,width,height,nextAnchor);setEdges({left:e.x,right:e.width-e.originalWidth-e.x,top:e.y,bottom:e.height-e.originalHeight-e.y});setAnchor(nextAnchor);invalidate()}catch(e){setError(e instanceof Error?e.message:'尺寸无效')}}
 const cancel=()=>{abort.current?.abort();setBusy(false);dispatch({type:'set-generating',value:false});onClose()}
 const run=async()=>{
  if(!expansion||!capability||!connection||!approved||busy||locked)return
  const captured=state,e=expansion,currentId=documentId,controller=new AbortController();abort.current=controller;setBusy(true);setError('');setProgress(`0/${plan.length}`);dispatch({type:'set-generating',value:true})
  try{
   const result=await generateOutpaint(captured,currentId,e,capability.semantics,async(reference,mask,prompt)=>{
    if(controller.signal.aborted)throw new Error('已取消扩图')
    const current=getConnections().find(c=>c.id===connection.id)
    if(!current?.enabled||current.baseUrl!==connection.baseUrl||current.protocol!==connection.protocol||!current.models.includes(model))throw new Error('来源配置已改变，请重新确认扩图')
    const images=await aiManualToolCoverage.outpaint.execute(current,{operation:'outpaint',model,prompt:prompt.trim()||'Extend the image naturally into the masked exterior. Preserve the existing scene.',count:1,size:'auto',options:{...resolveGenerationOptions(current,model),multiImage:'single',sendSize:false},reference,mask:{source:mask,semantics:capability.semantics}})
    if(!images[0])throw new Error('服务未返回扩图图片，未采用任何修改')
    return images[0]
   },{limit,overlap,signal:controller.signal,onProgress:(done,total)=>{if(mounted.current)setProgress(`${done}/${total}`)}})
   if(controller.signal.aborted||!mounted.current)return
   if(latest.current.documentId!==currentId||!result.request?.context||!contextCanCommit(latest.current.state,result.request.context))throw new Error('画布或内容已改变，扩图结果已丢弃，请重新生成')
   dispatch({type:'add-ai-result',result});dispatch({type:'select-tab',tab:'results'});setProgress(`已生成候选 · ${plan.length} 次调用完成，请到 AI 结果预览并采用`)
  }catch(e){if(mounted.current)setError(controller.signal.aborted?'扩图已取消，原画布未改变':e instanceof Error?e.message:'扩图失败，原画布未改变')}
  finally{if(mounted.current){setBusy(false);dispatch({type:'set-generating',value:false});setApproved(false)}}
 }
 return <><ToolWorkspaceContent><div className="tool-workspace-row" role="group" aria-label="生成扩展">
  <button type="button" onClick={cancel}>{busy?'停止扩图':'取消扩图'}</button>
  <button type="button" className="tool-workspace-apply" onClick={()=>void run()} disabled={!approved||!capability||locked||!!validation||busy||state.isGenerating}>生成扩图候选</button>
  <label title="失败或重试不会自动增加请求"><Checkbox aria-label="确认扩图上传与调用数" disabled={busy||!capability||!!validation} checked={approved} onChange={e=>setApproved(e.target.checked)}/>确认上传及 {plan.length} 次可能计费的调用</label>
  {!capability?<span role="alert">请在 AI 输入框选择支持蒙版编辑的模型</span>:null}
  {locked?<span role="alert">目标或所属组已锁定，请先解锁</span>:null}
  {validation||error?<span role="alert">{error||validation}</span>:null}
  {progress?<span role="status">{progress}</span>:null}
  <NumericScrubber label="最终宽度" ariaLabel="扩图最终宽度" min={state.documentWidth} max={16384} unit="px" disabled={busy}
    value={state.documentWidth+edges.left+edges.right} onChange={width=>chooseSize(width,state.documentHeight+edges.top+edges.bottom)} />
  <NumericScrubber label="最终高度" ariaLabel="扩图最终高度" min={state.documentHeight} max={16384} unit="px" disabled={busy}
    value={state.documentHeight+edges.top+edges.bottom} onChange={height=>chooseSize(state.documentWidth+edges.left+edges.right,height)} />
  <label>常用比例<SelectField aria-label="扩图常用比例" disabled={busy} defaultValue="free" onValueChange={value => {
    if(value==='free')return
    const [a,b]=value.split(':').map(Number), ratio=a/b
    let width=Math.max(state.documentWidth+2,expansion?.width??state.documentWidth), height=Math.ceil(width/ratio)
    if(height<state.documentHeight){height=state.documentHeight;width=Math.ceil(height*ratio)}
    chooseSize(width,height)
  }}><option value="free">自由</option>{['1:1','4:3','3:4','16:9','9:16'].map(r=><option key={r}>{r}</option>)}</SelectField></label>
  <label>原图锚点<SelectField aria-label="扩图原图锚点" disabled={busy} value={anchor} onValueChange={value => chooseSize(expansion?.width??state.documentWidth,expansion?.height??state.documentHeight,value as DocumentAnchor)}>{anchors.map((a,i)=><option key={a} value={a}>{labels[i]}</option>)}</SelectField></label>
  {(['left','right','top','bottom'] as const).map((edge,i)=><NumericScrubber key={edge} label={['左边距','右边距','上边距','下边距'][i]}
    ariaLabel={`扩图${['左','右','上','下'][i]}边距`} value={edges[edge]} max={16384} unit="px" disabled={busy}
    onChange={value=>{setEdges({...edges,[edge]:Math.round(value)});invalidate()}} />)}
  <output aria-label="扩图调用计划">最终 {expansion?.width??'—'} × {expansion?.height??'—'} px · 原图偏移 {expansion?.x??0}, {expansion?.y??0} · 端点上限 {limit}px · 重叠 {overlap}px · 预计 {plan.length} 次调用</output>
 </div></ToolWorkspaceContent>
 {expansion?<ToolWorkspaceContent target="preview"><svg aria-label="扩图拖拽预览" viewBox={`-12 -12 ${expansion.width+24} ${expansion.height+24}`} className="tool-workspace-preview-image" width={expansion.width+24} height={expansion.height+24} style={{aspectRatio:`${expansion.width+24} / ${expansion.height+24}`}} onPointerMove={e=>{const d=drag.current;if(!d||busy)return;const dx=Math.round((e.clientX-d.clientX)*d.scaleX),dy=Math.round((e.clientY-d.clientY)*d.scaleY),next={...d.edges};if(d.edge.includes('left'))next.left=Math.max(0,d.edges.left-dx);if(d.edge.includes('right'))next.right=Math.max(0,d.edges.right+dx);if(d.edge.includes('top'))next.top=Math.max(0,d.edges.top-dy);if(d.edge.includes('bottom'))next.bottom=Math.max(0,d.edges.bottom+dy);setEdges(next);invalidate()}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}>
   <rect width={expansion.width} height={expansion.height} fill="#345"/><image href={source} x={expansion.x} y={expansion.y} width={state.documentWidth} height={state.documentHeight}/><rect x={expansion.x} y={expansion.y} width={state.documentWidth} height={state.documentHeight} stroke="#fff" fill="none"/>
   {plan.map((t,i)=><rect key={i} x={t.x} y={t.y} width={t.width} height={t.height} fill="none" stroke="#9ac" strokeDasharray="4 4"/>)}
   {(['left','right','top','bottom','right-bottom'] as const).map(edge=><rect key={edge} data-outpaint-edge={edge} aria-label={`拖动扩图${edge}`} x={edge.includes('right')?expansion!.width-5:edge==='top'||edge==='bottom'?expansion!.width/2-5:-5} y={edge.includes('bottom')?expansion!.height-5:edge==='left'||edge==='right'?expansion!.height/2-5:-5} width={10} height={10} fill="#53b8ff" style={{cursor:'nwse-resize'}} onPointerDown={e=>{if(busy)return;const svg=e.currentTarget.ownerSVGElement!,r=svg.getBoundingClientRect();svg.setPointerCapture?.(e.pointerId);drag.current={edge,clientX:e.clientX,clientY:e.clientY,scaleX:(expansion!.width+24)/(r.width||expansion!.width+24),scaleY:(expansion!.height+24)/(r.height||expansion!.height+24),edges:{...edges}}}}/>)}</svg></ToolWorkspaceContent>:null}</>
}
