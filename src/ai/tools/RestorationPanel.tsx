import { useEffect,useRef,useState } from 'react'
import { useEditor } from '../../state/editor'
import { contentRevision } from '../context/editorContext'
import { requestRestorationTile, restorePixels, type RestorationInference } from './restorationTools'
import { message } from '../../ui/message'
import { upscaleDocument } from './documentRestoration'
import { UpscaleSizeControls, type UpscaleSize } from '../../components/UpscaleSizeControls'
import { startRestorationService } from './restorationService'
import type { InstallableUpscaleModel } from '../../models/modelCatalog'
type RestorationModel = 'espcn' | InstallableUpscaleModel
const ESPCN_FACTORS = [2, 4] as const
const FIXED_4X_FACTORS = [4] as const

export function RestorationPanel({ model = 'espcn' }: { model?: RestorationModel } = {}){
 const {state,dispatch,documentId}=useEditor(),latest=useRef({state,documentId});latest.current={state,documentId}
 const espcn = model === 'espcn'
 const [busy,setBusy]=useState(false),[progress,setProgress]=useState('')
 const {documentWidth: width, documentHeight: height} = state
 const controller=useRef<AbortController|null>(null)
 const cancel=()=>{controller.current?.abort();controller.current=null;setBusy(false);setProgress('')}
 useEffect(()=>()=>controller.current?.abort(),[])
 useEffect(()=>{cancel()},[documentId])
 const run=async(size: UpscaleSize<2 | 4>)=>{
  cancel();const c=new AbortController();controller.current=c;setBusy(true);const basis=latest.current,revision=contentRevision(basis.state)
  try{
   const target = size.mode === 'target' ? size : { width: width * size.scale, height: height * size.scale }
   const scale = size.mode === 'scale' ? size.scale : espcn && target.width <= width * 2 && target.height <= height * 2 ? 2 : 4
   let connection: Awaited<ReturnType<typeof startRestorationService>> | undefined
   const infer: RestorationInference = async (image, _tile, signal, nativeScale) => {
    connection ??= await startRestorationService(c.signal, !espcn)
    c.signal.throwIfAborted()
    return requestRestorationTile({ ...connection, model, mode: 'size', scale: nativeScale, image, signal })
   }
   const document = await upscaleDocument(basis.state, target, (image, width, height) =>
    restorePixels(image, scale, infer, { signal: c.signal }, { width, height }),
   { signal: c.signal, onLayerProgress: (done, total) => setProgress(`正在超分图层 ${Math.min(done + 1, total)}/${total}`) })
   if (c.signal.aborted) return
   const current = latest.current
   if (current.documentId !== basis.documentId || current.state.activeArtboardId !== basis.state.activeArtboardId ||
       contentRevision(current.state) !== revision || current.state.guideSettings !== basis.state.guideSettings) {
    throw new Error('文档已更改，超分结果已放弃')
   }
   dispatch({ type: 'apply-document-upscale', document, revision, expectedGuides: basis.state.guideSettings, artboardId: basis.state.activeArtboardId })
  }catch(e){if(!c.signal.aborted)message.error(e instanceof Error?e.message:'增强失败，原图未改变')}
  finally{if(controller.current===c){controller.current=null;setBusy(false)}}
 }
 return <>
   <UpscaleSizeControls<2 | 4> key={`${model}-${documentId}-${state.activeArtboardId}`} factors={espcn ? ESPCN_FACTORS : FIXED_4X_FACTORS} width={width} height={height} disabled={busy} executeLabel="执行超分" onExecute={size => void run(size)} />
   {busy && <button type="button" onClick={cancel}>取消增强</button>}
   {busy && <span className="tool-options-status" role="status">{progress || '处理中…'}</span>}
 </>
}
