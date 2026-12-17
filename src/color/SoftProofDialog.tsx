import { SelectField } from '../ui/SelectField'
import { Checkbox } from '../ui/Checkbox'
import { FloatingSurface } from '../ui/FloatingSurface'
import '../render/exportDialog.css'
import { useEffect, useState } from 'react'
import { useEditor } from '../state/editor'
import { defaultSoftProofSettings, makeSoftProofProfile, type SoftProofSettings } from './softProof'
export function SoftProofDialog({ onClose }: { onClose: () => void }) {
 const {state,dispatch}=useEditor(); const [draft,setDraft]=useState<SoftProofSettings>(state.proofSettings ?? defaultSoftProofSettings())
 useEffect(()=>{ const f=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();onClose()}}; document.addEventListener('keydown',f);return()=>document.removeEventListener('keydown',f)},[onClose])
 const patch=(p:Partial<SoftProofSettings>)=>setDraft(v=>({...v,...p}))
 const loadProfile=async(e:React.ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(!file)return;try{patch({targetProfile:makeSoftProofProfile(new Uint8Array(await file.arrayBuffer()),file.name)});setError('')}catch(err){setError(err instanceof Error?err.message:'ICC 读取失败')}}
 const [error,setError]=useState('')
 return <div className="export-dialog-backdrop"><FloatingSurface role="dialog" aria-modal="true" aria-label="校样设置" className="export-dialog" title="校样设置" onClose={onClose}><p>软打样只叠加预览，不改变源像素或普通导出。</p>{error?<p role="alert">{error}</p>:null}<label>目标 ICC <input type="file" accept=".icc,.icm" onChange={loadProfile}/></label><label><Checkbox disabled={!draft.targetProfile} checked={draft.enabled} onChange={e=>patch({enabled:e.target.checked})}/> 开启软打样</label><label>渲染意图<SelectField value={draft.renderingIntent} onValueChange={value => patch({renderingIntent:value as SoftProofSettings['renderingIntent']})}><option value="perceptual">感知</option><option value="relative-colorimetric">相对色度</option><option value="saturation">饱和度</option><option value="absolute-colorimetric">绝对色度</option></SelectField></label><label><Checkbox checked={draft.blackPointCompensation} onChange={e=>patch({blackPointCompensation:e.target.checked})}/> 黑点补偿</label><label><Checkbox checked={draft.simulatePaperWhite} onChange={e=>patch({simulatePaperWhite:e.target.checked})}/> 模拟纸白</label><label><Checkbox checked={draft.simulateBlackInk} onChange={e=>patch({simulateBlackInk:e.target.checked})}/> 模拟黑墨</label><label>目标总墨量 <input type="number" min="1" max="400" value={Math.round(draft.totalInkLimit*100)} onChange={e=>patch({totalInkLimit:Math.max(1,Math.min(400,Number(e.target.value)))/100})}/> %</label><p aria-live="polite">{draft.enabled?'正在打样':'未开启打样'} · 目标配置：{draft.targetProfile?.name ?? '未选择（需提供目标 ICC）'}</p><div><button onClick={onClose}>取消</button><button disabled={draft.enabled && !draft.targetProfile} onClick={()=>{if(draft.enabled&&!draft.targetProfile){setError('请选择目标 ICC 后再开启软打样');return}dispatch({type:'set-soft-proof',settings:draft});onClose()}}>应用设置</button></div></FloatingSurface></div>
}
