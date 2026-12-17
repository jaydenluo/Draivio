import {act,fireEvent,render,screen,waitFor} from '@testing-library/react'
import {afterEach,expect,it,vi} from 'vitest'
import {RestorationPanel} from './RestorationPanel'
import {MessageHost} from '../../components/MessageHost'
import {EditorProvider,useEditor,initialEditorState,type EditorState} from '../../state/editor'
import * as pixelIO from '../maskedEdit/workflow'
import {testMaskedIO} from '../maskedEdit/testIO'
import {encodeProject,decodeProject} from '../../document/projectFormat'
const image={width:225,height:4,data:new Uint8ClampedArray(225*4*4)}
for(let i=0;i<image.data.length;i+=4)image.data.set([30,50,70,255],i)
const source=testMaskedIO.encode(image)
const hiddenSource=testMaskedIO.encode({width:3,height:2,data:new Uint8ClampedArray(24).fill(128)})
let current:EditorState
type RestorationPanelProps = NonNullable<React.ComponentProps<typeof RestorationPanel>>
function Harness({ model }: RestorationPanelProps){const {state,dispatch}=useEditor();current=state;return <>
 <button onClick={()=>dispatch({type:'restore-project',document:{...structuredClone(initialEditorState),documentWidth:225,documentHeight:4,layers:[{id:'photo',name:'original portrait',className:'layer-art',kind:'image',source,visible:true,opacity:100,blendMode:'正常'},{id:'hidden',name:'hidden pixels',className:'layer-art',kind:'image',source:hiddenSource,visible:false,opacity:72,blendMode:'正常'}],selectedLayerId:'photo',selectedLayerIds:['photo'],canvasShapes:[],canvasTexts:[],brushStrokes:[],sceneOrder:[],layerMasks:{},aiResults:[]}})}>prepare original</button>
 <button onClick={()=>dispatch({type:'rename-layer',id:'photo',name:'changed during inference'})}>change content</button>
 <button onClick={()=>dispatch({type:'undo'})}>undo upscale</button>
 <RestorationPanel model={model}/><MessageHost/>
 </>}
function mount(model?: RestorationPanelProps['model']){vi.spyOn(pixelIO,'decodePixels').mockImplementation(testMaskedIO.decode);vi.spyOn(pixelIO,'encodePixels').mockImplementation(testMaskedIO.encode);render(<EditorProvider><Harness model={model}/></EditorProvider>);fireEvent.click(screen.getByText('prepare original'))}
// These fixed RGBA responses exercise transport/tile assembly, not learned model quality.
function reply(body:any,value=100){const width=body.image.width*body.scale,height=body.image.height*body.scale,data=[];for(let i=0;i<width*height;i++)data.push(value,60,80,255);return new Response(JSON.stringify({model:body.model,width,height,data}),{status:200})}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
it.each(['espcn', 'realesrgan-x4plus'] as const)('uses native %s inference and delivers the exact requested PNG dimensions', async model => {
 const scales: number[] = []
 vi.stubGlobal('fetch', vi.fn(async (_url, options) => {
  const body = JSON.parse(options.body)
  scales.push(body.scale)
  return reply(body)
 }))
 mount(model)
 fireEvent.click(screen.getByRole('button', { name: '目标分辨率' }))
 fireEvent.change(screen.getByRole('spinbutton', { name: '目标宽度' }), { target: { value: '600' } })
 expect(screen.getByRole('spinbutton', { name: '目标高度' })).toHaveValue(11)
 fireEvent.click(screen.getByRole('button', { name: '执行超分' }))
 await waitFor(() => expect(current.documentWidth).toBe(600))
 expect(scales).toEqual([4, 4, 4])
 expect(current.documentHeight).toBe(11)
 const pixels = await testMaskedIO.decode(current.layers[0].source!)
 expect(pixels).toMatchObject({ width: 600, height: 11 })
 expect(pixels.data.slice(0, 4)).toEqual(Uint8ClampedArray.of(100, 60, 80, 255))
})
it('applies all raster layers and the canvas atomically, including hidden layers', async () => {
 const fetch = vi.fn(async (_url, options) => fetch.mock.calls.length === 3 ? new Response('{}', {status:507}) : reply(JSON.parse(options.body)))
 vi.stubGlobal('fetch', fetch)
 mount()
 const original = current
 fireEvent.click(screen.getByText('执行超分'))
 await screen.findByText(/修复后端显存或内存不足/)
 expect(current.layers).toEqual(original.layers)
 expect(current.documentWidth).toBe(225)
 expect(current.undoStack).toEqual(original.undoStack)

 fireEvent.click(screen.getByText('执行超分'))
 await waitFor(() => expect(current.documentWidth).toBe(450))
 expect(current.documentHeight).toBe(8)
 expect(current.artboards[0]).toMatchObject({width:450,height:8})
 expect(current.layers.map(layer => layer.id)).toEqual(['photo','hidden'])
 expect(current.layers[1]).toMatchObject({visible:false,opacity:72})
 expect(await testMaskedIO.decode(current.layers[0].source!)).toMatchObject({width:450,height:8})
 expect(await testMaskedIO.decode(current.layers[1].source!)).toMatchObject({width:6,height:4})
 expect(current.aiResults).toEqual(original.aiResults)
 expect(current.undoStack).toHaveLength(original.undoStack.length+1)
 const saved = decodeProject(await encodeProject(current,{id:'upscale',name:'upscaled'})).document
 expect(saved.layers.map(layer=>layer.source)).toEqual(current.layers.map(layer=>layer.source))
 fireEvent.click(screen.getByText('undo upscale'))
 expect(current.layers).toEqual(original.layers)
 expect(current.documentWidth).toBe(original.documentWidth)
})
it('discards cancelled late transport output and stale document results without candidate or content mutation',async()=>{
 let finish:(response:Response)=>void=()=>{},pending:any
 const fetch=vi.fn(async(_url,options)=>{pending=JSON.parse(options.body);return new Promise<Response>(resolve=>{finish=resolve})});vi.stubGlobal('fetch',fetch)
 mount();const original=structuredClone(current!),undo=current!.undoStack.length
 fireEvent.click(screen.getByText('执行超分'));await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1))
 fireEvent.click(screen.getByText('取消增强'));await act(async()=>finish(reply(pending)))
 expect(current!.aiResults).toHaveLength(0);expect(current!.layers).toEqual(original.layers);expect(current!.undoStack).toHaveLength(undo)
 // Second run completes both actual tiles after an intervening content edit.
 fetch.mockImplementation(async(_url,options)=>{const body=JSON.parse(options.body);if(fetch.mock.calls.length===2){pending=body;return new Promise<Response>(resolve=>{finish=resolve})}return reply(body)})
 fireEvent.click(screen.getByText('执行超分'));await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));fireEvent.click(screen.getByText('change content'));const edited=structuredClone(current!.layers),editUndo=current!.undoStack.length
 await act(async()=>finish(reply(pending)))
 await screen.findByText('文档已更改，超分结果已放弃')
 expect(fetch).toHaveBeenCalledTimes(4);expect(current!.aiResults).toHaveLength(0);expect(current!.layers).toEqual(edited);expect(current!.undoStack).toHaveLength(editUndo)
})
