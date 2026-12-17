import {act,fireEvent,render,screen,waitFor,within} from '@testing-library/react'
import {afterEach,it,expect,vi} from 'vitest'
import {EditorProvider,useEditor,type EditorState,type EditorAction} from '../state/editor'
import {AIComposer} from './AIComposer'
import {createSelection} from '../canvas/selectionGeometry'
import * as raster from '../canvas/rasterTools'
import { Resvg } from '@resvg/resvg-js'
let latest:EditorState,edit:(a:EditorAction)=>void
const connection={id:'reasoning',name:'Local',provider:'Local',baseUrl:'http://127.0.0.1:45678/v1',apiKey:'local-test-only',protocol:'openai_compatible' as const,models:['vision'],enabled:true,modelCapabilities:{vision:{text:true,vision:true,image:false}},assistantModel:'vision'}
const canvasIntent={kind:'smart-plan',target:'object',targetIds:['art'],summary:'编辑画布',question:''}
const chatResponse=(content:object)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(content)}}]}))
const result={steps:[{id:'s1',tool:'move',args:{layerId:'art',dx:10,dy:0},dependsOn:[]}],explanation:'模型建议移动',clarifications:[],warnings:[]}
function Probe(){const {state,dispatch}=useEditor();latest=state;edit=dispatch;return <AIComposer/>}
function setup(){localStorage.setItem('draivio-service-connections-v1',JSON.stringify([connection]));vi.spyOn(window,'confirm').mockReturnValue(true);render(<EditorProvider><Probe/></EditorProvider>);fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'为当前画面建立一套复杂的光影层次方案'}})}
afterEach(()=>vi.restoreAllMocks())

it('previews local relighting before adopting it and undoes the change', async () => {
 vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(chatResponse({
  ...canvasIntent, plan:{...result,steps:[{id:'light',tool:'relightLayer',args:{layerId:'art',direction:'top',intensity:45},dependsOn:[]}]},
 }))
 setup()
 act(()=>edit({type:'set-layer-adjustment',id:'art',key:'contrast',value:20}))
 const original = latest.layers
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}))
 const preview = await screen.findByRole('region',{name:'编辑效果预览'})
 expect(latest.layers).toBe(original)
 fireEvent.click(within(preview).getByRole('button',{name:'采用预览'}))
 expect(latest.layers[0].adjustments?.exposureEV).toBeCloseTo(.315)
 expect(latest.layers[0].adjustments?.contrast).toBe(20)
 fireEvent.click(screen.getByRole('button',{name:'撤销本次编辑'}))
 expect(latest.layers[0].adjustments).toEqual(original[0].adjustments)
})

function repairResponse() {
 return chatResponse({
  ...canvasIntent,
  plan:{...result,steps:[{id:'repair',tool:'repairSelection',args:{layerId:'art'},dependsOn:[]}]},
 })
}

it('clips local repair to the current selection and applies an undoable repair layer', async () => {
 const png = new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#14283c"/><rect x="3" y="3" width="1" height="1" fill="red"/></svg>').render().asPng()
 const decode = vi.spyOn(raster,'rasterizeSvgPixels').mockImplementation(async svg => {
  const image = new Resvg(raster.serializeSvg(svg).source).render()
  return {width:image.width,height:image.height,data:new Uint8ClampedArray(image.pixels)}
 })
 const encode = vi.spyOn(raster,'imageToPng').mockReturnValue('data:image/png;base64,result')
 vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(repairResponse())
 setup()
 act(()=>{
  edit({type:'restore-project',document:{documentWidth:8,documentHeight:8}})
  edit({type:'set-layer-source',id:'art',source:'data:image/png;base64,'+Buffer.from(png).toString('base64')})
  edit({type:'commit-selection',selection:createSelection('rectangle',{x:37.5,y:37.5,width:12.5,height:12.5})})
 })
 const original = latest.layers
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 const confirm = await screen.findByRole('button',{name:'确认执行计划'})
 expect(decode).not.toHaveBeenCalled()
 fireEvent.click(confirm)
 const preview = await screen.findByRole('region',{name:'编辑效果预览'},{timeout:10_000})
 expect(latest.layers).toBe(original)
 expect(encode.mock.lastCall?.[0].data.slice(108,112)).toEqual(new Uint8ClampedArray([20,40,60,255]))
 expect(encode.mock.lastCall?.[0].data.slice(0,4)).toEqual(new Uint8ClampedArray(4))
 fireEvent.click(within(preview).getByRole('button',{name:'采用预览'}))
 expect(latest.layers.find(layer=>layer.className==='layer-repair')?.repairSourceIds).toEqual(['art'])
 expect(latest.layers.find(layer=>layer.id==='art')).toEqual(original[0])
 fireEvent.click(screen.getByRole('button',{name:'撤销本次编辑'}))
 expect(latest.layers).toEqual(original)
},15_000)

