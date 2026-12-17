import { invoke, isTauri } from '@tauri-apps/api/core'
import { expect,it,vi,afterEach } from 'vitest'
import { parseSegmentation,resolveTarget,requestSegmentation } from './targetResolver'
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: vi.fn() }))
const response=(candidates:unknown[]= [{id:'a',label:'衣服',confidence:.95,alpha:[0,128,255,0]}])=>({width:2,height:2,candidates})
afterEach(()=>vi.restoreAllMocks())
it('validates soft alpha and forces explicit ambiguity/low-confidence choice',()=>{const r=parseSegmentation(response());expect(resolveTarget(r)).toEqual({kind:'resolved',candidate:r.candidates[0]});expect(resolveTarget(parseSegmentation(response([{id:'a',label:'衣服',confidence:.99,alpha:[0,0,255,0]},{id:'b',label:'衣服',confidence:.98,alpha:[0,255,0,0]}]))).kind).toBe('choose');expect(resolveTarget(parseSegmentation(response([{id:'a',label:'玻璃',confidence:.4,alpha:[10,30,0,0]}]))).kind).toBe('choose');expect(()=>resolveTarget(r,'missing')).toThrow()})
it.each([response([]),response([{id:'a',label:'x',confidence:2,alpha:[255,0,0,0]}]),response([{id:'a',label:'x',confidence:.9,alpha:[0,0,0,0]}]),response([{id:'a',label:'x',confidence:.9,alpha:[NaN,0,255,0]}]),{...response(),width:1.5}])('rejects empty/invalid model masks without manufactured fallback %j',(r)=>expect(()=>parseSegmentation(r)).toThrow())
it('uses shared real HTTP JSON contract and rejects missing endpoint before network',async()=>{const fetch=vi.spyOn(globalThis,'fetch').mockResolvedValue(new Response(JSON.stringify(response()),{headers:{'Content-Type':'application/json'}}));await expect(requestSegmentation({endpoint:'',image:'data:image/png;base64,a',target:'subject'})).rejects.toThrow('未配置');expect(fetch).not.toHaveBeenCalled();const r=await requestSegmentation({endpoint:'http://127.0.0.1:8000/segment',image:'data:image/png;base64,a',target:'object',query:'衣服'});expect(r.width).toBe(2);expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toMatchObject({target:'object',query:'衣服',image:'data:image/png;base64,a'})})


it.each(['u2net', 'rmbg-2.0'] as const)('sends the PNG and %s through desktop IPC without fetching a URL', async model => {
  vi.mocked(isTauri).mockReturnValue(true)
  vi.mocked(invoke).mockResolvedValue({ ...response(), model: `${model}-onnx` })
  const fetch = vi.spyOn(globalThis, 'fetch')
  const image = 'data:image/png;base64,a'
  const result = await requestSegmentation({ endpoint: 'native://segment', image, model, target: 'subject' })
  expect(invoke).toHaveBeenCalledWith('image_segment', { image, model })
  expect(fetch).not.toHaveBeenCalled()
  expect([...result.candidates[0].alpha]).toEqual([0, 128, 255, 0])
})
