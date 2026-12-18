import type { ChatImageTask } from '../creation/chatImageParameters'
import { createGenerationCanvas } from '../creation/generationCanvas'
import type { ImageAttachment } from '../creation/ImageGeneration'
import { COMMAND_EVENT, matchesFileShortcut, isShortcutTextTarget } from '../commands/shortcuts'
import { FloatingSurface } from '../ui/FloatingSurface'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { dimensionError } from './documentGeometry'
import { decodeProject, encodeProject, encodeNativeRecoveryProject } from './projectFormat'
import type { ProjectMetadata } from './projectFormat'
import { clipboardImageAction } from '../canvas/canvasClipboard'
import { editorReducer,initialEditorState, withEditorPreferences, type EditorState } from '../state/editor'
import { saveProjectFile,saveProjectContainer,registerProjectInline,releaseProjectContainer,openDocumentToken,type OpenedProjectFile, type ProjectLocation } from './projectStorage'
import {decodeProjectContainer,prepareProjectContainer,type NativeContainer} from './projectContainer'
import {openProjectPreviews} from './projectRuntime'
import {projectCleanup} from './projectCleanup'
import {collectRasterReferences,imageResourceOwnership} from '../assets/imageAssetStore'
import { createDocumentSession, documentIsDirty, documentSignature, workspaceReducer, MAX_OPEN_DOCUMENTS, type DocumentWorkspace, type WorkspaceAction } from './documentWorkspace'
import { decodeWorkspace, encodeWorkspace, readBrowserWorkspace, writeBrowserWorkspace, clearBrowserWorkspace, pruneBrowserWorkspace } from './workspaceRecovery'
import { createRecoveryStore } from './recoveryStore'
import { listNativeRecovery, writeNativeRecovery, discardNativeRecovery } from './nativeRecovery'
import { savedContentIdentity } from './contentIdentity'
import { message } from '../ui/message'
import { RecoveryNotice } from './RecoveryNotice'
import {createResultDocument} from '../creation/resultDocument'
import type {AIResult} from '../state/editor'
import './documentTabs.css'

type NewDocumentSize = { width: number; height: number; background?: string; colorManagement?: import('../color/iccPipeline').ColorManagementSettings; pixelFormat?: EditorState['pixelFormat'] }

type WorkspaceContextValue = {
  workspace: DocumentWorkspace; dispatchWorkspace: Dispatch<WorkspaceAction>; busyIds: Set<string>
  newDocument: (size?: NewDocumentSize) => void
  openSerialized: (text: string, location?: ProjectLocation) => void
  openPickedProject: (file:OpenedProjectFile)=>Promise<void>
  saveDocument: (id: string, saveAs?: boolean) => Promise<boolean>
  requestClose: (id: string) => void
  openGenerationCanvas: (originId: string, attachment?: ImageAttachment, task?: ChatImageTask) => boolean
  openResultDocument: (result:AIResult)=>boolean
}
const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