it('refuses local repair without a selection', async () => {
 const decode = vi.spyOn(raster,'rasterizeSvgPixels')
 vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(repairResponse())
 setup()
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 expect(await screen.findByRole('alert')).toHaveTextContent('选区')
 expect(decode).not.toHaveBeenCalled()
})

it('blocks adoption if the repair selection changes during preview', async () => {
 const data = new Uint8ClampedArray(8 * 8 * 4)
 for (let pixel = 0; pixel < 64; pixel++) data.set(pixel === 27 ? [255,0,0,255] : [20,40,60,255],pixel * 4)
 vi.spyOn(raster,'rasterizeSvgPixels').mockResolvedValue({width:8,height:8,data})
 vi.spyOn(raster,'imageToPng').mockReturnValue('data:image/png;base64,result')
 vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(repairResponse())
 setup()
 act(()=>{
  edit({type:'restore-project',document:{documentWidth:8,documentHeight:8}})
  edit({type:'commit-selection',selection:createSelection('rectangle',{x:37.5,y:37.5,width:12.5,height:12.5})})
 })
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 fireEvent.click(await screen.findByRole('button',{name:'确认执行计划'}))
 const preview = await screen.findByRole('region',{name:'编辑效果预览'})
 act(()=>edit({type:'clear-selection'}))
 expect(within(preview).getByRole('button',{name:'采用预览'})).toBeDisabled()
 expect(latest.layers.some(layer=>layer.className==='layer-repair')).toBe(false)
})

it('applies a clipped two-color gradient and adds an independent editable shape', async () => {
 const selection = createSelection('ellipse', {x:10,y:20,width:35,height:25})
 const fetcher = vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(chatResponse({
  kind:'smart-plan',target:'document',targetIds:[],summary:'添加渐变和形状',question:'',
  plan:{explanation:'添加渐变和形状',clarifications:[],warnings:[],steps:[
   {id:'gradient',tool:'fillGradient',args:{layerId:'art',color:'#ff0000',endColor:'#0000ff',direction:'top-to-bottom'},dependsOn:[]},
   {id:'shape',tool:'createShape',args:{kind:'ellipse',x:50,y:125,width:100,height:125,color:'#aaddff'},dependsOn:['gradient']},
  ]},
 }))
 setup()
 act(()=>edit({type:'commit-selection',selection}))
 fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'选区填红蓝渐变，再添加浅蓝椭圆'}})
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 await waitFor(()=>expect(latest.canvasShapes).toHaveLength(2))
 expect(fetcher).toHaveBeenCalledTimes(1)
 const [gradient, shape] = latest.canvasShapes
 expect(gradient).toMatchObject({kind:'gradient',color:'#ff0000',endColor:'#0000ff',selection,from:{x:10,y:20},to:{x:10,y:45}})
 expect(shape).toMatchObject({kind:'ellipse',rect:{x:10,y:20,width:20,height:20}})
 expect(latest.layers.find(layer=>layer.id===shape.layerId)?.kind).toBe('shape')
 fireEvent.click(screen.getByRole('button',{name:'撤销本次编辑'}))
 expect(latest.canvasShapes).toHaveLength(0)
 expect(latest.layers.some(layer=>layer.id===shape.layerId)).toBe(false)
})

