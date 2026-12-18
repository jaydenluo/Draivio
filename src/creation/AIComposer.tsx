import { SelectField } from '../ui/SelectField'
import { GuideIcon } from '../ui/GuideIcon'
import { useDocumentWorkspace } from '../document/DocumentWorkspaceProvider'
import { parseRemotePlan, requestRemotePlan } from '../ai/planning/remotePlanner'
import { EDIT_SELECTION_EVENT } from './composerEvents'
import { useAssistantModel } from './useAssistantModel'
import { message } from '../ui/message'
import { planConversation,recordConversationRun,undoConversationRun, type ConversationRun } from '../ai/conversation/session'
import { understandIntent } from '../ai/planning/semanticIntent'
import { prepareChatImageTask } from './chatImageParameters'
import { editTargetIds } from './imageEditTarget'
import { type PlannerPlan } from '../ai/planning/planner'
import { PlanExecutor } from '../ai/execution/executor'
import { createEditPreview, validatePreviewStep, type EditPreviewCandidate } from '../ai/execution/preview'
import { createRunState, type RunState } from '../ai/execution/runState'
import { EditPreview } from '../ai/ui/EditPreview'
import { EditRunSummary } from '../ai/ui/EditRunSummary'
import { useImageGeneration, type SmartRecord } from './ImageGeneration'
import { getRuntimeConnections } from './modelSources'
import { resolveGenerationOptions } from './generationOptions'
import { ComposerPopover } from './ComposerPopover'
import { generationCounts } from './composerPreferences'
import { OutputFormatPicker } from './OutputFormatPicker'
import { outputFormatLabel } from './outputFormats'
import { MODEL_PICKER_HEIGHT, ModelSourcePicker } from './ModelSourcePicker'
import { DialogTitlebar } from '../ui/DialogTitlebar'
import { composerResizeEdges, useComposerDrag } from './useComposerDrag'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ModelGuide } from './ModelGuide'
import { useEditor, type ComposerParameter, type EditorState } from '../state/editor'
import { getModelsForSource, getSourceById, resolveSourceImageModel, useServiceSources } from './modelSources'
import { discoverEditorOperations, getEditorOperation } from '../ai/tools/editorOperations'
import { effectiveLayerState } from '../state/layerHierarchy'
import { aiManualToolCoverage } from '../ai/tools/toolCoverage'
import { inferAIIntent } from '../ai/planning/intentRouter'
import { clipboardImage } from './composerImage'
import { useComposerDraft } from './ComposerDraft'
import './composerScope.css'
import { ComposerHistory } from './ComposerHistory'
import { ImageEditTargetControl } from './ImageEditTargetControl'

type PopoverParameter = Exclude<ComposerParameter, 'ratio'> | 'assistant'
const PROMPT_MIN_HEIGHT = 38
const parameterOptions: Record<Exclude<PopoverParameter, 'size' | 'assistant'>, string[]> = {
  model: ['Image Pro', 'Image Fast', 'Image Detail'],
  count: generationCounts,
  strength: ['强度 48%', '强度 72%', '强度 24%'],
}

function planningBaseMatches(base:EditorState|undefined,current:EditorState){
  // Draft text and chat placement can change without invalidating document edits.
  return !!base && Object.keys(base).length === Object.keys(current).length &&
    (Object.keys(base) as (keyof EditorState)[]).every(key => {
      if (base[key] === current[key]) return true
      if (key === 'artboards') return JSON.stringify(base.artboards) === JSON.stringify(current.artboards)
      return key === 'composerMinimized' || key === 'composerPlacement' || key === 'prompt' ||
        key === 'undoStack' || key === 'redoStack'
    })
}

function ChatIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 5.5h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7l-4.5 3v-3H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z"/><path d="M8 10h8M8 13h5"/></svg>
}