export function DocumentWorkspaceProvider({ workspace, dispatch, children }: { workspace: DocumentWorkspace; dispatch: Dispatch<WorkspaceAction>; children: ReactNode }) {
  const latest = useRef(workspace); latest.current = workspace
  const saving = useRef(new Set<string>())
  const [busyIds, setBusyIds] = useState(new Set<string>())
  const [closeRequest, setCloseRequest] = useState<{ id: string; writeFinished?: boolean } | null>(null)
  const closeId = closeRequest?.id
  const cancelClose = () => setCloseRequest(null)
  const [windowCloseRequested, setWindowCloseRequested] = useState(false)
  const [windowClosing, setWindowClosing] = useState(false)
  const [recovery, setRecovery] = useState<DocumentWorkspace | null>(null)
  const [recoveryPending, setRecoveryPending] = useState(true)
  const resolvingRecovery = useRef(false)
  const writtenSignatures = useRef(new Map<string,string>())
  const nativeRecoveryIds = useRef(new Set<string>())
  const browserRecoveryIds = useRef(new Set<string>())
  const legacyRecoveryId = useRef<string | null>(null)
  const recoveryQueue = useRef(Promise.resolve())
  const persistenceVersion = useRef(0)
  const mounted = useRef(true)
  const resourceOwners=useRef(new Map<string,{ownerId:string;release:()=>Promise<void>}>())
  const openingSlots=useRef(new Set<AbortController>())
  const openingControllers=useRef(new Set<AbortController>())
  const trackedDocuments=useRef(new Set(workspace.documents.map(d=>d.id)))
  const queueProjectRelease=(id:string,resources?:{ownerId:string;release:()=>Promise<void>})=>projectCleanup.release(resources?.ownerId??`document:${id}`,{
    dispose:resources?.release??(async()=>{}),
    releaseRoots:async()=>{await imageResourceOwnership.replaceMany(['document','undo','redo'].map(kind=>({owner:{kind:kind as 'document'|'undo'|'redo',id},references:[]})));if(resources && /^(open|save):/.test(resources.ownerId))await releaseProjectContainer(resources.ownerId)}
  })
  const closing = workspace.documents.find(document => document.id === closeId)
  useEffect(() => {
    if (closeId && !closing) setCloseRequest(null)
  }, [closeId, closing])
  const notify = useCallback((text: string) => message.warning(text, { key: 'document-workspace' }), [])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; persistenceVersion.current++ } }, [])
  useEffect(()=>{
    const ids=new Set(workspace.documents.map(d=>d.id))
    for(const id of trackedDocuments.current)if(!ids.has(id)){
      const resources=resourceOwners.current.get(id);resourceOwners.current.delete(id)
      void queueProjectRelease(id,resources).catch(()=>notify('关闭后的项目资源释放待重试，原件与保护根已保留'))
    }
    trackedDocuments.current=ids
  },[workspace.documents,notify])
  useEffect(()=>()=>{
    for(const controller of openingControllers.current)controller.abort()
    for(const [id,resources] of resourceOwners.current)void queueProjectRelease(id,resources).catch(()=>{/* Module-owned queue retains failed cleanup across unmount. */})
    resourceOwners.current.clear()
  },[])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const native = await listNativeRecovery().catch(error => {
          console.warn('读取桌面恢复副本失败', error)
          return []
        })
        if (native.length) {
          const documents = native.map(entry => { const loaded=decodeProject(entry.project,true); const d=createDocumentSession(loaded.metadata.name,undefined,{...loaded}); d.id=entry.documentId; d.savedSignature=undefined; return d })
          if (!cancelled) {
            const ids = documents.map(document => document.id)
            nativeRecoveryIds.current = new Set(ids)
            // Older desktop versions may have left browser copies of these same documents.
            browserRecoveryIds.current = new Set(ids)
            setRecovery({ documents, activeId: documents[0].id })
          }
          return
        }
        const stored = await readBrowserWorkspace()
        if (stored) {
          if (!cancelled) {
            const recovered = decodeWorkspace(stored)
            browserRecoveryIds.current = new Set(recovered.documents.map(document => document.id))
            setRecovery(recovered)
          }
          return
        }
        const legacy = await createRecoveryStore().list('draivio-default-document')
        if (legacy.length && typeof legacy[0].payload === 'string') {
          const loaded = decodeProject(legacy[0].payload)
          const document = createDocumentSession(loaded.metadata.name, undefined, loaded)
          document.savedSignature = undefined
          if (!cancelled) {
            legacyRecoveryId.current = document.id
            setRecovery({ documents: [document], activeId: document.id })
          }
        } else if (!cancelled) setRecoveryPending(false)
      } catch (error) {
        if (cancelled) return
        console.warn('读取恢复副本失败', error)
        setRecoveryPending(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [])

  // Panning and zooming must not continually postpone a pending recovery write.
  const recoveryKey = JSON.stringify(workspace.documents.map(doc => [
    doc.id, documentSignature(doc), doc.savedSignature, doc.placeholderSignature,
  ]))
  useEffect(() => {
    if (recoveryPending) return
    const workspace = latest.current
    const version = ++persistenceVersion.current
    const documents = workspace.documents.filter(document => {
      const signature = documentSignature(document)
      return (document.savedSignature ?? document.blankSignature) !== signature && document.placeholderSignature !== signature
    })
    const recoverableIds = new Set(documents.map(document => document.id))
    const isCurrent = () => mounted.current && version === persistenceVersion.current
    const reportFailure = (error: unknown) => {
      if (!isCurrent()) return
      console.warn('恢复副本更新失败', error)
      const reason = typeof error === 'string' ? error : error instanceof Error ? error.message : ''
      notify(reason ? `恢复副本更新失败（${reason}）` : '恢复副本更新失败，请保存项目文件')
    }
    recoveryQueue.current = recoveryQueue.current.then(async () => {
      if (!isCurrent()) return
      const obsoleteIds = new Set([...browserRecoveryIds.current].filter(id => !recoverableIds.has(id)))
      if (!obsoleteIds.size) return
      await pruneBrowserWorkspace(obsoleteIds)
      for (const id of obsoleteIds) browserRecoveryIds.current.delete(id)
    }).catch(reportFailure)
    if (legacyRecoveryId.current && !recoverableIds.has(legacyRecoveryId.current)) {
      void createRecoveryStore().discard('draivio-default-document').then(() => { legacyRecoveryId.current = null }, reportFailure)
    }
    if (isTauri()) {
      // Cleanup follows any in-flight write, so closing a document cannot leave a stale manifest.
      recoveryQueue.current = recoveryQueue.current.then(async () => {
        if (!isCurrent()) return
        for (const id of nativeRecoveryIds.current) {
          if (recoverableIds.has(id)) continue
          await discardNativeRecovery(id)
          nativeRecoveryIds.current.delete(id)
          writtenSignatures.current.delete(id)
        }
      }).catch(reportFailure)
    }
    const timer = setTimeout(() => {
      if (!documents.length) return
      if (isTauri()) {
        recoveryQueue.current = recoveryQueue.current.then(async () => {
          for (const document of documents) {
            if (!isCurrent()) return
            const signature = documentSignature(document)
            if (writtenSignatures.current.get(document.id) === signature) continue
            const revision = savedContentIdentity(document.state)
            try {
              const project = await encodeNativeRecoveryProject(document.state, document.metadata)
              if (!isCurrent()) return
              await writeNativeRecovery({ documentId: document.id, revision, savedAt: Date.now(), project })
              nativeRecoveryIds.current.add(document.id)
              writtenSignatures.current.set(document.id, signature)
            } catch (error) { reportFailure(error) }
          }
        }).catch(reportFailure)
        return
      }
      const activeId = recoverableIds.has(workspace.activeId) ? workspace.activeId : documents[0].id
      recoveryQueue.current = recoveryQueue.current.then(async () => {
        if (!isCurrent()) return
        const text = await encodeWorkspace({ documents, activeId })
        if (!isCurrent()) return
        await writeBrowserWorkspace(text)
        browserRecoveryIds.current = recoverableIds
      }).catch(reportFailure)
    }, 900)
    return () => { clearTimeout(timer); persistenceVersion.current++ }
  }, [recoveryKey, notify, recoveryPending])

  const restoreRecovery = useCallback(async () => {
    if (!recovery || resolvingRecovery.current) return
    resolvingRecovery.current = true
    const adopted: string[] = []
    try {
      for (const document of recovery.documents) {
        const references = collectRasterReferences(document.state)
        if (!references.length) continue
        const release = await openProjectPreviews(document.state as never, document.id)
        await imageResourceOwnership.replace({ kind: 'document', id: document.id }, references)
        resourceOwners.current.set(document.id, { ownerId: `recovery:${document.id}`, release })
        adopted.push(document.id)
      }
      setRecoveryPending(false)
      dispatch({ type: 'recover', workspace: recovery })
      setRecovery(null)
    } catch (error) {
      await Promise.all(adopted.map(id => queueProjectRelease(id, resourceOwners.current.get(id)).catch(() => undefined)))
      notify(error instanceof Error ? error.message : '恢复原件预览失败；恢复副本已保留')
    } finally {
      resolvingRecovery.current = false
    }
  }, [dispatch, notify, recovery])

  const discardRecovery = useCallback(async () => {
    if (!recovery || resolvingRecovery.current) return
    resolvingRecovery.current = true
    try {
      await Promise.all([...nativeRecoveryIds.current].map(discardNativeRecovery))
      await clearBrowserWorkspace()
      await createRecoveryStore().discard('draivio-default-document')
      persistenceVersion.current++
      nativeRecoveryIds.current.clear()
      writtenSignatures.current.clear()
      browserRecoveryIds.current.clear()
      legacyRecoveryId.current = null
      setRecoveryPending(false)
      setRecovery(null)
    } catch (error) {
      notify(error instanceof Error ? error.message : typeof error === 'string' ? error : '部分恢复副本未能删除，请重试')
    } finally {
      resolvingRecovery.current = false
    }
  }, [notify, recovery])

  const newDocument = useCallback((size: NewDocumentSize = { width: 1024, height: 1024, background: 'transparent' }) => {
    if (latest.current.documents.length+openingSlots.current.size >= MAX_OPEN_DOCUMENTS) { notify(`最多同时打开 ${MAX_OPEN_DOCUMENTS} 个文档，请先关闭部分标签`); return }
    const error = dimensionError(size.width, size.height)
    if (error) { notify(error); return }
    const document = createDocumentSession(`未命名作品 ${latest.current.documents.length + 1}`, size)
    if (!latest.current.documents.length) document.state = withEditorPreferences(document.state)
    const background = size.background ?? 'transparent'
    document.state.documentBackground = background
    document.state.artboards = document.state.artboards.map(board => ({ ...board, background }))
    if (size.colorManagement) document.state.colorManagement = size.colorManagement
    if (size.pixelFormat) document.state.pixelFormat = size.pixelFormat
    document.blankSignature = documentSignature(document)
    latest.current=workspaceReducer(latest.current,{type:'open',document})
    dispatch({ type: 'open', document })
  }, [dispatch, notify])

  const openGenerationCanvas = useCallback((originId: string, attachment?: ImageAttachment, task?: ChatImageTask) => {
    const origin = latest.current.documents.find(document => document.id === originId)
    if (!origin || !origin.state.prompt.trim()) return false
    if (latest.current.documents.length + openingSlots.current.size >= MAX_OPEN_DOCUMENTS) {
      notify(`最多同时打开 ${MAX_OPEN_DOCUMENTS} 个文档，请先关闭部分标签`)
      return false
    }
    const { prompt, composerPlacement } = origin.state
    const composerSourceId = task?.sourceId ?? origin.state.composerSourceId
    const composerParameters = task?.parameters ?? origin.state.composerParameters
    const canvas = createGenerationCanvas(composerParameters.size, composerParameters.ratio, composerParameters.count, attachment)
    const document = createDocumentSession('AI 生图', canvas)
    document.generationCanvas = task ? { ...canvas, overrides: task.overrides } : canvas
    document.state = {
      ...document.state,
      prompt, composerSourceId, composerParameters: { ...composerParameters }, composerPlacement, composerMode: 'generate',
    }
    document.placeholderSignature = documentSignature(document)
    const open: WorkspaceAction = { type: 'open', document }
    latest.current = workspaceReducer(latest.current, open)
    dispatch(open)
    dispatch({ type: 'edit', id: originId, action: { type: 'clear-submitted-prompt', prompt } })
    return true
  }, [dispatch, notify])

  const openResultDocument=useCallback((result:AIResult)=>{
    if(latest.current.documents.length+openingSlots.current.size>=MAX_OPEN_DOCUMENTS){notify(`最多同时打开 ${MAX_OPEN_DOCUMENTS} 个文档，请先关闭部分标签`);return false}
    try{
      const document=createResultDocument(result)
      latest.current=workspaceReducer(latest.current,{type:'open',document})
      dispatch({type:'open',document});return true
    }catch(error){notify(error instanceof Error?error.message:'无法打开结果图片');return false}
  },[dispatch,notify])

  const openSerialized = useCallback((text: string, location?: ProjectLocation) => {
    if (latest.current.documents.length+openingSlots.current.size >= MAX_OPEN_DOCUMENTS) { notify(`最多同时打开 ${MAX_OPEN_DOCUMENTS} 个文档，请先关闭部分标签`); return }
    try {
      const loaded = decodeProject(text)
      const error = dimensionError(loaded.document.documentWidth, loaded.document.documentHeight)
      if (error) throw new Error(error)
      // A file may carry the same project ID as another copy: the session ID remains unique.
      const document=createDocumentSession(loaded.metadata.name, undefined, { ...loaded, location });latest.current=workspaceReducer(latest.current,{type:'open',document});dispatch({type:'open',document})
    } catch (error) { notify(error instanceof Error ? error.message : '项目无法打开，当前作品已保留') }
  }, [dispatch, notify])

  const openContainer=useCallback(async(container:NativeContainer,location:ProjectLocation)=>{
    let release:(()=>Promise<void>)|undefined,adopted=false,documentOwner:string|undefined
    const controller=new AbortController();openingControllers.current.add(controller)
    try{
      if(latest.current.documents.length+openingSlots.current.size>=MAX_OPEN_DOCUMENTS)throw new Error(`最多同时打开 ${MAX_OPEN_DOCUMENTS} 个文档，请先关闭部分标签`)
      openingSlots.current.add(controller)
      if(container.workingDiffs?.length)throw new Error('此项目含尚未支持的原生编辑差分；原始项目与全部资源已保留，当前版本无法安全预览，请等待差分编解码支持')
      const loaded=decodeProjectContainer(container)
      const document=createDocumentSession(loaded.metadata.name,undefined,{...loaded,location:{...location,schemaVersion:4}})
      document.state.rasterPreviewOnly=collectRasterReferences(loaded.document).length>0
      release=await openProjectPreviews(loaded.document,document.id,controller.signal,handle=>{release=handle})
      if(!mounted.current||controller.signal.aborted)throw new Error('项目打开已取消')
      if(latest.current.documents.length>=MAX_OPEN_DOCUMENTS)throw new Error('打开的文档数量已达到上限')
      // Install the document owner before dropping any temporary open owner.
      // The open owner also retains compatibility source blobs until close.
      documentOwner=document.id
      await imageResourceOwnership.replace({kind:'document',id:document.id},collectRasterReferences(loaded.document))
      if(!mounted.current||controller.signal.aborted)throw new Error('项目打开已取消')
      if(latest.current.documents.length>=MAX_OPEN_DOCUMENTS)throw new Error('打开的文档数量已达到上限')
      openingSlots.current.delete(controller)
      latest.current=workspaceReducer(latest.current,{type:'open',document})
      resourceOwners.current.set(document.id,{ownerId:container.ownerId,release})
      dispatch({type:'open',document});adopted=true
    }catch(error){notify(error instanceof Error?error.message:'项目无法打开，当前作品已保留')}
    finally{openingControllers.current.delete(controller);openingSlots.current.delete(controller);if(!adopted){await queueProjectRelease(documentOwner??`aborted:${container.ownerId}`,{ownerId:container.ownerId,release:release??(async()=>{})}).catch(()=>notify('项目资源释放待重试；原件与保护根已保留'))}}
  },[dispatch,notify])
  const openPickedProject = useCallback(async (file: OpenedProjectFile) => {
    if (file.picture) {
      const action = await clipboardImageAction(file.picture, initialEditorState, new AbortController().signal)
      if (action.type!=='import-image' || !action.width || !action.height) throw new Error('图片尺寸无效')
      if (latest.current.documents.length + openingSlots.current.size >= MAX_OPEN_DOCUMENTS) throw new Error('已达到文档数量上限')
      const document=createDocumentSession(file.picture.name,{width:action.width,height:action.height})
      const state=editorReducer({...document.state,layers:[],documentBackground:'transparent'}, {...action,name:file.picture.name,rasterBounds:undefined})
      document.state={...state,undoStack:[],redoStack:[],notice:null}
      latest.current=workspaceReducer(latest.current,{type:'open',document})
      dispatch({type:'open',document})
      return
    }
    if (file.psd) {
      if (latest.current.documents.length + openingSlots.current.size >= MAX_OPEN_DOCUMENTS) {
        notify(`最多同时打开 ${MAX_OPEN_DOCUMENTS} 个文档，请先关闭部分标签`)
        return
      }
      const slot = new AbortController()
      openingSlots.current.add(slot)
      try {
        const { readLayeredPsd } = await import('./psdLayers')
        const document = await readLayeredPsd(file.psd, file.location.name)
        if (!mounted.current) return
        const action: WorkspaceAction = { type: 'open', document }
        latest.current = workspaceReducer(latest.current, action)
        dispatch(action)
      } catch (error) {
        notify(error instanceof Error ? error.message : 'PSD 无法打开，当前作品已保留')
      } finally {
        openingSlots.current.delete(slot)
      }
      return
    }
    await projectCleanup.retry().catch(() => notify('先前项目资源释放仍待重试；原件已保留'))
    if (file.container) await openContainer(file.container, file.location)
    else if (typeof file.text === 'string') openSerialized(file.text, file.location)
    else notify('项目文件缺少清单')
  }, [dispatch, openContainer, openSerialized, notify])
  useEffect(()=>{
    if(!isTauri())return
    const unlisten=getCurrentWindow().listen<[[string,string][],number,number]>('project-file-drop',event=>{
      const [tokens,x,y]=event.payload
      const place=document.elementFromPoint(x/window.devicePixelRatio,y/window.devicePixelRatio)?.closest('.canvas-area')
      const id=latest.current.activeId
      void (async()=>{
        for(const [token,name] of tokens) {
          try {
            const file=await openDocumentToken(token,name)
            const target=latest.current.documents.find(d=>d.id===id)
            if(place && file.picture) {
              if (!target) throw new Error('放置图片的文档已关闭')
              const action=await clipboardImageAction(file.picture,target.state,new AbortController().signal)
              if (!latest.current.documents.some(d=>d.id===id)) throw new Error('放置图片的文档已关闭')
              if(action.type==='import-image') dispatch({type:'edit',id,action:{...action,name,clearSelection:false}})
            } else await openPickedProject(file)
          } catch(error) { notify(error instanceof Error?error.message:'文件拖放打开失败') }
        }
      })()
    })
    return()=>{void unlisten.then(fn=>fn())}
  },[openPickedProject,notify])

  const saveDocument = useCallback(async (id: string, saveAs = false) => {
    const document = latest.current.documents.find(item => item.id === id)
    if (!document || saving.current.has(id)) return false
    saving.current.add(id); setBusyIds(new Set(saving.current))
    try {
      const signature = documentSignature(document)
      const useContainer=document.location?.schemaVersion===4||collectRasterReferences(document.state).length>0||(isTauri()&&saveAs)
      let location:ProjectLocation|null
      if(useContainer){
        if(!isTauri())throw new Error('此浏览器不支持受预算的 v4 二进制项目保存，请使用桌面版')
        const ownerId=`save:${crypto.randomUUID()}`
        try{const request=await prepareProjectContainer(document.state,document.metadata,{ownerId,registerInline:registerProjectInline});location=await saveProjectContainer(request,document.metadata.name,saveAs?undefined:document.location)}
        finally{await releaseProjectContainer(ownerId).catch(()=>notify('项目临时资源释放失败，原件已保留'))}
      }else{
        const text=await encodeProject(document.state,document.metadata)
        location=await saveProjectFile(text,document.metadata.name,saveAs?undefined:document.location)
      }
      if (!location || !mounted.current) return false
      const current = latest.current.documents.find(item => item.id === id)
      if (!current) return false
      dispatch({ type: 'saved', id, signature, location })
      if (documentSignature(current) !== signature) {
        notify(`「${current.metadata.name}」保存期间有新修改，请再次保存。`)
        return false
      }
      return true
    } catch (error) { notify(error instanceof Error ? error.message : '保存失败，原文件已保留'); return false }
    finally { saving.current.delete(id); if (mounted.current) setBusyIds(new Set(saving.current)) }
  }, [dispatch, notify])

  const requestClose = useCallback((id: string) => {
    const document = latest.current.documents.find(item => item.id === id)
    if (!document) return
    if (documentIsDirty(document) || document.state.isGenerating || saving.current.has(id)) setCloseRequest({ id })
    else dispatch({ type: 'close', id, onlyIfSaved: true })
  }, [dispatch])

  useEffect(() => {
    const dirty = () => latest.current.documents.some(documentIsDirty) || latest.current.documents.some(document => document.state.isGenerating) || saving.current.size > 0
    if (isTauri()) {
      const unlisten = getCurrentWindow().onCloseRequested(event => {
        if (!dirty()) return
        event.preventDefault()
        setWindowCloseRequested(true)
      })
      return () => { void unlisten.then(fn => fn()) }
    }
    const unload = (event: BeforeUnloadEvent) => { if (dirty()) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', unload)
    return () => { window.removeEventListener('beforeunload', unload) }
  }, [])

  const saveAndClose = async () => {
    if (!closeRequest) return
    const saved = await saveDocument(closeRequest.id)
    // Cancellation (even when the same tab was prompted again) invalidates this close.
    if (saved) setCloseRequest(current => current === closeRequest ? { ...current, writeFinished: true } : current)
  }
  useEffect(() => {
    if (!closeRequest?.writeFinished || !closing) return
    setCloseRequest({ id: closing.id })
    if (documentIsDirty(closing) || closing.state.isGenerating) {
      notify('保存期间文档有变化，已保留文档，请再次保存。')
      return
    }
    dispatch({ type: 'close', id: closing.id, onlyIfSaved: true })
  }, [closeRequest, closing, dispatch, notify])

  const cancelWindowClose = () => {
    if (!windowClosing) setWindowCloseRequested(false)
  }
  const confirmWindowClose = async () => {
    setWindowClosing(true)
    try {
      await getCurrentWindow().destroy()
    } catch {
      setWindowClosing(false)
      notify('关闭窗口失败，请重试')
    }
  }

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || (!(event.metaKey || event.ctrlKey) && (isShortcutTextTarget(event.target) || isShortcutTextTarget(document.activeElement))) || closeId) return
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      if (matchesFileShortcut(event, 'new')) { event.preventDefault(); newDocument() }
      if (matchesFileShortcut(event, 'close')) { event.preventDefault(); requestClose(latest.current.activeId) }
      if (event.ctrlKey && event.key === 'Tab' && latest.current.documents.length > 0) {
        event.preventDefault()
        const current = latest.current, index = current.documents.findIndex(document => document.id === current.activeId)
        dispatch({ type: 'activate', id: current.documents[(index + (event.shiftKey ? -1 : 1) + current.documents.length) % current.documents.length].id })
        requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.document-tabs [aria-selected="true"]')?.focus({ preventScroll: true }))
      }
    }
    const command = (event: Event) => { if (closeId) return; const id = (event as CustomEvent<string>).detail; if (id === 'new') newDocument(); if (id === 'close') requestClose(latest.current.activeId) }
    window.addEventListener(COMMAND_EVENT, command)
    window.addEventListener('keydown', keyboard)
    return () => { window.removeEventListener('keydown', keyboard); window.removeEventListener(COMMAND_EVENT, command) }
  }, [dispatch, newDocument, requestClose, closeId])

  return <WorkspaceContext.Provider value={{ workspace, dispatchWorkspace: dispatch, busyIds, newDocument, openSerialized, openPickedProject, saveDocument, requestClose, openResultDocument, openGenerationCanvas }}>
    {children}
    {windowCloseRequested ? createPortal(
      <div className="document-close-backdrop window-close-backdrop">
        <FloatingSurface title="关闭窗口" closeLabel="取消关闭窗口" onClose={cancelWindowClose} className="document-close-dialog" role="dialog" aria-modal="true" aria-label="关闭窗口" onKeyDown={event => {
          event.stopPropagation()
          if (event.key !== 'Tab') return
          const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
          event.preventDefault()
          buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus()
        }}>
          <p>有作品尚未保存或仍在处理中。确定放弃并关闭所有文档？</p>
          <footer>
            <button type="button" autoFocus disabled={windowClosing} onClick={cancelWindowClose}>取消</button>
            <button type="button" className="primary" disabled={windowClosing} onClick={() => void confirmWindowClose()}>放弃并关闭</button>
          </footer>
        </FloatingSurface>
      </div>,
      document.body,
    ) : null}
    {recovery ? <RecoveryNotice documents={recovery.documents.map(document => ({ id: document.id, name: document.metadata.name, width: document.state.documentWidth, height: document.state.documentHeight }))} onRestore={() => { void restoreRecovery() }} onDiscard={() => { void discardRecovery() }} /> : null}
    {closing ? createPortal(<div className="document-close-backdrop"><FloatingSurface title="关闭文档" closeLabel="取消关闭文档" onClose={cancelClose} className="document-close-dialog" role="dialog" aria-modal="true" aria-label="关闭文档" onKeyDown={event => {
      event.stopPropagation()
      if (event.key === 'Escape') { event.preventDefault(); cancelClose() }
      if (event.key === 'Tab') {
        const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
        event.preventDefault()
        buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus()
      }
    }}><h2>关闭「{closing.metadata.name}」？</h2><p>{closing.state.isGenerating ? '此文档仍在生成中。关闭将停止排队，已提交请求可能仍计费，后续结果不会写入其他文档。' : '保存修改后再关闭，或放弃本次修改。'}</p><footer><button autoFocus onClick={cancelClose}>取消</button><button disabled={busyIds.has(closing.id)} onClick={() => { dispatch({ type: 'close', id: closing.id }); cancelClose() }}>不保存</button><button className="primary" disabled={busyIds.has(closing.id) || closing.state.isGenerating} onClick={saveAndClose}>保存并关闭</button></footer></FloatingSurface></div>, document.body) : null}
  </WorkspaceContext.Provider>
}

export function useDocumentWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('Document workspace requires EditorProvider')
  return value
}