it('discovers available operations and applies a two-step edit with one request and one undo', async () => {
 const selection = createSelection('ellipse', {x:10,y:20,width:35,height:25})
 const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(chatResponse({
  kind:'smart-plan',target:'document',targetIds:[],summary:'填色并新增文字',question:'',imageParameters:{},
  plan:{explanation:'填色并添加文字',clarifications:[],warnings:[],steps:[
   {id:'fill',tool:'fillSelection',args:{layerId:'art',color:'#aaddff'},dependsOn:[]},
   {id:'text',tool:'createText',args:{text:'好美丽'},dependsOn:['fill']},
  ]},
 }))
 setup()
 act(()=>edit({type:'commit-selection', selection}))
 const before = latest.undoStack.length
 fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'在选区填浅蓝色，再加一层「好美丽」的可编辑文字'}})
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 await waitFor(()=>expect(latest.canvasTexts[0]?.text).toBe('好美丽'))
 expect(fetcher).toHaveBeenCalledTimes(1)
 const request = JSON.parse(fetcher.mock.calls[0][1]!.body as string)
 expect(request.messages[0].content).toContain('fillSelection')
 expect(latest.canvasShapes[0]).toMatchObject({kind:'fill',layerId:'art',color:'#aaddff',selection})
 expect(latest.conversationRuns?.at(-1)?.results).toEqual([
  {tool:'fillSelection',targetIds:['art'],changed:true},
  {tool:'createText',targetIds:[latest.canvasTexts[0].layerId],changed:true},
 ])
 expect(latest.undoStack).toHaveLength(before + 2) // Draft typing and one canvas transaction.
 fireEvent.click(screen.getByRole('button',{name:'撤销本次编辑'}))
 expect(latest.canvasTexts).toHaveLength(0)
 expect(latest.canvasShapes).toHaveLength(0)
})

it('rejects a plan with an unavailable fill before applying its earlier text step', async () => {
 const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(chatResponse({
  kind:'smart-plan',target:'document',targetIds:[],summary:'添加文字并填色',question:'',
  plan:{explanation:'编辑',clarifications:[],warnings:[],steps:[
   {id:'text',tool:'createText',args:{text:'好美丽'},dependsOn:[]},
   {id:'fill',tool:'fillSelection',args:{layerId:'art',color:'#aaddff'},dependsOn:['text']},
  ]},
 }))
 setup()
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 expect(await screen.findByRole('alert')).toHaveTextContent('选区')
 expect(latest.canvasTexts).toHaveLength(0)
 expect(latest.canvasShapes).toHaveLength(0)
 expect(fetcher).toHaveBeenCalledTimes(1)
 expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string).messages[0].content).not.toContain('"name":"fillSelection"')
})

it('edits a named text object in place and restores its original text on undo', async () => {
 const object = {id:'copy',layerId:'copy-layer',text:'旧标题',x:12,y:22,fontFamily:'serif',fontSize:32,fontWeight:'400',color:'#123456',align:'left' as const}
 const fetcher = vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(chatResponse({
  kind:'smart-plan',target:'object',targetIds:['copy-layer'],summary:'修改标题',question:'',
  plan:{explanation:'修改标题',clarifications:[],warnings:[],steps:[
   {id:'title',tool:'editText',args:{layerId:'copy-layer',textId:'copy',text:'新标题'},dependsOn:[]},
  ]},
 }))
 setup()
 act(()=>edit({type:'create-text-layer',object}))
 fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'把旧标题改成新标题'}})
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 await waitFor(()=>expect(latest.canvasTexts[0]).toMatchObject({...object,text:'新标题'}))
 expect(fetcher).toHaveBeenCalledTimes(1)
 fireEvent.click(screen.getByRole('button',{name:'撤销本次编辑'}))
 expect(latest.canvasTexts[0]).toMatchObject(object)
})

it('requires confirmation when a plan includes a destructive step', async () => {
 vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(chatResponse({
  ...canvasIntent, plan:{...result,steps:[{id:'remove',tool:'delete',args:{layerId:'art'},dependsOn:[],impact:'safe'}]},
 }))
 setup()
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 const confirm = await screen.findByRole('button',{name:'确认执行计划'})
 expect(latest.layers.some(layer=>layer.id==='art')).toBe(true)
 fireEvent.click(confirm)
 await waitFor(()=>expect(latest.layers.some(layer=>layer.id==='art')).toBe(false))
})
it('keeps a pending plan when the composer is minimized and reopened',async()=>{
 vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(chatResponse(canvasIntent)).mockResolvedValueOnce(chatResponse(result))
 setup()
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 await screen.findByRole('button',{name:'确认执行计划'})
 fireEvent.click(screen.getByRole('button',{name:'收起聊天记录'}))
 expect(screen.queryByRole('button',{name:'确认执行计划'})).not.toBeInTheDocument()
 fireEvent.click(screen.getByRole('button',{name:'展开聊天记录'}))
 expect(screen.getByRole('button',{name:'确认执行计划'})).toBeEnabled()
 fireEvent.click(screen.getByRole('button',{name:'最小化 AI 对话框'}))
 fireEvent.click(screen.getByRole('button',{name:'展开 AI 对话框'}))
 fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'新草稿'}})
 fireEvent.click(screen.getByRole('button',{name:'确认执行计划'}))
 await waitFor(()=>expect(latest.layers[0].transform?.rect.x).toBe(2))
 expect(screen.getByRole('textbox',{name:'AI 操作'})).toHaveValue('新草稿')
})

