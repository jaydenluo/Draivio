import {beforeEach,expect,it,vi} from 'vitest'
import {imageMime,nativeEditingError,readNativeOriginal} from './imageImportSource'
import type {ImageAssetResource,ImageAssetMetadata} from './imageAssetTypes'
const metadata:ImageAssetMetadata={width:400,height:200,bands:3,sampleType:'u8',orientation:6,pages:1,format:'jpeg',editingSupported:true,profileHash:null}
const resource:ImageAssetResource={resourceId:'r',session:'s',assetId:'a',revision:1,role:'original',mime:'image/jpeg',bytes:300000,width:400,height:200,coordinateSpace:'source',resourceUrl:'native://opaque',displayTransformHash:null}
const invoke = vi.hoisted(() => vi.fn())
vi.mock('@tauri-apps/api/core', () => ({ invoke }))
beforeEach(() => invoke.mockReset())

it('reads bounded original chunks and handles both Tauri binary response forms', async () => {
  const source = Uint8Array.from({ length: resource.bytes }, (_, i) => i % 256)
  invoke.mockImplementation(async (command, args?: { offset: number; length: number }) => {
    if (command !== 'image_asset_read_original_chunk' || !args) return
    const { offset, length } = args
    const bytes = source.slice(offset, offset + length)
    return offset === 0 ? bytes.buffer : Array.from(bytes)
  })
  expect(await readNativeOriginal(resource, new AbortController().signal)).toEqual(source)
  expect(invoke.mock.calls.filter(([command]) => command === 'image_asset_read_original_chunk').map(([, args]) => [args.offset, args.length])).toEqual([[0, 262144], [262144, 37856]])
})
it('rejects a short native response', async () => {
  invoke.mockResolvedValue(new Uint8Array(3).buffer)
  await expect(readNativeOriginal(resource, new AbortController().signal)).rejects.toThrow('原件分段不完整')
})
it('cancels between chunks without requesting the next block', async () => {
  const controller = new AbortController()
  invoke.mockImplementation(async () => {
    controller.abort()
    return new Uint8Array(256 * 1024).buffer
  })
  await expect(readNativeOriginal(resource, controller.signal)).rejects.toThrow()
  expect(invoke).toHaveBeenCalledTimes(1)
})
it('uses oriented source bounds and gates unsupported precision and bands',()=>{
 expect(nativeEditingError(metadata)).toBeNull()
 expect(nativeEditingError({...metadata,bands:5})).toBeTruthy()
 expect(nativeEditingError({...metadata,width:20000})).toBeTruthy()
 expect(nativeEditingError({...metadata,sampleType:'u16'})).toBeTruthy()
})
it('sniffs supported container bytes rather than MIME',()=>{
 expect(imageMime(new Uint8Array([255,216,255,224]))).toBe('image/jpeg')
 expect(()=>imageMime(new TextEncoder().encode('fake png'))).toThrow()
})