export function AIComposer({ generateOnCanvas = false }: { generateOnCanvas?: boolean } = {}) {
  const { openGenerationCanvas } = useDocumentWorkspace()
  const { state, dispatch, documentId } = useEditor()
  const composerDrag = useComposerDrag(state.composerPlacement === 'floating', !state.composerMinimized)
  const promptTransaction = { onEditStart: () => undefined, onEditEnd: () => undefined, onEditCancel: () => undefined }
  useServiceSources()
  const { start, cancel: cancelGeneration, saveSmartRecord, closeSmartRecord, removeSmartRecord } = useImageGeneration()
  const selectedModel = resolveSourceImageModel(state.composerSourceId, state.composerParameters.model)
  const connection = getRuntimeConnections().find(item => item.id === state.composerSourceId)
  const sizeByService = connection && !resolveGenerationOptions(connection, selectedModel?.code ?? state.composerParameters.model).sendSize
  const source = getSourceById(state.composerSourceId)
  const [openParameter, setOpenParameter] = useState<PopoverParameter | null>(null)
  const [parameterAnchor, setParameterAnchor] = useState<HTMLElement | null>(null)
  const closeParameter = useCallback(() => setOpenParameter(null), [])
  const [guideOpen, setGuideOpen] = useState(false)
  const closeGuide = useCallback(() => setGuideOpen(false), [])
  const referenceInput = useRef<HTMLInputElement>(null)
  const promptInput = useRef<HTMLTextAreaElement>(null)
  const resizePrompt = useCallback((element?: HTMLTextAreaElement) => {
    const input = element ?? promptInput.current
    if (!input) return
    if (state.composerMinimized) {
      input.style.height = `${PROMPT_MIN_HEIGHT}px`
      input.style.overflowY = 'hidden'
      return
    }
    input.style.height = 'auto'
    const style = getComputedStyle(input)
    const limit = Number.parseInt(style.getPropertyValue('--composer-prompt-limit'), 10) || 220
    const borderHeight = (Number.parseFloat(style.borderTopWidth) || 0) + (Number.parseFloat(style.borderBottomWidth) || 0)
    const contentHeight = input.scrollHeight + borderHeight
    input.style.height = `${Math.min(Math.max(contentHeight, PROMPT_MIN_HEIGHT), limit)}px`
    input.style.overflowY = contentHeight > limit ? 'auto' : 'hidden'
  }, [state.composerMinimized])
  useLayoutEffect(() => { resizePrompt() }, [resizePrompt, state.prompt])
  const composerRef = composerDrag.ref
  useLayoutEffect(() => {
    const composer = composerRef.current
    if (!composer) return
    let width = composer.clientWidth
    const resize = () => {
      if (width !== composer.clientWidth) {
        width = composer.clientWidth
        if (parameterAnchor && !parameterAnchor.getClientRects().length) closeParameter()
      }
      resizePrompt()
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (width !== composer.clientWidth) resize()
    })
    observer?.observe(composer)
    window.addEventListener('resize', resize)
    return () => { observer?.disconnect(); window.removeEventListener('resize', resize) }
  }, [composerRef, parameterAnchor, closeParameter, resizePrompt])
  const { reference, imageError, readingImage, editTarget, setEditTarget, addImage, removeImage } = useComposerDraft()
  const intentContext = {
    selectionVisible: state.selectionVisible,
    selectedLayerId: state.selectedLayerId,
    selectedLayerIds: state.selectedLayerIds,
    layers: state.layers,
    hasImageTarget: state.selectionVisible || Boolean(reference) || editTarget !== 'auto',
    preferredImageTarget: editTarget,
  }
  const intent = inferAIIntent(state.prompt, intentContext)
  const generationRequested = intent.kind === 'generate' && intent.confidence !== 'low'
  const imageEditRequested = intent.kind === 'image-edit' && intent.confidence !== 'low'
  const showEditTarget = !generationRequested && (imageEditRequested || Boolean(reference) || editTarget !== 'auto')
  const [smartPrompt,setSmartPrompt] = useState<SmartRecord|null>(null)
  const smartPromptRef = useRef(smartPrompt); smartPromptRef.current=smartPrompt
  const [planning,setPlanning] = useState(false)
  const assistantModel = useAssistantModel()
  const assistant = assistantModel.selected
  const chooseAssistant = (sourceId: string, model: string) => {
    try { assistantModel.choose({ sourceId, model }); closeParameter() }
    catch (error) { message.error(error instanceof Error ? error.message : '推理模型保存失败') }
  }
  const [plan, setPlan] = useState<PlannerPlan | null>(null)
  const [candidate, setCandidate] = useState<{preview:EditPreviewCandidate; run:RunState} | null>(null)
  const [run, setRun] = useState<RunState | null>(null)
  useEffect(()=>{
    if(!smartPrompt)return
    const status = planning?'正在规划':candidate?'待采用':plan?'待确认':run?.status==='running'?'执行中':run?.status==='committed'?'已完成':run?.status==='failed'?'执行失败':run?.status==='blocked'?'已阻塞':run?.status==='cancelled'?'已取消':smartPrompt.status
    const summary = plan
      ? [plan.explanation, ...plan.clarifications, ...plan.warnings].filter(Boolean).join('\n')
      : run && Object.keys(run.steps).length ? `已处理 ${Object.keys(run.steps).length} 个步骤` : smartPrompt.summary
    saveSmartRecord({...smartPrompt,status,error:run?.error,summary})
  },[smartPrompt,planning,plan,run,candidate,saveSmartRecord])
  const plannedBase = useRef<{ state: typeof state; documentId: string } | null>(null)
  const active = useRef<AbortController | null>(null)
  const latest = useRef({ state, documentId })
  latest.current = { state, documentId }
  const abandon = useCallback(() => {
    if(smartPromptRef.current)closeSmartRecord(smartPromptRef.current.id)
    active.current?.abort()
    active.current = null
    setPlanning(false)
    setPlan(null)
    setCandidate(null)
    setRun(null)
    setSmartPrompt(null)
  }, [closeSmartRecord])
  useEffect(() => { abandon(); return () => { active.current?.abort() } }, [documentId, abandon])
  useEffect(() => { abandon() }, [assistant?.sourceId, assistant?.model, abandon])
  useEffect(() => { abandon(); setOpenParameter(null) }, [state.composerMode, abandon])
  useEffect(() => {
    if (!state.composerMinimized) return
    setOpenParameter(null)
  }, [state.composerMinimized])
  const execute = async () => {
    if (readingImage || active.current || planning || state.isGenerating || run?.status === 'running') return
    if (!state.prompt.trim() && editTarget !== 'selection') return
    abandon()
    // The explicit selection-removal control can be used without a message.
    if (!state.prompt.trim()) {
      start('edit', reference ?? undefined, 'selection', { count: 1 })
      return
    }

    const base = state, id = documentId
    const prompt = base.prompt
    const consumePrompt = () => dispatch({type:'clear-submitted-prompt',prompt})
    const submitted: SmartRecord = {id:crypto.randomUUID(),documentId:id,prompt,createdAt:new Date().toISOString(),attachment:reference??undefined,status:'正在检查'}
    setSmartPrompt(submitted)
    saveSmartRecord(submitted)
    const block = (error: string) => {
      consumePrompt()
      setRun({...createRunState(submitted.id, []),status:'blocked',error})
    }
    const provider = assistant && getRuntimeConnections().find(connection => connection.id === assistant.sourceId)
    if (!provider || !assistant) {
      block('请先配置可用的推理模型，再发送消息。')
      return
    }
    const plannerModel = assistant.model
    plannedBase.current = { state:base, documentId:id }

    const controller = new AbortController()
    active.current = controller
    setPlanning(true)
    const assertCurrent = () => {
      if (latest.current.documentId !== id || !planningBaseMatches(base, latest.current.state)) throw new Error('文档已更改，请重新进行模型规划')
      const current = getRuntimeConnections().find(connection => connection.id === provider.id)
      if (!current || !current.enabled || current.baseUrl !== provider.baseUrl || current.apiKey !== provider.apiKey ||
          current.protocol !== provider.protocol || !current.models.includes(plannerModel)) throw new Error('模型配置已更改，请重新规划')
    }
    const isCurrent = () => active.current === controller && !controller.signal.aborted
    try {
      const capabilities = discoverEditorOperations(base)
      const textObjects = base.canvasTexts.filter(text => base.layers.some(layer => layer.id === text.layerId) &&
        !effectiveLayerState(base.layers,text.layerId).locked).map(({id,layerId})=>({id,layerId}))
      const semantic = await understandIntent(provider, plannerModel, prompt, intentContext, !!reference, controller.signal, base.composerParameters,
        {capabilities,textObjects,width:base.documentWidth,height:base.documentHeight})
      if (!isCurrent()) return
      assertCurrent()
      if (semantic.kind === 'clarify' || semantic.kind === 'mixed') {
        block(semantic.question)
        return
      }
      if (semantic.kind === 'reply') {
        consumePrompt()
        setSmartPrompt({...submitted,status:'已回复',summary:semantic.summary})
        return
      }
      if (semantic.kind === 'undo') {
        consumePrompt()
        undoLastRun()
        return
      }
      if (semantic.kind === 'image-edit') {
        const target = editTarget === 'auto' ? semantic.target : editTarget
        if (target === 'object' && semantic.target === 'object' && editTarget === 'auto') {
          const selectedIds = editTargetIds(base)
          if (semantic.targetIds.length !== selectedIds.length || semantic.targetIds.some(id => !selectedIds.includes(id))) {
            block('请先选中要修改的对象，再发送这条指令。')
            return
          }
        }
        start('edit', reference ?? undefined, target, { ...semantic.imageParameters, count: 1 })
        setSmartPrompt(null)
        removeSmartRecord(submitted.id)
        return
      }
      if (semantic.kind === 'generate') {
        if (generateOnCanvas) {
          const task = prepareChatImageTask(base, 'generate', 'auto', semantic.imageParameters ?? {}, !!reference)
          if (!openGenerationCanvas(id, reference ?? undefined, task)) {
            block('无法打开生图画布，请关闭部分文档后重试')
            return
          }
        } else start('generate', reference ?? undefined, 'auto', semantic.imageParameters)
        setSmartPrompt(null)
        removeSmartRecord(submitted.id)
        return
      }

      const scopeIds = semantic.target === 'object' ? semantic.targetIds : base.layers.map(layer => layer.id)
      if (semantic.plan !== undefined) {
        const result = parseRemotePlan(JSON.stringify(semantic.plan), base, scopeIds, capabilities)
        consumePrompt()
        if (result.steps.length && !result.clarifications.length && !result.warnings.length &&
            result.steps.every(step => getEditorOperation(step.tool)?.confirmation === 'automatic')) {
          setPlanning(false)
          await applyPlan(result, base, id, scopeIds, controller, submitted.id, prompt)
        } else {
          setPlan(result)
        }
        return
      }
      const localPlan = planConversation(base, id, prompt, scopeIds)
      consumePrompt()
      const needsModelPlan = localPlan.warnings.length > 0 &&
        localPlan.warnings.every(warning => warning.startsWith('暂不支持“'))
      if (localPlan.warnings.some(warning => warning.includes('已拒绝')) ||
          (!needsModelPlan && !reference && scopeIds.includes(base.selectedLayerId) &&
            (localPlan.steps.length || localPlan.clarifications.length || localPlan.warnings.length))) {
        setPlan(localPlan)
        return
      }
      const result = await requestRemotePlan(provider, plannerModel, base, id, prompt, scopeIds, {signal:controller.signal,reference:reference??undefined})
      if (!isCurrent()) return
      assertCurrent()
      setPlan(result)
    } catch (error) {
      if (isCurrent()) {
        consumePrompt()
        setRun({...createRunState(submitted.id,[]),status:'failed',error:error instanceof Error ? error.message : '模型分析失败'})
      }
    } finally {
      if (active.current === controller) {
        active.current = null
        setPlanning(false)
      }
    }
  }
  const confirmPlan = async () => {
    if (!plan || active.current || !plan.steps.length || plan.clarifications.length || plan.warnings.length) return
    if (!planningBaseMatches(plannedBase.current?.state,state) || plannedBase.current?.documentId !== documentId) { setPlan(null); setRun({ ...createRunState('stale-plan', []), status: 'blocked', error: '文档已更改，请重新预览计划' }); return }
    const controller = new AbortController()
    active.current = controller
    const scopeIds = [...new Set(plan.steps.flatMap(step => [...(typeof step.args.layerId === 'string' ? [step.args.layerId] : []), ...(Array.isArray(step.args.layerIds) ? step.args.layerIds as string[] : [])]))]
    await applyPlan(plan,state,documentId,scopeIds,controller,smartPrompt?.id)
  }
  const applyPlan = async (plan: PlannerPlan, base: EditorState, id: string, scopeIds: string[],
    controller: AbortController, runId?: string, submittedPrompt?: string) => {
    let draft = structuredClone(base)
    const effects: ConversationRun['results'] = []
    setPlan(null)
    const executor = new PlanExecutor(async step => {
      if (controller.signal.aborted) throw new Error('已取消')
      const before = draft
      const operation = validatePreviewStep(draft, step, scopeIds, base)
      draft = operation.prepare
        ? await operation.prepare(draft, step.args, controller.signal)
        : operation.apply(draft, step.args)
      const previousLayerIds = new Set(before.layers.map(layer=>layer.id))
      const effect = {
        tool: step.tool,
        targetIds: [...new Set([
          ...(typeof step.args.layerId === 'string' ? [step.args.layerId] : []),
          ...(Array.isArray(step.args.layerIds) ? step.args.layerIds as string[] : []),
          ...draft.layers.filter(layer=>!previousLayerIds.has(layer.id)).map(layer=>layer.id),
        ])],
        changed: draft.layers !== before.layers || draft.canvasTexts !== before.canvasTexts || draft.canvasShapes !== before.canvasShapes,
      }
      effects.push(effect)
      return effect
    })
    // The planner validates each step against the draft left by the preceding step.
    const orderedSteps = plan.steps.map((step,index) => index === 0 ? step : {
      ...step, dependsOn: [...new Set([...step.dependsOn, plan.steps[index-1].id])],
    })
    const result = await executor.run(orderedSteps, { runId, authorized: true, signal: controller.signal, onState: next => { if (active.current === controller && next.status !== 'committed') setRun(next) } })
    if (active.current !== controller || controller.signal.aborted) return
    active.current = null
    if (result.state.status !== 'committed') {
      const error = Object.values(result.state.steps).find(step => step.status === 'failed')?.error
      if (error) setRun({...result.state,error})
      return
    }
    if (latest.current.documentId !== id || !planningBaseMatches(base,latest.current.state)) {
      setRun({ ...result.state, status: 'blocked', error: '文档已更改，请重新执行' })
      return
    }
    try {
      const recorded = recordConversationRun(base, draft, id, result.state.runId, plan.steps, effects)
      if (plan.steps.some(step => getEditorOperation(step.tool)?.confirmation === 'preview')) {
        setCandidate({preview:createEditPreview(base,id,plan.steps,scopeIds,recorded),run:result.state})
        setRun(null)
        return
      }
      const currentPrompt = latest.current.state.prompt
      dispatch({ type: 'apply-edit-plan', document: {...recorded,prompt:currentPrompt === submittedPrompt ? '' : currentPrompt} })
      setRun(result.state)
      promptInput.current?.focus()
    } catch (error) {
      setRun({ ...result.state, status: 'blocked', error: error instanceof Error ? error.message : '无法记录操作' })
    }
  }
  const candidateIsStale = !!candidate && (candidate.preview.documentId !== documentId ||
    !planningBaseMatches(candidate.preview.revision,state))
  const adoptCandidate = () => {
    if (!candidate || candidateIsStale) return
    dispatch({type:'apply-edit-plan',document:{...candidate.preview.document,prompt:state.prompt}})
    setRun(candidate.run)
    setCandidate(null)
  }
  const cancelRun = () => {
    active.current?.abort()
    active.current = null
    setRun(current => ({ ...(current ?? createRunState('cancelled', [])), status: 'cancelled' }))
  }
  const undoLastRun = () => {
    try {
      const result = undoConversationRun(latest.current.state, latest.current.documentId)
      dispatch({ type: 'apply-conversation-undo', document: result.state })
      setPlan(null)
      setRun({ ...createRunState('conversation-undo', []), status: 'committed', error: result.warnings.length ? result.warnings.join('；') : undefined })
      promptInput.current?.focus()
    } catch (error) { setRun({ ...createRunState('conversation-undo', []), status: 'blocked', error: error instanceof Error ? error.message : '无法撤销 AI 操作' }) }
  }
  const handlePromptKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      promptTransaction.onEditCancel()
      event.currentTarget.blur()
      return
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      execute()
    }
  }
  useEffect(() => {
    const editSelection = () => {
      abandon()
      setOpenParameter(null)
      setEditTarget('selection')
      dispatch({type:'set-composer-minimized',minimized:false})
      requestAnimationFrame(() => promptInput.current?.focus())
    }
    window.addEventListener(EDIT_SELECTION_EVENT,editSelection)
    return () => window.removeEventListener(EDIT_SELECTION_EVENT,editSelection)
  }, [abandon,dispatch,setEditTarget])
  const toggleComposer = (minimized: boolean) => {
    dispatch({ type: 'set-composer-minimized', minimized })
    window.dispatchEvent(new Event('draivio:composer-resized'))
  }
  const minimize = () => {
    if (active.current) abandon()
    setOpenParameter(null)
    toggleComposer(true)
  }
  const chooseParameter = (parameter: ComposerParameter, value: string) => {
    dispatch({ type: 'set-composer-parameter', parameter, value })
    setOpenParameter(null)
  }
  const addReferenceFile = async (file?: File) => {
    if (!file) return
    abandon()
    await addImage(file)
  }
  const addReference = (event: React.ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ''; addReferenceFile(file) }
  const handlePromptPaste = (event: React.ClipboardEvent<HTMLElement>) => {
    const file = clipboardImage(event.clipboardData)
    if (!file) return
    event.preventDefault()
    event.stopPropagation()
    void addReferenceFile(file)
  }
  const activeParameterName = openParameter && openParameter !== 'assistant' ? state.composerParameters[openParameter] : ''
  const parameterNames: Record<ComposerParameter | 'assistant', string> = { assistant: '推理模型', model: '模型', size: '比例与分辨率', ratio: '比例', count: '数量', strength: '变化强度' }
  const parameters: PopoverParameter[] = ['assistant', 'model', 'size', 'count']
  if (imageEditRequested && selectedModel?.supportsStrength) parameters.push('strength')
  const executing = planning || state.isGenerating || run?.status === 'running'
  const stopCurrentTask = () => {
    if (planning) { active.current?.abort(); active.current=null; setPlanning(false); if (smartPrompt) dispatch({type:'clear-submitted-prompt',prompt:smartPrompt.prompt}); setRun({...createRunState('cancelled',[]),status:'cancelled'}) }
    else if (run?.status === 'running') cancelRun()
    else cancelGeneration()
  }
  const sendControl = <span className="composer-send-control" data-busy={executing}>
    <button type="button" className={`execute-button${executing ? ' execute-button--stop' : ''}`} aria-label={executing ? '停止当前任务' : '执行 AI 操作'} title={executing ? '停止当前任务' : readingImage ? '正在读取图片，请稍候' : undefined} onClick={executing ? stopCurrentTask : ()=>void execute()} disabled={!executing && readingImage}>{executing ? <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" /></svg> : '➜'}</button>
  </span>
  const imageButton = <button type="button" className="composer-image-button" aria-label="添加图片" title="上传图片文件（也可粘贴）" onClick={() => referenceInput.current?.click()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-9"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-5 4 4 3-3 5 5M19 2v6M16 5h6"/></svg><span>上传图片</span></button>
  const manualToolNames = Object.entries(aiManualToolCoverage).filter(([, tool]) => tool.kind !== 'unsupported').map(([name]) => name).join(',')

  if (state.composerMinimized) {
    const trigger = <button type="button" className="ai-composer-minimized canvas-action-button" aria-label="展开 AI 对话框" title="展开 AI 对话框" onClick={() => toggleComposer(false)}><ChatIcon /></button>
    const zoomControl = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.zoom-control') : null
    return zoomControl ? createPortal(trigger, zoomControl) : trigger
  }

  return <section ref={composerDrag.ref} onPaste={handlePromptPaste} style={composerDrag.style} className="ai-composer" data-dragging={composerDrag.dragging} data-resized={composerDrag.resized} data-placement={state.composerPlacement} aria-label="AI 操作" role="region" data-ai-manual-tools={manualToolNames}>
    <div className="composer-bar" {...composerDrag.handlers} title={state.composerPlacement === 'floating' ? '拖动以移动 AI 对话框，靠近底部自动吸附' : undefined}>
      <h2 className="composer-bar-title"><ChatIcon />数码小智</h2>
      <div className="composer-layout-actions"><button type="button" className="composer-guide-button" title="模型与参数指南" aria-label="查看模型与参数指南" aria-haspopup="dialog" onClick={() => setGuideOpen(true)}><GuideIcon /><span>模型指南</span></button><button className="composer-control" aria-label={state.composerPlacement === 'floating' ? '移到右侧' : '悬浮到画布底部'} onClick={() => dispatch({ type: 'set-composer-placement', placement: state.composerPlacement === 'floating' ? 'right' : 'floating' })}>{state.composerPlacement === 'floating' ? '↗' : '↙'}</button><button className="composer-control" aria-label="最小化 AI 对话框" onClick={minimize}>−</button></div></div>
    {state.composerPlacement === 'floating' ? composerResizeEdges.map(edge =>
      <button key={edge} type="button" className="composer-resize" data-resize-edge={edge}
        tabIndex={edge === 'ne' ? 0 : -1} aria-label={edge === 'ne' ? '调整聊天窗口高宽' : undefined}
        aria-hidden={edge !== 'ne' || undefined} {...composerDrag.resizeHandlers(edge)} />,
    ) : <button type="button" className="composer-resize" data-resize-edge="s"
      aria-label="调整聊天窗口高度" {...composerDrag.resizeHandlers('s')} />}
    <ComposerHistory activeSmartId={smartPrompt?.id} pendingStatus={planning ? state.prompt
      ? <>正在思考<span className="composer-history-thinking-dots" aria-hidden="true">...</span></>
      : '正在制定编辑计划…' : undefined}>
      {smartPrompt && (plan || run || candidate) ? <>
    {plan ? <section aria-label="编辑计划预览"><strong>更改内容</strong><p>{plan.explanation}</p><ol>{plan.steps.map(step => step.tool === 'createText' ? <li key={step.id}>新增文字图层「{String(step.args.text)}」</li> : <li key={step.id}>{getEditorOperation(step.tool)?.description} · {state.layers.filter(layer => layer.id === step.args.layerId || (Array.isArray(step.args.layerIds) && step.args.layerIds.includes(layer.id))).map(layer => layer.name).join('、')}{step.tool === 'move' ? `（水平 ${step.args.dx}、垂直 ${step.args.dy} 像素）` : step.tool === 'rotate' ? `（${step.args.degrees} 度）` : null}</li>)}</ol>{[...plan.clarifications, ...plan.warnings].map(message => <p key={message} role="alert">{message}</p>)}<button type="button" disabled={!plan.steps.length || !!plan.clarifications.length || !!plan.warnings.length} onClick={confirmPlan}>确认执行计划</button><button type="button" onClick={abandon}>取消计划</button></section> : null}
    {candidate && <EditPreview candidate={candidate.preview} stale={candidateIsStale}
      onAdopt={adoptCandidate} onDiscard={abandon}/>}
    {!candidate && (run || (state.conversationRuns ?? []).some(item => item.documentId === documentId)) ? <EditRunSummary state={run} runs={(state.conversationRuns ?? []).filter(item => item.documentId === documentId)} onCancel={cancelRun} onUndo={undoLastRun}/> : null}
      </> : !smartPrompt && (state.conversationRuns??[]).some(item=>item.documentId===documentId) ? <article className="composer-history-task" aria-label="已采用的智能操作"><EditRunSummary state={null} runs={(state.conversationRuns??[]).filter(item=>item.documentId===documentId)} onUndo={undoLastRun}/></article> : null}
    </ComposerHistory>
    <input ref={referenceInput} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" aria-label="选择图片" onChange={addReference} />
    {reference ? <div className="composer-attachments"><div className="composer-attachment" title={reference.name}><img src={reference.source} alt={`已添加图片 ${reference.name}`} /><span className="composer-attachment-role">{!generationRequested && editTarget==='upload' ? '修改原图' : '参考图'}</span><button type="button" aria-label="移除图片" onClick={() => { abandon(); removeImage() }}>×</button></div></div> : null}
    {showEditTarget ? <ImageEditTargetControl value={editTarget} automaticTarget={intent.imageTarget} onChange={setEditTarget} uploadedImage={reference?.source} /> : null}
    <div className="composer-input-row">
      <textarea ref={promptInput} rows={1} onFocus={() => { promptTransaction.onEditStart() }} onBlur={promptTransaction.onEditEnd} onKeyDown={handlePromptKeyDown} aria-label="AI 操作" placeholder="输入你的要求" value={state.prompt} onChange={(event) => { if (active.current) abandon(); resizePrompt(event.currentTarget); dispatch({ type: 'set-prompt', prompt: event.target.value }) }} />
    </div>
      <div className="composer-footer"><div className="composer-tools">{imageButton}{parameters.map(parameter => {
        const modelParameter = parameter === 'model' || parameter === 'assistant'
        const savedModel = state.composerParameters.model
        const label = parameter === 'assistant' ? assistantModel.label
          : selectedModel?.displayName ?? (savedModel ? `${savedModel}（不可用）` : '选择模型')
        const summary = parameter === 'assistant' ? assistantModel.source?.summary : source?.summary
        return <button key={parameter} className={`parameter-chip${modelParameter ? ' parameter-chip--model' : parameter === 'count' ? ' parameter-chip--count' : ''}`} aria-label={`选择${parameterNames[parameter]}`} title={modelParameter ? `${parameterNames[parameter]}：${label} · ${summary ?? '来源不可用'}` : parameter === 'count' ? '生成图片的默认张数' : parameter === 'strength' ? '演示参数，并非所有模型支持，详见模型指南' : undefined} aria-haspopup="dialog" aria-expanded={openParameter === parameter} aria-controls={parameter === 'size' ? 'output-format-popover' : undefined} onClick={event => { setParameterAnchor(event.currentTarget); setOpenParameter(value => value === parameter ? null : parameter) }}>
          {modelParameter ? <span><strong>{label}</strong></span> : <>{parameter === 'size' && sizeByService ? '尺寸由服务决定' : parameter === 'size' ? outputFormatLabel(state.composerParameters.ratio, state.composerParameters.size) : state.composerParameters[parameter]}</>}
        </button>
      })}
      <SelectField className="composer-compact-control" aria-label="AI 参数" value="" onValueChange={(value, trigger) => {
        const parameter = value as PopoverParameter
        if (!parameters.includes(parameter)) return
        setParameterAnchor(trigger)
        setOpenParameter(parameter)
      }}>
        <option value="" disabled>参数</option>
        {parameters.filter(parameter => parameter !== 'count').map(parameter => <option key={parameter} value={parameter}>
          {parameter === 'model' ? '图片模型' : parameterNames[parameter]}
        </option>)}
      </SelectField></div><div className="composer-submit">{(generationRequested || imageEditRequested) && source?.billingMode === 'provider' ? <span className="composer-cost" title={source.billingLabel}>供应商计费</span> : null}{sendControl}</div></div>
      {openParameter && parameters.includes(openParameter) && parameterAnchor ? <ComposerPopover anchor={parameterAnchor} width={openParameter === 'size' ? 340 : openParameter === 'model' || openParameter === 'assistant' ? 360 : 160} fixedHeight={openParameter === 'model' || openParameter === 'assistant' ? MODEL_PICKER_HEIGHT : undefined} preferBelow={state.composerPlacement === 'right'} onClose={closeParameter}>{openParameter === 'size' ? <OutputFormatPicker ratio={state.composerParameters.ratio} size={state.composerParameters.size} onClose={() => setOpenParameter(null)} onChoose={(ratio, size) => { dispatch({ type: 'set-output-format', ratio, size }); setOpenParameter(null) }} /> : openParameter === 'assistant' ? <ModelSourcePicker compact kind="text" onClose={closeParameter} sourceId={assistant?.sourceId ?? ''} modelCode={assistant?.model ?? ''} onSourceChange={chooseAssistant} onModelChange={model => assistant && chooseAssistant(assistant.sourceId, model)} /> : openParameter === 'model' ? <ModelSourcePicker compact onClose={closeParameter} sourceId={state.composerSourceId} modelCode={selectedModel?.code ?? ''} onSourceChange={(sourceId, nextModelCode) => { dispatch({ type: 'set-composer-source', sourceId }); dispatch({ type: 'set-composer-parameter', parameter: 'model', value: getModelsForSource(sourceId).find(model => model.code === nextModelCode)?.displayName ?? '' }) }} onModelChange={nextModelCode => dispatch({ type: 'set-composer-parameter', parameter: 'model', value: getModelsForSource(state.composerSourceId).find(model => model.code === nextModelCode)?.displayName ?? state.composerParameters.model })} /> : openParameter ? <div className="parameter-popover" role="dialog" aria-label="其他参数"><DialogTitlebar title={`调整${parameterNames[openParameter]}`} onClose={closeParameter} />{parameterOptions[openParameter as Exclude<PopoverParameter, 'size' | 'assistant'>].map((option) => <button key={option} className={option === activeParameterName ? 'selected' : ''} onClick={() => chooseParameter(openParameter, option)}>{option}</button>)}</div> : null}</ComposerPopover> : null}
    {imageError ? <p className="composer-image-error" role="alert">{imageError}</p> : null}
    {guideOpen ? <ModelGuide onClose={closeGuide} /> : null}
  </section>
}
