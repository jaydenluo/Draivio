import {cloudAccount,type CloudModel} from './cloudAccount'
import type {ServiceConnection} from '../creation/serviceConnections'
import type {ImageModelCapabilities} from '../creation/imageEditCapabilities'
export const OFFICIAL_CLOUD_ID='draivio-cloud'
export function officialModel(code:string,kind:'image'|'text'):CloudModel|undefined{
 const state=cloudAccount.getSnapshot()
 return state.authenticated?state.models.find(model=>(model.code===code||model.id===code)&&model.availability?.available===true&&model.modality===kind&&(kind==='image'?model.capabilities.some(cap=>cap==='image'||cap==='image-edit'):model.capabilities.some(cap=>cap==='text'||cap==='chat'))):undefined
}
export function officialImageCapabilities(model:CloudModel):ImageModelCapabilities{
 // The gateway accepts OpenAI-style JSON edits. The selected server route determines support.
 const available = !!officialModel(model.code,'image')
 return {generate:available,edit:available,reference:available,encoding:'base64-json',...(available ? {maskedEdit:{semantics:'transparent-edit' as const}} : {}),...(Array.isArray(model.constraints.sizes)&&model.constraints.sizes.every(s=>typeof s==='string')?{sizes:model.constraints.sizes as string[]}:{}),...(Array.isArray(model.constraints.quality)&&model.constraints.quality.every(q=>['auto','low','medium','high'].includes(String(q)))?{quality:model.constraints.quality as ('auto'|'low'|'medium'|'high')[]}: {})}
}
/** Ephemeral routing metadata; never persist this connection and never expose session credentials. */
export function getOfficialCloudConnection():ServiceConnection|undefined{
 const state=cloudAccount.getSnapshot();if(!state.authenticated)return undefined
 const models=state.models.filter(model=>officialModel(model.code,'image')||officialModel(model.code,'text'))
 return {id:OFFICIAL_CLOUD_ID,provider:'Draivio 云端',name:'官方账户积分',baseUrl:'official-cloud-session',apiKey:'',protocol:'openai_compatible',enabled:true,models:models.map(m=>m.code),modelCapabilities:Object.fromEntries(models.map(m=>[m.code,{image:!!officialModel(m.code,'image'),text:!!officialModel(m.code,'text'),vision:m.constraints.supportsImageInput===true}])),imageCapabilities:Object.fromEntries(models.filter(m=>m.modality==='image').map(m=>[m.code,officialImageCapabilities(m)])),generation:{multiImage:'split',concurrency:1,sendSize:true,quality:'omit'}}
}

/** Respect the catalog default within one output modality, skipping unavailable offers. */
export function officialDefaultModel(kind: 'image' | 'text'): CloudModel | undefined {
 const models = cloudAccount.getSnapshot().models.filter(model => !!officialModel(model.code, kind))
 return models.find(model => model.isDefault === true) ?? models[0]
}