it('uses the model plan to create and undo an editable text layer from chat',async()=>{
 const fetcher = vi.spyOn(globalThis,'fetch')
  .mockResolvedValueOnce(chatResponse({...canvasIntent,target:'document',targetIds:[]}))
  .mockResolvedValueOnce(chatResponse({...result,explanation:'新增文字图层',steps:[{
   id:'s1',tool:'createText',args:{text:'好美丽'},dependsOn:[],
  }]}))
 setup()
 fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'增加一个 可编辑的文字图层，文字内容是『好美丽』'}})
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 const confirm = await screen.findByRole('button',{name:'确认执行计划'})
 expect(confirm).toBeEnabled()
 expect(fetcher).toHaveBeenCalledTimes(2)
 expect(latest.canvasTexts).toHaveLength(0)
 fireEvent.click(confirm)
 await waitFor(()=>expect(latest.canvasTexts).toHaveLength(1))
 const [text] = latest.canvasTexts
 expect(text).toMatchObject({text:'好美丽',x:10,y:10})
 expect(latest.layers.find(layer=>layer.id===text.layerId)).toMatchObject({kind:'text',textObjectId:text.id})
 fireEvent.click(screen.getByRole('button',{name:'撤销本次编辑'}))
 await waitFor(()=>expect(latest.canvasTexts).toHaveLength(0))
 expect(latest.layers.some(layer=>layer.id===text.layerId)).toBe(false)
})
it('analyzes before sending the reference to the planner and applies the confirmed plan',async()=>{
 const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(chatResponse(canvasIntent)).mockResolvedValueOnce(chatResponse(result))
 setup();fireEvent.change(screen.getByLabelText('选择图片'),{target:{files:[new File(['png'],'reference.png',{type:'image/png'})]}})
 await waitFor(()=>expect(screen.getByAltText('已添加图片 reference.png')).toBeInTheDocument())
 const before=latest.layers
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}));await waitFor(()=>expect(screen.getByText('模型建议移动')).toBeInTheDocument())
 const body=JSON.parse(fetcher.mock.calls[1][1]!.body as string);expect(body.model).toBe('vision');expect(body.messages[1].content[1].image_url.url).toMatch(/^data:image\/png;base64,/);expect(latest.layers).toBe(before)
 expect(latest.layers).toBe(before)
 fireEvent.click(screen.getByText('确认执行计划'));await waitFor(()=>expect(latest.layers[0].transform?.rect.x).toBe(2))
 expect(screen.queryByRole('region',{name:'编辑效果预览'})).not.toBeInTheDocument()
 expect(JSON.stringify(latest)).not.toContain('local-test-only')
})
it('isolates cancelled and stale model completions without publishing plans or document changes',async()=>{
 const pending:((x:Response)=>void)[]=[];vi.spyOn(globalThis,'fetch').mockImplementation(()=>new Promise(r=>pending.push(r)))
 setup();const before=latest.layers;fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}));await waitFor(()=>expect(pending).toHaveLength(1));fireEvent.click(screen.getByRole('button',{name:'停止当前任务'}))
 await act(async()=>pending[0](new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(result)}}]}))))
 expect(screen.queryByText('模型建议移动')).not.toBeInTheDocument();expect(latest.layers).toBe(before)
 fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'为当前画面建立一套复杂的光影层次方案'}})
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}));await waitFor(()=>expect(pending).toHaveLength(2));act(()=>edit({type:'rename-layer',id:'art',name:'manual'}));await act(async()=>pending[1](chatResponse(canvasIntent)))
 expect(screen.queryByText('模型建议移动')).not.toBeInTheDocument();expect(screen.getByText(/文档已更改/)).toBeInTheDocument()
})


it('uses the same stop icon while planning and ignores the cancelled response',async()=>{
 let respond!:(response:Response)=>void
 vi.spyOn(globalThis,'fetch').mockImplementation(()=>new Promise(resolve=>{respond=resolve}))
 setup();fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 const reply=screen.getByRole('group',{name:'AI 处理结果'})
 expect(within(reply).getByRole('status')).toHaveTextContent('正在思考')
 expect(reply).not.toHaveTextContent('编辑画布')
 expect(within(reply).queryByRole('button')).not.toBeInTheDocument()
 const stop=await screen.findByRole('button',{name:'停止当前任务'})
 expect(stop).toBeEnabled();fireEvent.click(stop)
 expect(within(reply).queryByRole('status')).not.toBeInTheDocument()
 expect(screen.getByRole('button',{name:'执行 AI 操作'})).toBeEnabled()
 await act(async()=>respond(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(result)}}]}))))
 expect(screen.queryByRole('button',{name:'确认执行计划'})).not.toBeInTheDocument()
})


it('asks the configured reasoning model about ambiguous requests and keeps its question in chat',async()=>{
 const intent={kind:'clarify',target:'auto',targetIds:[],summary:'需要具体目标',question:'你希望改善光线还是修改文字？'}
 const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValue(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(intent)}}]})))
 setup()
 fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'这样会更好看吗'}})
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 const history=screen.getByRole('region',{name:'AI 聊天记录'})
 const reply=within(history).getByRole('group',{name:'AI 处理结果'})
 expect(await within(reply).findByText(intent.question)).toBeInTheDocument()
 expect(fetcher).toHaveBeenCalledOnce()
 expect(String(fetcher.mock.calls[0][0])).toContain('/chat/completions')
 expect(screen.getByRole('textbox',{name:'AI 操作'})).toHaveValue('')
})

it.each(['帮我生成图片', '把天空改成黄昏', '向右移动10像素', '撤销刚才'])(
 'asks the reasoning model before acting on the explicit message %s',
 async prompt => {
  const intent = {kind:'clarify',target:'auto',targetIds:[],summary:'需要具体要求',question:'请补充本次要求。'}
  const fetcher = vi.spyOn(globalThis,'fetch').mockResolvedValue(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(intent)}}]})))
  setup()
  fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:prompt}})
  const before = latest.layers
  fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
  const history = screen.getByRole('region',{name:'AI 聊天记录'})
  expect(await within(history).findByText(intent.question)).toBeInTheDocument()
  expect(fetcher).toHaveBeenCalledOnce()
  expect(String(fetcher.mock.calls[0][0])).toContain('/chat/completions')
  const payload = JSON.parse(fetcher.mock.calls[0][1]?.body as string)
  const request = JSON.parse(payload.messages[1].content)
  expect(request.prompt).toBe(prompt)
  expect(request.context.layers[0]).not.toHaveProperty('source')
  expect(latest.layers).toBe(before)
  expect(latest.aiResults).toHaveLength(0)
 }
)

it('opens a generation canvas with the model interpretation after analysis returns', async () => {
 const imageModel = 'gpt-image-1'
 localStorage.setItem('draivio-service-connections-v1',JSON.stringify([{...connection,models:['vision',imageModel]}]))
 let resolveAnalysis!: (response: Response) => void
 const fetcher=vi.spyOn(globalThis,'fetch').mockImplementationOnce(()=>new Promise(resolve=>{resolveAnalysis=resolve}))
   .mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==' }] })))
 function GenerationProbe() {
  const {state,dispatch}=useEditor()
  latest=state
  edit=dispatch
  return <AIComposer generateOnCanvas />
 }
 render(<EditorProvider><GenerationProbe/></EditorProvider>)
 act(()=>{
  edit({type:'set-composer-source',sourceId:connection.id})
  edit({type:'set-composer-parameter',parameter:'model',value:imageModel})
 })
 fireEvent.change(screen.getByRole('textbox',{name:'AI 操作'}),{target:{value:'帮我生成两张海报'}})
 fireEvent.click(screen.getByRole('button',{name:'执行 AI 操作'}))
 await waitFor(()=>expect(fetcher).toHaveBeenCalledOnce())
 expect(latest.layers.some(layer=>layer.id==='art')).toBe(true)
 await act(async()=>resolveAnalysis(chatResponse({
  kind:'generate',target:'document',targetIds:[],summary:'生成两张海报',question:'',imageParameters:{count:2},
 })))
 await waitFor(()=>expect(latest.composerParameters.count).toBe('2 张'))
 expect(latest.layers.some(layer=>layer.id==='art')).toBe(false)
})
