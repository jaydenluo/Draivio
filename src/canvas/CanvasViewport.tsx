import { AnchoredWindow } from '../ui/AnchoredWindow'
import { GenerationCanvasProgress } from '../creation/GenerationCanvasProgress'
import { materializeColorAdjustments } from '../render/exportImage'
import { ObjectTransformOverlay } from './ObjectTransformOverlay'
import { selectedObjects, objectLocked } from './objectProperties'
import { createPortal } from 'react-dom'
import { bucketSelection, selectionInLayer, fillShapeAt } from './bucketFill'
import { toolCursor, isRoundBrush } from './toolCursor'
import { toolHint, toolUnavailableReason } from '../tools/toolHelp'
import { CanvasSelectionMenu } from './CanvasSelectionMenu'
import { clipboardEventContent, clipboardImageAction, readCanvasClipboard, writeCanvasClipboardPng } from './canvasClipboard'
import { cropPixels } from '../ai/maskedEdit/pixels'
import { decodePixels } from '../ai/maskedEdit/workflow'
import { matchesShortcut, isShortcutTextTarget } from '../commands/shortcuts'
import { DELETE_SELECTION_EVENT } from '../commands/editorCommands'
import { isTauri } from '@tauri-apps/api/core'
import { useLayerStyleEditor, withLayerStylePreview } from '../layers/LayerStyleEditor'
import { useSmartFilterEditor } from '../layers/SmartFilterEditor'
import { SemanticSelectionWorkspace } from '../ai/vision/SemanticSelectionWorkspace'
import { tonalBrushPixels, tonalSourceIds, type TonalRange } from '../retouch/tonalBrush'
import { ContentFillWorkspace, CONTENT_FILL_EVENT, type FillResult } from '../retouch/ContentFillWorkspace'
import { brushMask } from '../retouch/contentFill'
import { contentRevision } from '../ai/context/editorContext'
import type { PixelImage } from './rasterTools'
import { ToolWorkspaceContent } from '../components/ToolWorkspace'
import { effectiveLayerState, layerParentId, layerSubtreeIds } from '../state/layerHierarchy'
import { retouchScopeSvg, retouchParentId } from './retouchScope'
import { dimensionError, layerPixelScale } from '../document/documentGeometry'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useEditor, neutralAdjustments, type EditorAction } from '../state/editor'
import { ResultStage } from '../creation/ResultStage'
import { AIComposer } from '../creation/AIComposer'
import { CANVAS_FIT_EVENT, TOOL_CANCEL_EVENT } from '../tools/useToolShortcuts'
import { SelectionOverlay, maskDefinitions } from './SelectionOverlay'
import { combineSelection, createSelection, selectionContains, selectionDragHit, drawSelectionRect, moveSelection, pathSelection, type Selection, type SelectionMode, type SelectionPoint } from './selectionGeometry'
import { invertMatrix, layerMatrix, multiplyPoint, selectionToLayer } from './layerCoordinates'
import { readImageMetadata } from './documentIO'
import { inverseFrameRect, rasterFrameCanvasBounds, rasterFrameOuterMatrix, rasterFrameRect, rebaseTransformRect } from './rasterTransformFrame'
import { addAnchor, closePath, moveControl, type EditorPath } from './pathGeometry'
import { PathOverlay } from './PathOverlay'
import { appendBrushPoint, createBrushStroke, type BrushStroke } from './BrushEngine'
import { documentPointToLayerLocal, layerWorldPixelMatrix } from './layerWorldMatrix'
import { pointerInput } from './pointerPressure'
import { CanvasSceneView } from './CanvasScene'
import { TransformOverlay, type TransformDraft } from './TransformOverlay'
import { GuideOverlay } from './GuideOverlay'
import { RulerOverlay, rulerWidth } from './RulerOverlay'
import { GuideControls } from '../components/GuideControls'
import { NumericScrubber } from '../components/NumericScrubber'
import { TextObject, type CanvasTextObject } from './TextObject'
import type { CanvasShape, LayerMask } from './documentTypes'
import { canvasCloudServices } from './cloudToolServices'
import { contiguousMagicSelection, eraseFloodPixels, maskToSelection, sampleCanvasColor, serializeSvg, rasterizeSvg, rasterizeSvgPixels, imageToPng, imageToPngAsync, perspectiveWarp, clonePixels, smudgePixels } from './rasterTools'
import { rasterWorkArea } from './rasterWorkArea'
import { paintBrushStroke } from './rasterBrush'
import { rasterizeSelectionMask } from './selectionRaster'
import { paintedBounds, layerPaintStrokes, visiblePixelBounds, clearSelectedPixels, deleteSelectionUnavailable, shiftSelectedPixels, type splitSelectedPixels, type FloatingSelection, type RasterBounds } from './selectionPixelMove'
import { prepareSelectedPixels } from './selectionPixelMoveAsync'
import { PerspectiveOverlay, type PerspectiveQuad } from './PerspectiveOverlay'
import { fitCanvasArea, MAX_CANVAS_ZOOM, MIN_CANVAS_ZOOM } from './viewportFit'
import { healPixels, patchPixels, repairDeltaPixels, repairCoveragePath, resolveSampleScope, type SampleScope } from '../retouch/cloneHeal'
import { useDocumentWorkspace } from '../document/DocumentWorkspaceProvider'
import { applySubjectAlpha, removeBackground, resizePixels, type CanvasEnhancement } from '../imaging/enhancement'
import { upscaleDocument } from '../ai/tools/documentRestoration'
import { selectObjectWithSam2, selectSubjectWithSharedModel } from './sharedSegmentation'
import { requestSegmentation } from '../ai/vision/targetResolver'
import { SNAP_HYSTERESIS_PX, SNAP_THRESHOLD_PX, snapBounds, type SnapIndex, type SnapHits } from '../document/snapping'
import { editorSnapIndex, snapLayerTransform } from './snapTransform'
import { useRasterHitTest } from './useRasterHitTest'
import { chooseMoveTargets, validMoveTargets, layerTarget, hitMoveTarget, moveSnapIndex, moveTargetBounds, translateMoveTargets, type MoveTarget } from './moveTargets'
import type { SelectionRefineBrushMode, SelectionRefinePreviewMode } from '../components/SelectionRefinePanel'
import type { CanvasSceneProps } from './CanvasScene'

type Point = SelectionPoint
const outsideArtboard = ({ x, y }: Point) => x < 0 || x > 100 || y < 0 || y > 100
type Touches = { length: number; [index: number]: { clientX: number; clientY: number } }
const distance = (t: Touches) => Math.hypot(t[1].clientX - t[0].clientX, t[1].clientY - t[0].clientY)
const freshId = () => crypto.randomUUID()
const encodeMovePng = (image: PixelImage) => typeof OffscreenCanvas !== 'undefined'
  ? imageToPngAsync(image) : Promise.resolve(imageToPng(image))
const encodeMoveParts = async (parts: ReturnType<typeof splitSelectedPixels>): Promise<Pick<FloatingSelection, 'remaining' | 'lifted'>> => {
  const [remaining, lifted] = await Promise.all([encodeMovePng(parts.remaining), encodeMovePng(parts.lifted)])
  return { remaining, lifted }
}
const fullRect = { x: 0, y: 0, width: 100, height: 100 }
const defaultTransform = (): TransformDraft => ({ kind: 'transform', rect: { ...fullRect }, rotation: 0, flipX: false, flipY: false })
const fullQuad: PerspectiveQuad = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]
const inputTarget = (target: EventTarget | null) => target instanceof Element && !!target.closest('input,textarea,select,[role="combobox"],[role="listbox"],[contenteditable="true"],[role="textbox"]')
type SelectionCopy = { source: string; bounds: RasterBounds }
type PixelDrag = {
  layerId: string
  documentId: string
  basis: ReturnType<typeof useEditor>['state']
  controller: AbortController
  delta: Point
} & (MoveDrag | {
  copy: Promise<SelectionCopy | Error>
  snapshot?: SelectionCopy
})
type MoveDrag = {
  bakedPaint?: boolean
  parts: Promise<ReturnType<typeof splitSelectedPixels> | Error>
  preview?: Pick<FloatingSelection, 'remaining' | 'lifted'>
  liftedBounds?: RasterBounds
  encoding?: Promise<Pick<FloatingSelection, 'remaining' | 'lifted'>>
  bounds: RasterBounds
  originalBounds?: RasterBounds
  origin: FloatingSelection['origin']
  offset: Point
}
type Gesture = { pointerId: number; start: Point; client: Point; previous: Selection | null; selection?: Selection; selectionBorderDrag?: boolean; selectionModifiers?: { shiftKey: boolean; altKey: boolean }; stroke?: BrushStroke; shape?: CanvasShape; offset: Point; pan?: boolean; transform?: TransformDraft; layerId?: string; pixelDrag?: PixelDrag; duplicate?: boolean; moveTargets?: MoveTarget[]; moveBounds?: typeof fullRect; snapIndex?: SnapIndex; snapHits?: SnapHits; pathIndex?: number; points: Point[]; rotation: number }
type ViewportPan = { pointerId: number; client: Point; offset: Point }
type RefineGesture = { pointerId: number; base: Selection; selection: Selection; point: Point; mode: SelectionRefineBrushMode; segments: (Selection | undefined)[] }
type TextGesture = { pointerId: number; start: Point; object: CanvasTextObject; moved: boolean }

function SelectionRefinePreview({ selection, mode }: { selection: Selection; mode: SelectionRefinePreviewMode }) {
  const id = `selection-refine-${useId().replace(/:/g, '')}`
  if (mode === 'original') return null
  if (mode === 'mask') return <svg className="selection-refine-preview" aria-label="黑白蒙版" viewBox="0 0 100 100" preserveAspectRatio="none">
    <defs>{maskDefinitions(selection.path, id)}</defs>
    <rect width="100" height="100" fill="black" />
    <rect width="100" height="100" fill="white" mask={`url(#${id})`} />
  </svg>
  const fill = mode === 'black' ? '#050608' : mode === 'white' ? '#f8f6f0' : mode === 'transparent' ? '#10141a' : '#ff765f'
  const opacity = mode === 'black' || mode === 'white' ? .78 : mode === 'transparent' ? .28 : .46
  return <svg className="selection-refine-preview" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
    <defs>
      {maskDefinitions(selection.path, `${id}-selection`)}
      <mask id={`${id}-outside`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style={{ maskType: 'luminance' }}>
        <rect width="100" height="100" fill="white" />
        <rect width="100" height="100" fill="black" mask={`url(#${id}-selection)`} />
      </mask>
    </defs>
    <rect width="100" height="100" fill={fill} opacity={opacity} mask={`url(#${id}-outside)`} />
  </svg>
}

function SelectionRefinePixelPreview({ preview, mode }: { preview: { alpha: Uint8Array; width: number; height: number; rgba?: Uint8ClampedArray }; mode: SelectionRefinePreviewMode }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    canvas.width = preview.width; canvas.height = preview.height
    const context = canvas.getContext('2d')
    if (!context) return
    const pixels = context.createImageData(preview.width, preview.height)
    const overlay = mode === 'overlay'
    const color = mode === 'black' ? [5, 6, 8] : mode === 'white' ? [248, 246, 240] : [255, 77, 91]
    for (let index = 0; index < preview.alpha.length; index++) {
      const offset = index * 4
      const selected = preview.alpha[index] / 255
      if (mode === 'mask') {
        pixels.data.fill(preview.alpha[index], offset, offset + 3)
        pixels.data[offset + 3] = 255
        continue
      }
      const outsideColor = mode === 'transparent'
        ? Array(3).fill((Math.floor((index % preview.width) / 8) + Math.floor(index / preview.width / 8)) % 2 ? 85 : 124)
        : color
      const corrected = preview.rgba && selected > 0 && selected < .98 ? preview.rgba : undefined
      const correction = corrected ? corrected[offset + 3] / 255 * selected : 0
      const cover = (1 - selected) * (overlay ? .46 : 1)
      const opacity = cover + correction * (1 - cover)
      for (let channel = 0; channel < 3; channel++) {
        const foreground = corrected ? corrected[offset + channel] : 0
        pixels.data[offset + channel] = opacity ? (outsideColor[channel] * cover + foreground * correction * (1 - cover)) / opacity : 0
      }
      pixels.data[offset + 3] = opacity * 255
    }
    context.putImageData(pixels, 0, 0)
  }, [preview, mode])
  return <canvas ref={ref} data-refinement-preview-pixels="true" aria-label="选区精修预览" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', imageRendering: 'auto' }} />
}

// Shared across document tabs. Paste still checks the current system clipboard pixels.
let clipboardPosition: { image: File; x: number; y: number } | null = null

export function CanvasViewport({ enhancementRequest, onEnhancementFinished, refineSelection, refinePreviewMode, refinePreviewAlpha, refineBrushMode, refineBrushSize = 80, onRefineSelectionChange, onOpenSelectionRefine }: { enhancementRequest?: CanvasEnhancement; onEnhancementFinished?: (request: CanvasEnhancement) => void; refineSelection?: Selection; refinePreviewMode?: SelectionRefinePreviewMode; refinePreviewAlpha?: { alpha: Uint8Array; width: number; height: number; rgba?: Uint8ClampedArray }; refineBrushMode?: SelectionRefineBrushMode; refineBrushSize?: number; onRefineSelectionChange?: (selection: Selection) => void; onOpenSelectionRefine?: () => void }) {
  const { state, dispatch, documentId, viewInitialized, curveDraft } = useEditor()
  const { draft: layerStyleDraft } = useLayerStyleEditor()
  const { preview: filterPreview } = useSmartFilterEditor()
  const sourceHit = useRasterHitTest(state)
  const { dispatchWorkspace } = useDocumentWorkspace()
  const artboardRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const reposition = useRef(false)
  useEffect(() => {
    const hold = (e:KeyboardEvent) => {
      if (e.key !== ' ' || !gesture.current || e.isComposing || inputTarget(e.target)) return
      e.preventDefault()
      reposition.current = true
    }
    const release = (e:KeyboardEvent) => { if (e.key===' ') reposition.current=false }
    const reset = () => { reposition.current=false }
    window.addEventListener('keydown',hold,true)
    window.addEventListener('keyup',release,true)
    window.addEventListener('blur',reset)
    return () => {
      window.removeEventListener('keydown',hold,true)
      window.removeEventListener('keyup',release,true)
      window.removeEventListener('blur',reset)
    }
  },[])
  const viewportPan = useRef<ViewportPan | null>(null)
  const [isViewportPanning, setViewportPanning] = useState(false)
  const refineGesture = useRef<RefineGesture | null>(null)
  const textGesture = useRef<TextGesture | null>(null)
  const pinchStart = useRef<{ distance: number; zoom: number } | null>(null)
  const [preview, setPreview] = useState<Selection | null>(null)
  const [path, setPath] = useState<EditorPath | null>(null)
  const pathRef = useRef<EditorPath | null>(null)
  const polygonMode = useRef<SelectionMode>('new')
  const [strokePreview, setStrokePreview] = useState<BrushStroke | null>(null)
  const [shapePreview, setShapePreview] = useState<CanvasShape | null>(null)
  const [textPreview, setTextPreview] = useState<CanvasTextObject | null>(null)
  const [textEditingId, setTextEditingId] = useState<string | null>(null)
  const [textObjectPreview, setTextObjectPreview] = useState<CanvasTextObject | null>(null)
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null)
  const [snapHits, setSnapHits] = useState<SnapHits>({})
  const moveTargets = state.selectedCanvasTargets ?? []
  const setMoveTargets = (targets:MoveTarget[]) => dispatch({type:'select-canvas-targets',targets})
  const [movePreview, setMovePreview] = useState<{ targets: MoveTarget[]; delta: Point } | null>(null)
  const [copyPreview, setCopyPreview] = useState<SelectionCopy>()
  const [pixelMovePreview, setPixelMovePreview] = useState<CanvasSceneProps['pixelMovePreview']>()
  const splitCache = useRef<{ floating: FloatingSelection; parts: ReturnType<typeof splitSelectedPixels> } | undefined>(undefined)
  useEffect(() => {
    if (!state.floatingSelection) splitCache.current = undefined
  }, [state.floatingSelection])

  const [objectShapePreview,setObjectShapePreview]=useState<CanvasShape|null>(null)
  const sceneState = useMemo(() => {const base=movePreview ? translateMoveTargets(state, movePreview.targets, movePreview.delta) : state;return objectShapePreview?{...base,canvasShapes:base.canvasShapes.map(s=>s.id===objectShapePreview.id?objectShapePreview:s)}:base}, [state, movePreview,objectShapePreview])
  const editableSelection=selectedObjects(sceneState)
  const selectedShape=editableSelection.length===1&&editableSelection[0].kind==='shape'?editableSelection[0].object:null
  const curveSceneState = useMemo(() => curveDraft && curveDraft.layerId === state.selectedLayerId && state.curvePreviewOffLayerId !== curveDraft.layerId
    ? { ...sceneState, layers: sceneState.layers.map(layer => layer.id === curveDraft.layerId ? { ...layer, adjustments: { ...neutralAdjustments, ...layer.adjustments, ...(curveDraft.curves ? { curves: curveDraft.curves } : {}), ...(curveDraft.levels ? { levels: curveDraft.levels } : {}) } } : layer) }
    : sceneState, [sceneState, curveDraft, state.selectedLayerId, state.curvePreviewOffLayerId])
  const styleSceneState = useMemo(() => withLayerStylePreview(curveSceneState, layerStyleDraft), [curveSceneState, layerStyleDraft])
  const movingLayerId = movePreview?.targets.length === 1 && movePreview.targets[0].kind === 'layer' ? movePreview.targets[0].layerId : null
  const displaySceneState = movingLayerId ? state : styleSceneState
  const filterSceneState = useMemo(() => filterPreview ? {
    ...displaySceneState,
    layers: displaySceneState.layers.map(layer => layer.id === filterPreview.layerId
      ? { ...layer, smartFilters: filterPreview.chain } : layer),
  } : displaySceneState, [displaySceneState, filterPreview])
  const movementBounds = useMemo(() => moveTargetBounds(sceneState, moveTargets), [sceneState, moveTargets])
  const transformOwner = useRef<string>('')
  const [transform, setTransform] = useState<TransformDraft | null>(null)
  const transformSnapIndex = useMemo(() => editorSnapIndex(state, state.selectedLayerId), [state.layers, state.guideSettings, state.selectedLayerId, state.documentWidth, state.documentHeight])
  const [quad, setQuad] = useState<PerspectiveQuad | null>(null)
  const [maskPreview, setMaskPreview] = useState<LayerMask | null>(null)
  const cloneSource = useRef<Point | null>(null)
  const cloneAlignmentOrigin = useRef<Point | null>(null)
  const [busy, setBusy] = useState(false)
  const [pendingRepair, setPendingRepair] = useState<Extract<EditorAction, { type: 'add-repair-layer' }> | null>(null)
  const [fillSession, setFillSession] = useState<{image:PixelImage; source:string; target:Uint8Array; revision:string; documentId:string; layerId:string; selection:Selection; parentId?:string; undoLength:number; rasterBounds?: RasterBounds}|null>(null)
  const canvasMenuAnchor=useRef<HTMLElement>(null)
  const [fillMenu,setFillMenu]=useState<{x:number;y:number;hitLayerId?:string}|null>(null)
  const closeSelectionMenu=useCallback(()=>setFillMenu(null),[])
  useEffect(()=>setFillMenu(null),[documentId,state.selectedLayerId,state.selection,state.selectionVisible,busy,refineSelection])
  const fillLoadAbort=useRef<AbortController|null>(null)
  const latestDocumentId=useRef(documentId); latestDocumentId.current=documentId
  const processing = useRef(false)
  const processingAbort = useRef<AbortController | null>(null)
  useEffect(() => () => processingAbort.current?.abort(), [])
  const latestState = useRef(state)
  latestState.current = state
  const autoFit = useRef(!viewInitialized)
  const autoFitZoom = useRef<number | null>(null)
  const previousDocumentSize = useRef({ width: state.documentWidth, height: state.documentHeight })
  useEffect(() => { dispatchWorkspace({ type: 'view-initialized', id: documentId }) }, [dispatchWorkspace, documentId])
  const crop = state.cropRect ?? fullRect
  const changePath = (next: EditorPath | null) => { pathRef.current = next; setPath(next) }
  const notice = (message: string) => dispatch({ type: 'set-notice', message })
  useEffect(() => {
    const viewport = canvasMenuAnchor.current
    if (!viewport) return
    const wheel = (e: WheelEvent) => {
      if (!e.altKey && !e.ctrlKey) return
      e.preventDefault()
      const current = latestState.current
      const box = artboardRef.current?.getBoundingClientRect()
      if (!box) return
      const next = Math.min(MAX_CANVAS_ZOOM, Math.max(MIN_CANVAS_ZOOM, current.zoom * Math.exp(-e.deltaY * (e.deltaMode === 1 ? .05 : .003))))
      const factor = 1 - next / current.zoom
      autoFit.current = false
      dispatch({type:'set-zoom',zoom:next})
      dispatch({type:'set-canvas-offset', x:current.canvasOffset.x + (e.clientX-box.left-box.width/2)*factor, y:current.canvasOffset.y + (e.clientY-box.top-box.height/2)*factor})
    }
    const actual = () => { autoFit.current = false; dispatch({ type: 'set-zoom', zoom: 100 }) }
    window.addEventListener('draivio:actual-pixels', actual)
    viewport.addEventListener('wheel', wheel, { passive: false })
    return () => { viewport.removeEventListener('wheel', wheel); window.removeEventListener('draivio:actual-pixels',actual) }
  }, [dispatch])
  const zoom = useCallback((value: number) => {
    autoFit.current = false
    dispatch({ type: 'set-zoom', zoom: value })
  }, [dispatch])
  useEffect(() => {
    const canvas = canvasMenuAnchor.current
    if (!canvas) return

    // WebKit trackpad gestures report a scale relative to the start of the pinch.
    let startZoom: number | null = null
    const end = () => { startZoom = null }
    const start = (event: Event) => {
      end()
      const target = event.target
      if (!(target instanceof Element) || target.closest('.ai-composer, .zoom-control, [role="dialog"]') || inputTarget(target)) return
      startZoom = latestState.current.zoom
    }
    const change = (event: Event) => {
      const { scale } = event as Event & { scale?: number }
      if (startZoom === null || typeof scale !== 'number' || !Number.isFinite(scale) || scale <= 0) return
      zoom(startZoom * scale)
    }
    canvas.addEventListener('gesturestart', start)
    window.addEventListener('gesturechange', change)
    window.addEventListener('gestureend', end)
    window.addEventListener('blur', end)
    return () => {
      canvas.removeEventListener('gesturestart', start)
      window.removeEventListener('gesturechange', change)
      window.removeEventListener('gestureend', end)
      window.removeEventListener('blur', end)
    }
  }, [zoom])
  const fitToViewport = useCallback((explicit = false) => {
    const current = latestState.current
    if (!explicit && (!autoFit.current || (autoFitZoom.current !== null && Math.abs(current.zoom - autoFitZoom.current) > .1))) {
      autoFit.current = false
      return
    }
    const canvas = artboardRef.current?.closest('.canvas-area') as HTMLElement | null
    if (!canvas?.clientWidth || !canvas.clientHeight) return
    const visible = current.cropRect ?? fullRect
    const viewport = canvas.getBoundingClientRect()
    const composer = canvas.querySelector<HTMLElement>('.ai-composer[data-placement="floating"]')?.getBoundingClientRect()
    const controls = canvas.querySelector<HTMLElement>('.zoom-control')?.getBoundingClientRect()
    const ruler = canvas.querySelector<HTMLElement>('.ruler-corner')
    const fitted = fitCanvasArea({
      documentWidth: current.documentWidth * visible.width / 100,
      documentHeight: current.documentHeight * visible.height / 100,
      canvasWidth: canvas.clientWidth,
      canvasHeight: canvas.clientHeight,
    }, {
      left: ruler?.offsetWidth ?? 0, top: ruler?.offsetHeight ?? 0, right: canvas.clientWidth,
      bottom: controls?.height && controls.top > viewport.top ? controls.top - viewport.top : canvas.clientHeight,
    }, composer?.height && viewport.height ? {
      left: composer.left - viewport.left, right: composer.right - viewport.left,
      top: composer.top - viewport.top, bottom: composer.bottom - viewport.top,
    } : undefined)
    autoFit.current = true
    autoFitZoom.current = fitted.zoom
    dispatch({ type: 'set-zoom', zoom: fitted.zoom })
    dispatch({ type: 'set-canvas-offset', x: fitted.x, y: fitted.y })
    if (explicit) dispatch({ type: 'set-canvas-rotation', rotation: 0 })
  }, [dispatch])
  const textLayerStyle = (layerId: string) => {
    const layer = sceneState.layers.find((item) => item.id === layerId)
    const width = layer?.contentWidth ?? state.documentWidth, height = layer?.contentHeight ?? state.documentHeight
    const m = layerWorldPixelMatrix(sceneState.layers, layerId, state.documentWidth, state.documentHeight)
    return { position: 'absolute' as const, left: 0, top: 0, width, height, zIndex: 5, pointerEvents: 'none' as const, transformOrigin: '0 0', transform: `matrix(${m.join(',')})` }
  }
  const selectedTransform = () => state.layers.find((layer) => layer.id === state.selectedLayerId)?.transform
  const selectedLayer = state.layers.find((layer) => layer.id === state.selectedLayerId)
  const showLayerHandles = state.activeTool==='move' && state.toolOptions.showTransform!==false && !transform &&
    state.selectedLayerIds.length===1 && !editableSelection.length && !state.selectionVisible && !movePreview &&
    selectedLayer && !objectLocked(state,selectedLayer.id) && effectiveLayerState(state.layers,selectedLayer.id).visible
  const displayTransform = transform ?? (showLayerHandles ? selectedLayer.transform ?? defaultTransform() : null)
  const rasterLayer = displayTransform?.kind === 'transform' && selectedLayer && !selectedLayer.smartObject &&
    !selectedLayer.documentSpace && (selectedLayer.source || selectedLayer.rasterRef) ? selectedLayer : undefined
  const rasterSource = !rasterLayer?.rasterRef && rasterLayer?.source !== 'fixture' ? rasterLayer?.source : undefined
  const [rasterSize, setRasterSize] = useState<{ source: string; aspect: number }>()
  useEffect(() => {
    if (!rasterSource) return
    const controller = new AbortController()
    void readImageMetadata(rasterSource, controller.signal).then(({ width, height }) => {
      if (!controller.signal.aborted) setRasterSize({ source: rasterSource, aspect: width / height })
    }, () => { /* Unavailable image metadata falls back to the raster extent. */ })
    return () => controller.abort()
  }, [rasterSource])
  const documentWidth = state.documentWidth, documentHeight = state.documentHeight
  const rasterRect = rasterLayer ? rasterFrameRect(rasterLayer, documentWidth, documentHeight,
    rasterSize?.source === rasterSource ? rasterSize?.aspect : undefined) : undefined
  const frame = displayTransform && rasterRect ? rebaseTransformRect(displayTransform, rasterRect, documentWidth, documentHeight) : displayTransform
  const outerMatrix = rasterLayer ? rasterFrameOuterMatrix(state.layers, rasterLayer.id, displayTransform?.affine, documentWidth, documentHeight) : undefined
  const outerInverse = outerMatrix && Math.abs(outerMatrix[0] * outerMatrix[3] - outerMatrix[1] * outerMatrix[2]) >= 1e-8
    ? invertMatrix(outerMatrix) : undefined
  let frameTransform: string | undefined
  if (outerMatrix && frame) {
    // CSS applies the matrix about the frame center. The SVG uses the document origin.
    const center = { x: (frame.rect.x + frame.rect.width / 2) * documentWidth / 100, y: (frame.rect.y + frame.rect.height / 2) * documentHeight / 100 }
    const mapped = multiplyPoint(outerMatrix, center)
    frameTransform = `matrix(${[...outerMatrix.slice(0, 4), mapped.x - center.x, mapped.y - center.y].join(', ')})`
  }
  const { y: sourceScaleY, mean: sourcePixelScale } = layerPixelScale(selectedLayer, state.documentWidth, state.documentHeight)
  const localSelection = (selection: Selection) => ({ ...selectionToLayer(selection, selectedTransform(), state.documentWidth, state.documentHeight), feather: selection.feather / sourcePixelScale })
  const solidFillAction = (color: string, opacity: number): EditorAction => ({
    type: 'add-shape',
    shape: {
      id: freshId(), layerId: state.selectedLayerId, kind: 'fill', rect: fullRect, color, opacity, strokeWidth: 0,
      selection: state.selectionVisible
        ? { ...selectionInLayer(state, state.selection), feather: state.selection.feather / sourcePixelScale }
        : undefined,
    },
  })
  const localPoint = (point: Point) => documentPointToLayerLocal(state.layers, state.selectedLayerId, point, state.documentWidth, state.documentHeight)
  const isLayerTool = (tool: string) => ['brush', 'gradient-brush', 'pencil', 'soft-brush', 'brush-line', 'smudge', 'eraser', 'background-eraser', 'healing', 'remove-object', 'clone-stamp', 'patch', 'mask', 'mask-quick', 'mask-gradient', 'gradient-fill', 'text', 'fill'].includes(tool)
  const option = (key: string, fallback: number) => typeof state.toolOptions[key] === 'number' ? state.toolOptions[key] as number : fallback
  const scene = () => artboardRef.current?.querySelector<SVGSVGElement>('.canvas-art') ?? null
  const readRenderedTextBounds = useCallback((id: string) => {
    const scene = artboardRef.current?.querySelector('.canvas-art')
    const element = typeof CSS !== 'undefined' && CSS.escape
      ? scene?.querySelector<SVGTextElement>(`text[data-text="${CSS.escape(id)}"]`)
      : Array.from(scene?.querySelectorAll<SVGTextElement>('text[data-text]') ?? []).find(node => node.dataset.text === id)
    if (!element || typeof element.getBBox !== 'function') return
    try { return element.getBBox() } catch { return undefined }
  }, [])
  // Raster tools operate on the selected layer, so other layers remain editable.
  const layerScene = (sampleScope: SampleScope = 'current') => {
    const svg = scene()
    if (!svg) throw new Error('画布尚未就绪')
    return retouchScopeSvg(svg, state.layers, state.selectedLayerId, sampleScope)
  }
  const workArea = (svg: SVGSVGElement, points: readonly Point[], padding = 0, preserveContent = false) => {
    const content = preserveContent ? scene()?.querySelector<SVGGElement>('[data-color-preview-source]')?.getBBox?.() : undefined
    return rasterWorkArea(svg, state.documentWidth, state.documentHeight,
      points.some(outsideArtboard) || padding > 0 ? points : [], padding, content)
  }
  const limitToSelection = (before: PixelImage, after: PixelImage, area: ReturnType<typeof rasterWorkArea>) => {
    if (!state.selectionVisible) return after
    const mask = rasterizeSelectionMask(area.toSelection(state.selection), before.width, before.height)
    for (let i = 0; i < mask.length; i++) {
      const fraction = mask[i] / 255
      if (fraction === 1) continue
      for (let channel = 0; channel < 4; channel++) {
        const k = i * 4 + channel
        after.data[k] = before.data[k] + fraction * (after.data[k] - before.data[k])
      }
    }
    return after
  }
  const repairOutput = (before: PixelImage, result: PixelImage, area: ReturnType<typeof rasterWorkArea>) => {
    const after = limitToSelection(before, result, area)
    const bounds = area.bounds
    return ({
    rasterBounds: bounds,
    rootPlacement: !retouchParentId(state.layers, state.selectedLayerId, String(state.toolOptions.sampleScope ?? 'current') as SampleScope), placementParentId: retouchParentId(state.layers, state.selectedLayerId, String(state.toolOptions.sampleScope ?? 'current') as SampleScope), source: imageToPng(repairDeltaPixels(before, after)), repairCoverage: repairCoveragePath(before, after, bounds),
    repairSourceIds: resolveSampleScope(state.layers.map(layer => ({ id: layer.id, ...effectiveLayerState(state.layers, layer.id) })), state.selectedLayerId, String(state.toolOptions.sampleScope ?? 'current') as SampleScope),
  })
  }
  const launchContentFill = async (stroke?: { points:Point[];size:number }) => {
    const basis=latestState.current, layerId=basis.selectedLayerId, layer=basis.layers.find(l=>l.id===layerId), rev=contentRevision(basis), docId=latestDocumentId.current
    if(!layer || layer.children || !effectiveLayerState(basis.layers,layerId).visible || effectiveLayerState(basis.layers,layerId).locked){notice('请选择可见且未锁定的普通图层进行内容识别填充');return}
    if(!stroke && (!basis.selectionVisible || basis.selection.rect.width<=0 || basis.selection.rect.height<=0)){notice('请先创建待填选区');return}
    fillLoadAbort.current?.abort();const controller=new AbortController();fillLoadAbort.current=controller;setBusy(true);setFillMenu(null)
    try { const svg=scene();if(!svg)throw new Error('画布尚未就绪');const selection = basis.selection
      const r = selection.rect
      const area = workArea(retouchScopeSvg(svg,basis.layers,layerId,'current'), stroke?.points ?? [r, { x: r.x + r.width, y: r.y + r.height }], stroke?.size ? stroke.size / 2 : 0)
      const image=await rasterizeSvgPixels(area.svg,controller.signal)
      if(controller.signal.aborted)return
      if(docId!==latestDocumentId.current||rev!==contentRevision(latestState.current)||layerId!==latestState.current.selectedLayerId||basis.selection!==latestState.current.selection){notice('文档或选区已更改，已放弃补洞准备');return}
      if(image.width*image.height>4_194_304)throw new Error('图像过大，请缩小图像后进行本地补洞')
      const target=stroke?brushMask(image.width,image.height,stroke.points.map(area.toPoint),stroke.size):rasterizeSelectionMask(area.toSelection(selection),image.width,image.height)
      setFillSession({image,source:imageToPng(image),target,revision:rev,documentId:docId,layerId,selection:basis.selection,parentId:retouchParentId(basis.layers,layerId,'current'),undoLength:basis.undoStack.length,rasterBounds:area.bounds})
    }catch(error){if(!controller.signal.aborted)notice(error instanceof Error?error.message:'无法准备补洞图像')}finally{if(fillLoadAbort.current===controller){fillLoadAbort.current=null;setBusy(false)}}
  }
  useEffect(()=>{const open=()=>{void launchContentFill()};window.addEventListener(CONTENT_FILL_EVENT,open);return()=>window.removeEventListener(CONTENT_FILL_EVENT,open)},[state,documentId])
  useEffect(()=>()=>{fillLoadAbort.current?.abort()},[])
  const confirmContentFill=(result:FillResult)=>{
    const session=fillSession;if(!session)return
    if(session.documentId!==latestDocumentId.current||session.revision!==contentRevision(latestState.current)||session.layerId!==latestState.current.selectedLayerId||session.selection!==latestState.current.selection){notice('文档或选区已更改，过期补洞结果未写入');setFillSession(null);return}
    const delta=repairDeltaPixels(session.image,result.image),coverage=repairCoveragePath(session.image,result.image,session.rasterBounds)
    if(!coverage){notice('补洞没有变化，未写入结果');return}
    dispatch({type:'add-repair-layer',rasterBounds:session.rasterBounds,source:imageToPng(delta),name:'内容识别填充 · 本地',baseLayerId:session.layerId,baseContentRevision:session.revision,baseUndoLength:session.undoLength,rootPlacement:!session.parentId,placementParentId:session.parentId,repairCoverage:coverage,repairSourceIds:[session.layerId],contentFill:{...result.metadata,sampling:result.sampling,sourceRevision:session.revision,sourceLayerId:session.layerId}})
    setFillSession(null)
  }
  const perform = async (job: () => Promise<EditorAction>, successMessage?: string, onSuccess?: (action: EditorAction) => void, directRepair = false) => {
    if (processing.current) return
    const basis = latestState.current
    const basisDocumentId = latestDocumentId.current
    const controller = new AbortController(); processingAbort.current = controller
    processing.current = true
    setBusy(true)
    try {
      const action = await job()
      if (controller.signal.aborted) return
      if (latestDocumentId.current !== basisDocumentId) { notice('文档已更改，已放弃此次处理结果，请重新操作'); return }
      const current = latestState.current
      if (current.undoStack !== basis.undoStack || current.layers !== basis.layers || current.selectedLayerId !== basis.selectedLayerId || current.selection !== basis.selection || current.selectionVisible !== basis.selectionVisible) {
        notice('文档已更改，已放弃此次处理结果，请重新操作')
        return
      }
      if (action.type === 'add-repair-layer' && !directRepair) { setPendingRepair(action); return }
      dispatch(action)
      if (successMessage) notice(successMessage)
      onSuccess?.(action)
    } catch (error) {
      if (!controller.signal.aborted) notice(error instanceof Error ? error.message : '操作失败，请重试')
    }
    finally { if (processingAbort.current === controller) processingAbort.current = null; processing.current = false; setBusy(false) }
  }
  const selectionPixels = async (signal?: AbortSignal, merged = false) => {
    const svg = artboardRef.current?.querySelector<SVGSVGElement>('.canvas-art, .canvas-filter-preview')
    if (!svg || !selectedLayer) throw new Error('当前图层尚未就绪')
    const sampled = retouchScopeSvg(svg, state.layers, selectedLayer.id, merged ? 'visible' : 'current', merged ? undefined : layerSubtreeIds(state.layers, selectedLayer.id), true)
    sampled.querySelectorAll('[data-editor-overlay]').forEach(node => node.remove())
    for (const child of Array.from(sampled.children)) {
      if (child.localName === 'rect') child.remove()
      else if (child.hasAttribute('data-color-preview-source')) child.removeAttribute('visibility')
    }

    // React writes a plain xmlns attribute. The serializer adds its namespaced form.
    sampled.removeAttribute('xmlns')
    const r = state.selection.rect
    const area = workArea(sampled, [r, { x: r.x + r.width, y: r.y + r.height }])
    const source = await materializeColorAdjustments(serializeSvg(area.svg).source, { signal })
    const isolated = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement as unknown as SVGSVGElement
    const image = await rasterizeSvgPixels(isolated, signal)
    const coverage = rasterizeSelectionMask(area.toSelection(state.selection), image.width, image.height)
    for (let index = 0; index < coverage.length; index++) {
      const alpha = index * 4 + 3
      image.data[alpha] *= coverage[index] / 255
    }
    const bounds = visiblePixelBounds(image)
    return {
      image: cropPixels(image, bounds),
      rasterBounds: { ...bounds, x:bounds.x+(area.bounds?.x ?? 0), y:bounds.y+(area.bounds?.y ?? 0) },
    }
  }
  const mixedSelection = selectedLayer && (state.canvasTexts.some(t=>t.layerId===selectedLayer.id) ||
    state.canvasShapes.some(s=>s.layerId===selectedLayer.id))
  const mixedCutMessage = '当前图层包含可编辑文字或形状。请先分层或栅格化后再剪切。'
  const copySelection = (cut = false) => void perform(async () => {
    if (cut && mixedSelection) throw new Error(mixedCutMessage)
    const { image, rasterBounds } = await selectionPixels(processingAbort.current?.signal)
    const removal = cut ? await selectionRemoval() : undefined
    return { type: 'import-image', id: freshId(), name: `${selectedLayer?.name} · 选区${cut ? '剪切' : '副本'}`, rasterBounds, source: imageToPng(image), removal, clearSelection: true }
  }, cut ? '已将选区剪切到新图层' : '已将选区复制到新图层')
  const pendingClipboardCopy = useRef<ReturnType<typeof writeCanvasClipboardPng> | null>(null)
  const copySelectionToClipboard = (merged = false, cut = false) => {
    if (cut && mixedSelection) return notice(mixedCutMessage)
    if (cut && deleteSelectionUnavailable(state, selectedLayer)) return notice(deleteSelectionUnavailable(state, selectedLayer)!)
    let offset = {x:0,y:0}
    if (pendingClipboardCopy.current || processing.current) return
    if (cut && !state.selectionVisible) return notice('请先建立有效选区')
    const write = writeCanvasClipboardPng(async () => {
      const { image, rasterBounds } = await selectionPixels(undefined, merged)
      offset = { x:rasterBounds.x, y:rasterBounds.y }
      return imageToPng(image)
    })
    pendingClipboardCopy.current = write
    if (cut) void perform(async () => {
      const signal = processingAbort.current!.signal
      await write
      signal.throwIfAborted()
      return selectionRemoval()
    })
    void write.then(({image}) => {
      clipboardPosition = {image, ...offset}
      if (!cut) notice('已复制选区到剪贴板')
    }, error => {
      notice(error instanceof Error ? error.message : '无法复制选区')
    }).finally(() => {
      pendingClipboardCopy.current = null
    })
  }

  useEffect(() => {
    const fill = (event:Event) => {
      if (processing.current) return
      const reason = toolUnavailableReason({...state, activeToolId:'fill'})
      if (reason) return notice(reason)
      if (state.selectionVisible && (!state.selection.rect.width || !state.selection.rect.height)) return notice('当前选区为空')
      const color = (event as CustomEvent<string>).detail === 'fillBackground' ? state.backgroundColor ?? '#ffffff' : state.brushColor
      dispatch(solidFillAction(color, 100))
    }
    window.addEventListener('draivio:solid-fill',fill)
    return () => window.removeEventListener('draivio:solid-fill',fill)
  }, [state,dispatch])
  const brushRingRef = useRef<HTMLDivElement>(null)
  const unavailable = toolUnavailableReason(state)
  const cursor = toolCursor(state.activeToolId,!!unavailable,busy)
  const [selectionDragCursor, setSelectionDragCursor] = useState<string>()
  const showBrushRing = (event:React.PointerEvent<HTMLElement>) => {
    const ring=brushRingRef.current
    if(!ring)return
    const visible = !busy && (refineSelection ? !!refineBrushMode : isRoundBrush(state.activeToolId) && !unavailable)
    ring.style.display=visible?'block':'none'
    ring.style.left=`${event.clientX}px`;ring.style.top=`${event.clientY}px`
  }
  const confirmRepair = () => { if (!pendingRepair) return; dispatch(pendingRepair); setPendingRepair(null) }
  const cancelRepair = () => setPendingRepair(null)
  useEffect(() => {
    if (!enhancementRequest) return
    const request = enhancementRequest
    void perform(async () => {
      const signal = processingAbort.current?.signal
      if (request.kind === 'upscale') {
        const width = request.targetWidth ?? state.documentWidth * request.scale
        const height = request.targetHeight ?? state.documentHeight * request.scale
        const validateSize = (width: number, height: number) => {
          if (dimensionError(width, height) || width * height > 16_777_216) {
            throw new Error('放大后尺寸超出限制，请选择较小倍数或目标分辨率')
          }
        }
        validateSize(width, height)
        const document = await upscaleDocument(state, { width, height }, (image, layerWidth, layerHeight) => {
          validateSize(layerWidth, layerHeight)
          return resizePixels(image, layerWidth, layerHeight, request.interpolation)
        }, { signal })
        return {
          type: 'apply-document-upscale',
          document,
          revision: contentRevision(state),
          expectedGuides: state.guideSettings,
          artboardId: state.activeArtboardId,
        }
      }
      if (!selectedLayer || selectedLayer.children || selectedLayer.kind === 'group') throw new Error('请选择普通图层')
      const layerState = effectiveLayerState(state.layers, selectedLayer.id)
      if (!layerState.visible || layerState.locked) throw new Error('请选择可见且未锁定的图层')
      const sampled = layerScene()
      // The serializer adds the namespaced SVG declaration.
      sampled.removeAttribute('xmlns')
      const image = await rasterizeSvgPixels(sampled, signal)
      if (request.model === 'basic') {
        return { type: 'rasterize-layer', id: selectedLayer.id, source: imageToPng(removeBackground(image, 28)) }
      }
      if (image.width > 4096 || image.height > 4096 || image.width * image.height > 4_194_304) {
        throw new Error('图像超出本机分割服务的尺寸限制')
      }
      const result = await requestSegmentation({ endpoint: request.endpoint, model: request.model, image: imageToPng(image), target: 'subject', signal })
      if (result.candidates.length !== 1 || result.width !== image.width || result.height !== image.height) {
        throw new Error('分割服务未返回与图像匹配的单一主体蒙版')
      }
      return { type: 'rasterize-layer', id: selectedLayer.id, source: imageToPng(applySubjectAlpha(image, result.candidates[0].alpha)) }
    }, request.kind === 'cutout' ? '扣图完成' : undefined).finally(() => onEnhancementFinished?.(request))
  }, [enhancementRequest, onEnhancementFinished])
  const workspacePoint = (clientX: number, clientY: number): Point => {
    const board = artboardRef.current
    const bounds = board?.getBoundingClientRect()
    if (!bounds) return { x: 0, y: 0 }
    const angle = state.canvasRotation * Math.PI / 180
    const dx = clientX - bounds.left - bounds.width / 2, dy = clientY - bounds.top - bounds.height / 2
    const width = board?.offsetWidth ? board.offsetWidth * state.zoom / 100 : bounds.width || state.documentWidth
    const height = board?.offsetHeight ? board.offsetHeight * state.zoom / 100 : bounds.height || state.documentHeight
    const crop = state.cropRect ?? fullRect
    const x = ((Math.cos(angle) * dx + Math.sin(angle) * dy) / width + .5) * crop.width + crop.x
    const y = ((-Math.sin(angle) * dx + Math.cos(angle) * dy) / height + .5) * crop.height + crop.y
    return { x, y }
  }
  const transformPoint = (x: number, y: number) => {
    const point = workspacePoint(x, y)
    if (!outerInverse) return point
    const local = multiplyPoint(outerInverse, { x: point.x * documentWidth / 100, y: point.y * documentHeight / 100 })
    return { x: local.x * 100 / documentWidth, y: local.y * 100 / documentHeight }
  }
  const cancel = () => {
    setMovePreview(null); setSnapHits({}); processingAbort.current?.abort()
    setCopyPreview(undefined); setPixelMovePreview(undefined)
    const current = gesture.current
    if (current) {
      current.pixelDrag?.controller.abort()
      artboardRef.current?.releasePointerCapture?.(current.pointerId)
      if (current.pan || state.activeTool === 'pan') dispatch({ type: 'set-canvas-offset', x: current.offset.x, y: current.offset.y })
      if (state.activeTool === 'rotate') dispatch({ type: 'set-canvas-rotation', rotation: current.rotation })
    }
    const refine = refineGesture.current
    if (refine) artboardRef.current?.releasePointerCapture?.(refine.pointerId)
    refineGesture.current = null
    const text = textGesture.current
    if (text) artboardRef.current?.releasePointerCapture?.(text.pointerId)
    textGesture.current = null
    gesture.current = null
    setPreview(null); setStrokePreview(null); setShapePreview(null); setTextPreview(null); setTextEditingId(null); setTextObjectPreview(null); setMaskPreview(null); setTransform(null); setQuad(null); changePath(null)
    if (state.activeTool === 'transform') dispatch({type:'select-tool', tool:'select'})
  }
  const commitSelection = (selection: Selection) => { setPreview(null); dispatch({ type: 'commit-selection', selection }) }
  const selectionMode = (modifiers: { shiftKey: boolean; altKey: boolean }): SelectionMode => {
    if (!state.selectionVisible) return 'new'
    if (modifiers.shiftKey) return modifiers.altKey ? 'intersect' : 'add'
    return modifiers.altKey ? 'subtract' : state.selection.mode
  }
  const combineDraft = (previous: Selection | null, next: Selection, mode: SelectionMode) =>
    ({ ...combineSelection(previous, next, mode), mode: state.selection.mode, feather: state.selection.feather })
  const updatePath = (next: EditorPath) => {
    if (state.activeTool !== 'polygon-select' || !next.closed) { changePath(next); return }
    commitSelection(combineDraft(state.selectionVisible ? state.selection : null, pathSelection(next, state.selection), polygonMode.current))
    changePath(null)
  }
  const convertPath = (mask = false) => {
    const active = pathRef.current
    if (!active?.closed) return
    const selection = pathSelection(active, state.selection)
    if (mask) dispatch({ type: 'selection-to-mask', selection })
    else commitSelection(combineSelection(state.selectionVisible ? state.selection : null, selection, state.selection.mode))
    changePath(null)
  }
  const finishTransform = () => {
    setTransform(null)
    setSnapHits({})
    if (state.activeTool === 'transform') dispatch({type:'select-tool', tool:'select'})
  }
  const commitTransform = () => {
    if (!transform) return
    if (transform.kind === 'crop') {
      if (transform.rect.width < .2 || transform.rect.height < .2) return notice('裁剪范围太小')
      const error = dimensionError(Math.round(transform.rect.width * state.documentWidth / 100), Math.round(transform.rect.height * state.documentHeight / 100))
      if (error) return notice(error)
      dispatch({ type: 'commit-crop', rect: transform.rect })
    } else dispatch({ type: 'commit-layer-transform', layerId: state.selectedLayerId, transform })
    finishTransform()
  }
  const commitPerspective = () => void perform(async () => {
    if (!quad) throw new Error('请先指定透视范围')
    const area = workArea(layerScene(), quad)
    const image = await rasterizeSvg(area.svg), context = image.getContext('2d')
    if (!context) throw new Error('无法访问画布像素')
    const width = Math.max(1, Math.round(Math.max(Math.hypot((quad[1].x - quad[0].x) * state.documentWidth / 100, (quad[1].y - quad[0].y) * state.documentHeight / 100), Math.hypot((quad[2].x - quad[3].x) * state.documentWidth / 100, (quad[2].y - quad[3].y) * state.documentHeight / 100))))
    const height = Math.max(1, Math.round(Math.max(Math.hypot((quad[3].x - quad[0].x) * state.documentWidth / 100, (quad[3].y - quad[0].y) * state.documentHeight / 100), Math.hypot((quad[2].x - quad[1].x) * state.documentWidth / 100, (quad[2].y - quad[1].y) * state.documentHeight / 100))))
    const pixels = perspectiveWarp(context.getImageData(0, 0, image.width, image.height), width, height, quad.map(area.toPoint) as PerspectiveQuad)
    const out = document.createElement('canvas'); out.width = width; out.height = height
    const ctx = out.getContext('2d'); if (!ctx) throw new Error('无法创建裁剪结果')
    const data = ctx.createImageData(width, height); data.data.set(pixels.data); ctx.putImageData(data, 0, 0)
    return { type: 'rasterize-layer', id: state.selectedLayerId, source: out.toDataURL('image/png') }
  }, '透视已校正到当前图层，可撤销', () => setQuad(null))
  const selectionInteractive = state.activeToolGroup === 'selection'
  useEffect(() => {
    const onCancel = (event: Event) => {
      if (fillSession || pendingRepair) {
        event.preventDefault()
        setFillSession(null)
        cancelRepair()
        return
      }
      if (!processing.current && !gesture.current && !refineGesture.current && !pathRef.current && !transform && !quad) return
      event.preventDefault(); cancel()
    }
    const keyboard = (event: KeyboardEvent) => {
      if (document.querySelector('.result-stage') || inputTarget(event.target) || inputTarget(document.activeElement) || event.isComposing || event.defaultPrevented) return
      if (event.key === 'Escape') { onCancel(event); return }
      if (event.key === 'Enter') {
        if (document.querySelector('.tool-workspace-preview:not(:empty)')) return
        if (event.target instanceof Element && event.target.closest('button')) return
        if (quad) { event.preventDefault(); commitPerspective() }
        else if (transform) { event.preventDefault(); commitTransform() }
        else if (pathRef.current) { event.preventDefault(); updatePath(closePath(pathRef.current)) }
        return
      }
      if (busy || document.querySelector('[role="dialog"][aria-modal="true"]') || (state.activeTool !== 'move' && (!selectionInteractive || !state.selectionVisible)) || gesture.current || pathRef.current || event.ctrlKey || event.metaKey || event.altKey) return
      const directions: Record<string, Point> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } }
      const delta = directions[event.key]; if (!delta) return
      event.preventDefault()
      const amount = event.shiftKey ? 10 : 1
      if (state.activeTool === 'move') {
        const shift = { x: delta.x * amount * 100 / state.documentWidth, y: delta.y * amount * 100 / state.documentHeight }
        if (!state.selectionVisible) dispatch({ type: 'move-canvas-targets', targets: currentTargets(), delta: shift })
        else startPixelMove(null, state.selection.rect, shift)
        return
      }
      dispatch({ type: 'commit-selection', selection: moveSelection(state.selection, delta.x * amount * 100 / state.documentWidth, delta.y * amount * 100 / state.documentHeight) })
    }
    window.addEventListener(TOOL_CANCEL_EVENT, onCancel); window.addEventListener('keydown', keyboard)
    return () => { window.removeEventListener(TOOL_CANCEL_EVENT, onCancel); window.removeEventListener('keydown', keyboard) }
  })
  useEffect(() => {
    gesture.current?.pixelDrag?.controller.abort()
    setSelectionDragCursor(undefined)
    gesture.current = null; setMovePreview(null); setSnapHits({}); setPreview(null); setStrokePreview(null); setShapePreview(null); setMaskPreview(null)
    setCopyPreview(undefined); setPixelMovePreview(undefined)
    if (state.activeTool !== 'text') { textGesture.current = null; setTextPreview(null); setTextEditingId(null) }
    setTextObjectPreview(null)
  }, [state.activeTool])
  useEffect(() => {
    const current = gesture.current
    if (current?.pixelDrag || current?.selectionBorderDrag) cancel()
  }, [documentId, state.layers, state.selectedLayerId, state.selection, state.selectionVisible])
  useEffect(() => () => { gesture.current?.pixelDrag?.controller.abort() }, [])
  useEffect(() => {
    if (state.activeTool === 'pan' && transformOwner.current===state.selectedLayerId) return
    if (state.activeTool === 'transform' && transform?.kind==='transform' && transformOwner.current === state.selectedLayerId) return
    if (transform?.kind==='transform' && transformOwner.current===state.selectedLayerId && state.activeTool!=='transform' &&
        JSON.stringify(transform)!==JSON.stringify(selectedLayer?.transform ?? defaultTransform())) {
      dispatch({type:'commit-layer-transform',layerId:state.selectedLayerId,transform})
    }
    transformOwner.current=state.selectedLayerId
    if (!['lasso-select', 'polygon-select', 'bezier-select', 'pen'].includes(state.activeTool)) changePath(null)
    if (state.activeTool === 'transform'&&!selectedObjects(state).length) setTransform(state.layers.find((l) => l.id === state.selectedLayerId)?.transform ?? defaultTransform())
    else if (!gesture.current) setTransform(null)
    setQuad(state.activeTool === 'perspective-crop' ? fullQuad.map((p) => ({ ...p })) as PerspectiveQuad : null)
  }, [state.activeTool, state.selectedLayerId])
  useEffect(() => { setSelectedTextId(null) }, [documentId, state.activeTool])
  useEffect(() => {
    const ids = [...new Set(moveTargets.map(t => t.layerId))]
    if (ids.length !== state.selectedLayerIds.length || ids.some(id => !state.selectedLayerIds.includes(id))) { setMoveTargets([]); setSelectedTextId(null) }
  }, [state.selectedLayerIds])
  useEffect(() => {
    if (state.activeTool === 'dodge' || state.activeTool === 'burn') return () => cancel()
  }, [documentId, state.activeTool, state.selectedLayerId])
  useEffect(() => {
    let frame = 0
    const previous = previousDocumentSize.current
    let documentResized = previous.width !== state.documentWidth || previous.height !== state.documentHeight
    const fitIfNeeded = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        fitToViewport(documentResized)
        previousDocumentSize.current = { width: state.documentWidth, height: state.documentHeight }
        documentResized = false
      })
    }
    const canvas = artboardRef.current?.closest('.canvas-area')
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fitIfNeeded)
    if (canvas) observer?.observe(canvas)
    const fitRequested = () => fitToViewport(true)
    const composerResized = () => {
      if (!gesture.current && !viewportPan.current && !textGesture.current) fitIfNeeded()
    }
    window.addEventListener('draivio:composer-resized', composerResized)
    fitIfNeeded()
    window.addEventListener('resize', fitIfNeeded)
    window.addEventListener(CANVAS_FIT_EVENT, fitRequested)
    return () => { window.removeEventListener('draivio:composer-resized',composerResized); cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener('resize', fitIfNeeded); window.removeEventListener(CANVAS_FIT_EVENT, fitRequested) }
  }, [crop.height, crop.width, fitToViewport, state.documentHeight, state.documentWidth, state.guideSettings.rulersVisible, state.composerPlacement])
  const brushSettings = () => ({ size: option('size', 20) / sourcePixelScale, hardness: state.activeTool === 'pencil' ? 100 : state.activeTool === 'soft-brush' ? 0 : option('hardness', 80), opacity: option('opacity', 100), flow: option('flow', 100), smoothing: state.activeTool === 'pencil' ? 0 : option('smoothing', 15), color: state.brushColor, ...(state.activeTool === 'gradient-brush' ? {endColor: String(state.toolOptions.gradientEndColor ?? state.backgroundColor ?? '#ffffff')} : {}) })
  const refineBrushSelection = (from: Point, to: Point) => {
    const radiusX = refineBrushSize * 50 / state.documentWidth
    const radiusY = refineBrushSize * 50 / state.documentHeight
    const x = Math.max(0, Math.min(from.x, to.x) - radiusX)
    const y = Math.max(0, Math.min(from.y, to.y) - radiusY)
    const rect = { x, y, width: Math.min(100, Math.max(from.x, to.x) + radiusX) - x, height: Math.min(100, Math.max(from.y, to.y) + radiusY) - y }
    const angle = Math.atan2((to.y - from.y) * state.documentHeight, (to.x - from.x) * state.documentWidth)
    const points = [to, from].flatMap((center, end) => Array.from({ length: 9 }, (_, step) => {
      const theta = angle + (end - .5 + step / 8) * Math.PI
      return { x: center.x + Math.cos(theta) * radiusX, y: center.y + Math.sin(theta) * radiusY }
    }))
    const d = `M${points.map(point => `${point.x} ${point.y}`).join('L')}Z`
    return { ...createSelection('path', rect), path: { type: 'path' as const, points, d } }
  }
  const createTextObject = (point: Point, layout: 'point' | 'paragraph', rect?: { x: number; y: number; width: number; height: number }, layerId = state.selectedLayerId): CanvasTextObject => {
    const id = freshId()
    const fontSize = option('fontSize', 24) / (layerId === state.selectedLayerId ? sourcePixelScale : 1)
    const width = rect ? rect.width * state.documentWidth / 100 : Math.max(80, fontSize * 8)
    const height = rect ? rect.height * state.documentHeight / 100 : Math.max(32, fontSize * 1.5)
    return { id, layerId, x: rect?.x ?? point.x, y: rect?.y ?? point.y, text: '', layout, width, height, fontFamily: String(state.toolOptions.fontFamily ?? 'sans-serif'), fontSize, fontWeight: String(state.toolOptions.fontWeight ?? '400'), color: String(state.toolOptions.textColor ?? state.brushColor), align: state.toolOptions.textAlign as 'left' | 'center' | 'right' || 'left', lineHeight: 1.4, letterSpacing: 0 }
  }
  const paste = (read: typeof readCanvasClipboard = readCanvasClipboard, point?: Point, inPlace = false) => {
    if (busy || refineSelection || fillSession || pendingRepair || state.colorModel === 'cmyk') return
    setFillMenu(null)
    void perform(async () => {
      const signal = processingAbort.current!.signal
      const content = await (pendingClipboardCopy.current ?? read())
      signal.throwIfAborted()
      if (!content) throw new Error('剪贴板中没有可粘贴的文字或图片')
      if ('image' in content) {
        const action = await clipboardImageAction(content.image, state, signal)
        const last = clipboardPosition
        if (inPlace && last && action.type === 'import-image' && action.rasterBounds) {
          const [a,b] = await Promise.all([last.image,content.image].map(file => file.arrayBuffer().then(data => new Uint8Array(data))))
          let same = a.length === b.length && a.every((v,i)=>v===b[i])
          // Native clipboards may re-encode the same pixels as a different PNG.
          if (!same && typeof createImageBitmap === 'function') {
            const pixels = async (file: File) => {
              const bitmap = await createImageBitmap(file)
              try {
                const canvas = document.createElement('canvas')
                canvas.width=bitmap.width
                canvas.height=bitmap.height
                const ctx=canvas.getContext('2d')
                if (!ctx) return
                ctx.drawImage(bitmap,0,0)
                return ctx.getImageData(0,0,canvas.width,canvas.height)
              } finally { bitmap.close() }
            }
            const [left,right]=await Promise.all([last.image,content.image].map(pixels))
            same=!!left && !!right && left.width===right.width && left.height===right.height && left.data.every((v,i)=>v===right.data[i])
          }
          if (same) return {...action,rasterBounds:{...action.rasterBounds,x:last.x,y:last.y}}
        }
        return action
      }
      const alignment = state.toolOptions.textAlign
      const anchor = alignment === 'center' ? .5 : alignment === 'right' ? .9 : .1
      const position = point ?? { x: crop.x + crop.width * anchor, y: crop.y + crop.height * .1 }
      const object = createTextObject(position, 'point', undefined, freshId())
      return { type: 'create-text-layer', placement: 'top', object: { ...object, text: content.text.replace(/\r\n?/g, '\n') } }
    })
  }
  useEffect(() => {
    const canUseCanvasClipboard = (event: Event) => !event.defaultPrevented && !textEditingId
      && !isShortcutTextTarget(event.target) && !isShortcutTextTarget(document.activeElement)
      && !(event.target instanceof Element && event.target.closest('.ai-composer, [role="dialog"]'))
      && !document.activeElement?.closest('.ai-composer, [role="dialog"]')
      && !document.querySelector('.result-stage, [role="dialog"][aria-modal="true"]')
      && !refineSelection && !fillSession && !pendingRepair && state.colorModel !== 'cmyk'
    const onPaste = (event: ClipboardEvent) => {
      if (!canUseCanvasClipboard(event)) return
      if (isTauri()) {
        event.preventDefault()
        paste()
        return
      }
      const content = event.clipboardData ? clipboardEventContent(event.clipboardData) : null
      if (!content && !pendingClipboardCopy.current) return
      event.preventDefault()
      paste(async () => content)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (!canUseCanvasClipboard(event) || event.isComposing || event.keyCode === 229) return
      if (matchesShortcut(event,'copy') && state.selectionVisible && !window.getSelection()?.toString()) {
        event.preventDefault()
        if (!event.repeat && !busy && !gesture.current) copySelectionToClipboard()
      } else if (matchesShortcut(event,'paste') && (isTauri() || event.key.toLowerCase() !== 'v' || event.shiftKey || event.altKey || !(event.ctrlKey || event.metaKey))) {
        event.preventDefault()
        if (!event.repeat) paste()
      }
    }
    const command = (event: Event) => {
      const id = (event as CustomEvent<string>).detail
      if (busy || gesture.current || textEditingId || refineSelection || fillSession || pendingRepair) return
      if (state.colorModel==='cmyk' || state.rasterPreviewOnly) return notice('请先切换到可编辑的 RGB 文档')
      if (id === 'pasteInPlace' || id === 'paste') return paste(readCanvasClipboard, undefined, id === 'pasteInPlace')
      if (!state.selectionVisible) return notice('请先创建选区')
      if (id === 'copyLayer' || id === 'cutLayer') copySelection(id === 'cutLayer')
      else copySelectionToClipboard(id === 'copyMerged', id === 'cut')
    }
    const transparency = (event: Event) => {
      const id = (event as CustomEvent<string>).detail
      if (!effectiveLayerState(state.layers,id).visible) return notice('请先显示图层再载入透明度')
      void perform(async () => {
        const svg = scene()
        if (!svg) throw new Error('画布尚未就绪')
        const sampled = retouchScopeSvg(svg,state.layers,id,'current',layerSubtreeIds(state.layers,id),true)
        sampled.querySelectorAll(':scope > rect, [data-editor-overlay]').forEach(n=>n.remove())
        const area = workArea(sampled, [], 0, true)
        const image = await rasterizeSvgPixels(area.svg,processingAbort.current?.signal)
        const alpha = Uint8Array.from({length:image.width*image.height},(_,i)=>image.data[4*i+3])
        const selection = maskToSelection(alpha,image.width,image.height)
        if (!selection.rect.width) throw new Error('图层没有可选像素')
        if (selection.path.type==='raster' && alpha.some(v=>v>0 && v<255)) selection.path.alpha=Array.from(alpha)
        return {type:'commit-selection',selection:area.fromSelection(selection)}
      })
    }
    window.addEventListener('draivio:transparency',transparency)
    window.addEventListener('draivio:clipboard', command)
    window.addEventListener('paste', onPaste)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('draivio:transparency',transparency)
      window.removeEventListener('draivio:clipboard', command)
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  })
  const hitTextAt = (point: Point) => {
    const candidates = [...state.canvasTexts].reverse().filter((object) => effectiveLayerState(state.layers, object.layerId).visible && !effectiveLayerState(state.layers, object.layerId).locked)
    for (const object of candidates) {
      const layer = state.layers.find((item) => item.id === object.layerId)
      const local = documentPointToLayerLocal(state.layers, object.layerId, point, state.documentWidth, state.documentHeight)
      const layerWidth = layer?.contentWidth ?? state.documentWidth
      const layerHeight = layer?.contentHeight ?? state.documentHeight
      const rendered = readRenderedTextBounds(object.id)
      if (rendered && rendered.width > 0 && rendered.height > 0) {
        const x = object.x * layerWidth / 100, y = object.y * layerHeight / 100
        const dx = local.x * layerWidth / 100 - x, dy = local.y * layerHeight / 100 - y
        const radians = -(object.rotation ?? 0) * Math.PI / 180
        const px = x + (Math.cos(radians) * dx - Math.sin(radians) * dy) * (object.flipX ? -1 : 1)
        const py = y + (Math.sin(radians) * dx + Math.cos(radians) * dy) * (object.flipY ? -1 : 1)
        const padding = 4 / (state.zoom / 100)
        if (px >= rendered.x - padding && px <= rendered.x + rendered.width + padding &&
            py >= rendered.y - padding && py <= rendered.y + rendered.height + padding) return object
        continue
      }
      const lines = object.text.split('\n')
      const estimatedWidth = object.layout === 'paragraph' ? object.width ?? 160 : Math.max(24, ...lines.map((line) => Array.from(line).length * object.fontSize * .62 + Math.max(0, Array.from(line).length - 1) * (object.letterSpacing ?? 0)))
      const estimatedHeight = object.layout === 'paragraph' ? object.height ?? object.fontSize * (object.lineHeight ?? 1.4) : Math.max(object.fontSize * (object.lineHeight ?? 1.4), lines.length * object.fontSize * (object.lineHeight ?? 1.4))
      const width = estimatedWidth / layerWidth * 100, height = estimatedHeight / layerHeight * 100
      const paddingX = Math.max(.8, width * .04), paddingY = Math.max(.8, height * .1)
      if (local.x >= object.x - paddingX && local.x <= object.x + width + paddingX && local.y >= object.y - paddingY && local.y <= object.y + height + paddingY) return object
    }
    return undefined
  }
  const constrainedMovement = (g: Gesture, event: React.PointerEvent<HTMLElement>) => {
    const point = workspacePoint(event.clientX, event.clientY)
    const delta = { x: point.x - g.start.x, y: point.y - g.start.y }
    if (event.shiftKey) {
      const x = delta.x * state.documentWidth, y = delta.y * state.documentHeight
      if (Math.min(Math.abs(x), Math.abs(y)) > Math.max(Math.abs(x), Math.abs(y)) * Math.tan(Math.PI / 8)) {
        const size = (Math.abs(x) + Math.abs(y)) / 2
        return { axis: 'diagonal', delta: { x: Math.sign(x) * size / state.documentWidth, y: Math.sign(y) * size / state.documentHeight } }
      }
    }
    const axis = event.shiftKey ? Math.abs(delta.x * state.documentWidth) >= Math.abs(delta.y * state.documentHeight) ? 'x' : 'y' : null
    if (axis === 'x') delta.y = 0
    if (axis === 'y') delta.x = 0
    return { axis, delta }
  }
  const movementDelta = (g: Gesture, event: React.PointerEvent<HTMLElement>): Point => {
    const { axis, delta } = constrainedMovement(g, event)
    if (axis === 'diagonal') {
      setSnapHits({})
      return delta
    }
    const r = g.moveBounds!
    const proposed = { x: (r.x + delta.x) * state.documentWidth / 100, y: (r.y + delta.y) * state.documentHeight / 100, width: r.width * state.documentWidth / 100, height: r.height * state.documentHeight / 100 }
    const snapped = snapBounds(g.snapIndex!, proposed, { zoomPercent: state.zoom, mode: 'move', altKey: event.altKey, enabled: state.guideSettings.snapEnabled, previous: g.snapHits })
    if (axis) delete snapped.hits[axis === 'x' ? 'y' : 'x']
    g.snapHits = snapped.hits; setSnapHits(snapped.hits)
    return { x: delta.x + (axis === 'y' ? 0 : snapped.rect.x - proposed.x) / state.documentWidth * 100, y: delta.y + (axis === 'x' ? 0 : snapped.rect.y - proposed.y) / state.documentHeight * 100 }
  }
  const translatedCopy = ({ source, bounds }: SelectionCopy, delta: Point) => ({
    source, bounds: { ...bounds, x: bounds.x + delta.x, y: bounds.y + delta.y },
  })
  const showPixelMove = (drag: PixelDrag) => {
    if ('copy' in drag) {
      setCopyPreview(drag.snapshot && (drag.delta.x || drag.delta.y) ? translatedCopy(drag.snapshot, drag.delta) : undefined)
      return
    }
    const x = drag.offset.x + drag.delta.x, y = drag.offset.y + drag.delta.y
    setPixelMovePreview(drag.preview && drag.liftedBounds && (drag.delta.x || drag.delta.y) ? {
      layerId: drag.layerId, bakedPaint:drag.bakedPaint, ...drag.preview, bounds: drag.bounds, liftedBounds: drag.liftedBounds,
      x, y, returnSource: !x && !y ? drag.origin.source : undefined,
    } : undefined)
  }
  const rasterSourceSvg = (layer: NonNullable<typeof selectedLayer>) => {
    const raster = Array.from(scene()?.querySelectorAll('[data-layer-raster]') ?? [])
      .find(node => node.getAttribute('data-layer-raster') === layer.id)
    if (!raster?.firstElementChild) throw new Error('图层像素尚未就绪')
    const width = layer.contentWidth ?? state.documentWidth
    const height = layer.contentHeight ?? state.documentHeight
    const bounds = layer.rasterBounds ?? { x: 0, y: 0, width, height }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`)
    for (const child of raster.children) {
      const source = child.cloneNode(true) as Element
      source.removeAttribute('filter')
      svg.append(source)
    }
    return svg
  }
  // Use only the local raster and paint group. Parent opacity, masks, filters
  // and transforms stay live and are applied exactly once by CanvasScene.
  const paintedSurface = (layer: NonNullable<typeof selectedLayer>) => {
    if (!layerPaintStrokes(state,layer.id).length) return
    if (mixedSelection) return
    const raster = Array.from(scene()?.querySelectorAll('[data-layer-raster]') ?? [])
      .find(node=>node.getAttribute('data-layer-raster')===layer.id)
    const group = raster?.closest('g[data-layer]')
    if (!group || group.getAttribute('data-layer')!==layer.id) throw new Error('笔迹尚未就绪，请稍后重试')
    const bounds = paintedBounds(state,layer)
    const width = layer.contentWidth ?? state.documentWidth
    const height = layer.contentHeight ?? state.documentHeight
    const box = bounds ?? { x:0,y:0,width,height }
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox', [box.x,box.y,box.width,box.height].join(' '))
    const content = group.cloneNode(true) as Element
    content.querySelectorAll('[data-layer-raster] > [filter]').forEach(item=>item.removeAttribute('filter'))
    svg.append(content)
    return {svg,bounds}
  }
  const selectionRemoval = async () => {
    const layer = selectedLayer
    const problem = deleteSelectionUnavailable(state, layer)
    if (problem || !layer) throw new Error(problem ?? '请选择像素图层')
    const floating = state.floatingSelection
    if (floating?.layerId === layer.id) {
      return { type: 'delete-selection-pixels' as const, id: layer.id, source: floating.remaining }
    }
    if (mixedSelection && layerPaintStrokes(state,layer.id).length) {
      throw new Error('当前图层同时包含笔迹和可编辑对象，请先分层或栅格化后再删除选区。')
    }
    const paint = paintedSurface(layer)
    const source = layer.source
    if (!source && !paint) throw new Error('请先将文字或形状与笔迹分层')
    const signal = processingAbort.current?.signal
    const image = !paint && source && source !== 'fixture'
      ? await decodePixels(source)
      : await rasterizeSvgPixels(paint?.svg ?? rasterSourceSvg(layer), signal)
    signal?.throwIfAborted()
    const region = rasterFrameRect(paint ? {...layer,sourceOffset:undefined,rasterBounds:paint.bounds} : layer, state.documentWidth, state.documentHeight,
      source === 'fixture' ? undefined : image.width / image.height)
    const selection = selectionInLayer(state, state.selection)
    const width = (layer.contentWidth ?? state.documentWidth) * region.width / 100
    const height = (layer.contentHeight ?? state.documentHeight) * region.height / 100
    const pixelRatio = Math.sqrt(image.width / width * image.height / height)
    const remaining = clearSelectedPixels(image, {
      ...selection,
      feather: selection.feather * pixelRatio / sourcePixelScale,
      path: { type: 'affine', source: selection.path, matrix: [
        100 / region.width, 0, 0, 100 / region.height,
        -region.x * 100 / region.width, -region.y * 100 / region.height,
      ] },
    })
    return { type: 'delete-selection-pixels' as const, id: layer.id, source: imageToPng(remaining), bakedPaint:!!paint, rasterBounds:paint?.bounds }
  }
  const deleteSelection = () => {
    if (busy || gesture.current || refineSelection || fillSession || pendingRepair) return
    const problem = deleteSelectionUnavailable(state, selectedLayer)
    if (problem) return notice(problem)
    const floating = state.floatingSelection
    if (floating && floating.layerId === state.selectedLayerId && !deleteSelectionUnavailable(state, selectedLayer)) {
      dispatch({type:'delete-selection-pixels', id:floating.layerId, source:floating.remaining})
      return
    }
    void perform(selectionRemoval)
  }
  useEffect(() => {
    window.addEventListener(DELETE_SELECTION_EVENT, deleteSelection)
    return () => window.removeEventListener(DELETE_SELECTION_EVENT, deleteSelection)
  })
  const finishPixelMove = (g: Gesture) => {
    if (g.pixelDrag) {
      const drag = g.pixelDrag
      if (g.snapHits) setSnapHits({})
      const { x, y } = drag.delta
      const selection = g.selection
      if ((!x && !y) || !selection || documentId !== drag.documentId || state.layers !== drag.basis.layers ||
          state.selectedLayerId !== drag.layerId || state.selection !== drag.basis.selection || !state.selectionVisible) {
        drag.controller.abort()
        setCopyPreview(undefined); setPixelMovePreview(undefined)
        setPreview(null)
        return
      }
      void perform(async () => {
        const signal = processingAbort.current?.signal
        const abort = () => drag.controller.abort()
        signal?.addEventListener('abort', abort, { once: true })
        try {
          if ('copy' in drag) {
            const snapshot = await drag.copy
            if (snapshot instanceof Error) throw snapshot
            const { source, bounds } = translatedCopy(snapshot, drag.delta)
            return { type: 'import-image', id: freshId(), name: '选区副本', clearSelection: true, source, rasterBounds: bounds }
          }
          const parts = await drag.parts
          if (parts instanceof Error) throw parts
          // Move the same lifted pixels from their original cutout on each drag.
          const offset = { x: drag.offset.x + x, y: drag.offset.y + y }
          const original = drag.originalBounds
          let rasterBounds = original
          let source = drag.origin.source
          if (offset.x || offset.y) {
            const moved = shiftSelectedPixels(parts, offset.x, offset.y)
            if (original || moved.x || moved.y || moved.image.width !== parts.remaining.width || moved.image.height !== parts.remaining.height) {
              rasterBounds = { x: (original?.x ?? 0) + moved.x, y: (original?.y ?? 0) + moved.y, width: moved.image.width, height: moved.image.height }
            }
            source = await encodeMovePng(moved.image)
          }
          const preview = drag.preview ?? await (drag.encoding ?? encodeMoveParts(parts))
          signal?.throwIfAborted()
          const floatingSelection = { layerId: drag.layerId, origin: drag.origin, originalBounds: original, ...preview, extent: parts.extent, offset }
          splitCache.current = { floating: floatingSelection, parts }
          return { type: 'move-selection-pixels', id: drag.layerId, selection, rasterBounds, source, floatingSelection, bakedPaint:drag.bakedPaint }
        } finally {
          signal?.removeEventListener('abort', abort)
        }
      }).finally(() => { setCopyPreview(undefined); setPixelMovePreview(undefined); setPreview(null) })
      return
    }
  }
  const startPixelMove = (event: React.PointerEvent<HTMLElement> | null, start: Point, shift?: Point) => {
    const layer = selectedLayer
    if (!layer || state.rasterPreviewOnly || effectiveLayerState(state.layers, layer.id).locked || !effectiveLayerState(state.layers, layer.id).visible) {
      return notice('请选择可见且未锁定的像素图层')
    }
    const problem = deleteSelectionUnavailable(state,layer)
    if (problem) return notice(problem)
    if (event?.altKey) {
      // Read the unmodified scene once. The preview and final layer use the same document-space pixels.
      const controller = new AbortController()
      const copy = selectionPixels(controller.signal).then(async ({ image, rasterBounds }) => {
        controller.signal.throwIfAborted()
        return { source: await encodeMovePng(image), bounds: rasterBounds }
      }).catch(error => error instanceof Error ? error : new Error('无法复制选区像素'))
      const drag: PixelDrag = { layerId: layer.id, documentId, basis: state, controller, delta: { x: 0, y: 0 }, copy }
      gesture.current = { pointerId: event.pointerId, start, client: { x: event.clientX, y: event.clientY },
        previous: state.selection, offset: state.canvasOffset, points: [], rotation: state.canvasRotation, pixelDrag: drag }
      artboardRef.current?.setPointerCapture?.(event.pointerId)
      void copy.then(snapshot => {
        if (gesture.current?.pixelDrag !== drag || snapshot instanceof Error) return
        drag.snapshot = snapshot
        showPixelMove(drag)
      })
      return
    }
    let paint: ReturnType<typeof paintedSurface>
    try { paint = paintedSurface(layer) }
    catch (error) { return notice(error instanceof Error ? error.message : '笔迹尚未就绪') }
    if (!layer.source && !paint) return notice('请先将文字或形状与笔迹分层')
    const floating = state.floatingSelection?.layerId === layer.id ? state.floatingSelection : undefined
    const width = layer.contentWidth ?? state.documentWidth
    const height = layer.contentHeight ?? state.documentHeight
    const originalBounds = floating ? floating.originalBounds : paint ? paint.bounds : layer.rasterBounds
    const bounds = originalBounds ?? { x: 0, y: 0, width, height }
    const selection = selectionInLayer(state, state.selection)
    const offset = (paint ? undefined : layer.sourceOffset) ?? { x: 0, y: 0 }
    const sourceSelection: Selection = {
      ...selection,
      feather: selection.feather / sourcePixelScale,
      path: { type: 'affine', source: selection.path, matrix: [
        width / bounds.width, 0, 0, height / bounds.height,
        -(offset.x * width + bounds.x * 100) / bounds.width,
        -(offset.y * height + bounds.y * 100) / bounds.height,
      ] },
    }
    const controller = new AbortController()
    const parts = async () => {
      if (!floating) {
        const image = await rasterizeSvgPixels(paint?.svg ?? rasterSourceSvg(layer), controller.signal)
        if (paint) drag.origin.source = await encodeMovePng(image)
        controller.signal.throwIfAborted()
        return prepareSelectedPixels(image,sourceSelection,controller.signal)
      }
      if (splitCache.current?.floating === floating) return splitCache.current.parts
      const [remaining, lifted] = await Promise.all([decodePixels(floating.remaining), decodePixels(floating.lifted)])
      controller.signal.throwIfAborted()
      return { remaining, lifted, extent: floating.extent }
    }
    const liftedBounds = ({ left, top, right, bottom }: FloatingSelection['extent']) =>
      ({ x: bounds.x + left, y: bounds.y + top, width: right - left, height: bottom - top })
    const drag: PixelDrag & MoveDrag = {
      layerId: layer.id, documentId, basis: state, controller, delta: { x: 0, y: 0 },
      bounds, originalBounds, offset: floating?.offset ?? { x: 0, y: 0 },
      bakedPaint: !!paint, origin: floating?.origin ?? { source: layer.source ?? '', selection: state.selection },
      liftedBounds: floating && liftedBounds(floating.extent),
      preview: floating && { remaining: floating.remaining, lifted: floating.lifted },
      parts: parts().catch(error => error instanceof Error ? error : new Error('无法读取选区像素')),
    }
    if (!event && shift) {
      const selection = moveSelection(state.selection, shift.x, shift.y)
      const a = localPoint(start), b = localPoint(selection.rect)
      drag.delta = { x: Math.round((b.x-a.x)*width/100), y: Math.round((b.y-a.y)*height/100) }
      return finishPixelMove({ pointerId: -1, start, client: start, previous: state.selection, selection, offset, points: [], rotation: 0, pixelDrag: drag })
    }
    if (!event) return
    gesture.current = { pointerId: event.pointerId, start, client: { x: event.clientX, y: event.clientY },
      previous: state.selection, offset: state.canvasOffset, points: [], rotation: state.canvasRotation, pixelDrag: drag }
    artboardRef.current?.setPointerCapture?.(event.pointerId)
    void drag.parts.then(async parts => {
      if (gesture.current?.pixelDrag !== drag || parts instanceof Error || drag.preview) return
      drag.liftedBounds = liftedBounds(parts.extent)
      drag.encoding = encodeMoveParts(parts)
      drag.preview = await drag.encoding
      if (gesture.current?.pixelDrag === drag) showPixelMove(drag)
    }).catch(() => { /* Commit reports encoding errors through perform. */ })
  }
  const selectionHit = (event: React.PointerEvent<HTMLElement>, point: Point) => {
    if (!state.selectionVisible || refineSelection || pathRef.current) return null
    if (state.activeTool !== 'move' && (!selectionInteractive || selectionMode(event) !== 'new')) return null
    // Sampling tools act on click, including when resampling inside a selection.
    if (state.activeTool === 'magic-wand' || state.activeTool === 'subject-select') return null
    return selectionDragHit(state.selection, point, state.documentWidth * state.zoom / 100, state.documentHeight * state.zoom / 100)
  }
  const startSelectionDrag = (event: React.PointerEvent<HTMLElement>, point: Point) => {
    const hit = selectionHit(event, point)
    if (!hit) return false
    event.preventDefault()
    if (state.activeTool === 'move' && hit === 'content') startPixelMove(event, point)
    else {
      gesture.current = {
        pointerId: event.pointerId, start: point, client: { x: event.clientX, y: event.clientY },
        previous: state.selection, selectionBorderDrag: true, offset: state.canvasOffset, points: [], rotation: state.canvasRotation,
      }
      artboardRef.current?.setPointerCapture?.(event.pointerId)
    }
    return true
  }
  const update = (event: React.PointerEvent<HTMLElement>) => {
    const refine = refineGesture.current
    if (refine) {
      if (refine.pointerId !== event.pointerId) return
      const point = workspacePoint(event.clientX, event.clientY)
      const mode = event.shiftKey ? (refineBrushMode === 'add' ? 'subtract' : 'add') : refineBrushMode ?? refine.mode
      if (point.x === refine.point.x && point.y === refine.point.y && mode === refine.mode) return
      if (mode !== refine.mode) {
        refine.base = refine.selection
        refine.mode = mode
        refine.segments = []
      }
      let segment: Selection = refineBrushSelection(refine.point, point)
      refine.point = point
      // Merge equally sized groups so long strokes keep logarithmic expression depth.
      let level = 0
      while (refine.segments[level]) {
        segment = combineSelection(refine.segments[level]!, segment, 'add')
        refine.segments[level++] = undefined
      }
      refine.segments[level] = segment
      const stroke = refine.segments.reduce<Selection | null>((result, entry) => entry ? combineSelection(result, entry, 'add') : result, null)
      if (!stroke) return
      refine.selection = { ...combineSelection(refine.base, stroke, mode), feather: refine.base.feather }
      onRefineSelectionChange?.(refine.selection)
      return
    }
    const text = textGesture.current
    if (text) {
      if (text.pointerId !== event.pointerId) return
      const point = workspacePoint(event.clientX, event.clientY)
      const delta = { x: point.x - text.start.x, y: point.y - text.start.y }
      if (Math.abs(delta.x) + Math.abs(delta.y) > .5) text.moved = true
      if (text.moved) {
        const rect = drawSelectionRect(text.start, point, { bounded: false })
        setTextPreview({ ...text.object, layout: 'paragraph', x: rect.x, y: rect.y, width: rect.width * state.documentWidth / 100, height: Math.max(20, rect.height * state.documentHeight / 100) })
      }
      return
    }
    const g = gesture.current; if (!g || g.pointerId !== event.pointerId) return
    if (g.selectionBorderDrag && g.previous) {
      const point = workspacePoint(event.clientX, event.clientY)
      const moved = moveSelection(g.previous, point.x - g.start.x, point.y - g.start.y)
      g.selection = moved.rect.x !== g.previous.rect.x || moved.rect.y !== g.previous.rect.y ? moved : undefined
      setPreview(g.selection ?? null)
      return
    }
    if (g.pixelDrag && g.previous) {
      const drag = g.pixelDrag
      const { delta } = constrainedMovement(g, event)
      const selection = moveSelection(g.previous, delta.x, delta.y)
      if ('copy' in drag) {
        const x = Math.round((selection.rect.x - g.previous.rect.x) * state.documentWidth / 100)
        const y = Math.round((selection.rect.y - g.previous.rect.y) * state.documentHeight / 100)
        drag.delta = { x, y }
        g.selection = moveSelection(g.previous, x * 100 / state.documentWidth, y * 100 / state.documentHeight)
        setPreview(x || y ? g.selection : null)
        showPixelMove(drag)
        return
      }
      const origin = localPoint(g.previous.rect), destination = localPoint(selection.rect)
      drag.delta = {
        x: Math.round((destination.x - origin.x) * (selectedLayer?.contentWidth ?? state.documentWidth) / 100),
        y: Math.round((destination.y - origin.y) * (selectedLayer?.contentHeight ?? state.documentHeight) / 100),
      }
      const { rect: initialRect, path: initialPath } = drag.origin.selection
      const scale = state.zoom / 100
      const correction = {
        x: (initialRect.x - selection.rect.x) * state.documentWidth / 100,
        y: (initialRect.y - selection.rect.y) * state.documentHeight / 100,
      }
      const screenDistance = Math.hypot(correction.x, correction.y) * scale
      const threshold = SNAP_THRESHOLD_PX + (g.snapHits ? SNAP_HYSTERESIS_PX : 0)
      if (state.guideSettings.snapEnabled && !event.altKey && (drag.offset.x || drag.offset.y) &&
          (delta.x || delta.y) && screenDistance <= threshold) {
        drag.delta = { x: -drag.offset.x, y: -drag.offset.y }
        const marker = { source: 'object' as const, targetId: 'selection-origin', anchor: 'start' as const }
        g.snapHits = {
          x: { ...marker, position: initialRect.x * state.documentWidth / 100, correction: correction.x, screenDistance: Math.abs(correction.x) * scale },
          y: { ...marker, position: initialRect.y * state.documentHeight / 100, correction: correction.y, screenDistance: Math.abs(correction.y) * scale },
        }
        setSnapHits(g.snapHits)
      } else if (g.snapHits) {
        g.snapHits = undefined
        setSnapHits({})
      }
      const matrix = layerWorldPixelMatrix(drag.basis.layers, drag.layerId, state.documentWidth, state.documentHeight)
      const { x, y } = drag.delta
      g.selection = x === -drag.offset.x && y === -drag.offset.y
        ? { ...g.previous, rect: initialRect, path: initialPath }
        : moveSelection(g.previous, (matrix[0] * x + matrix[2] * y) * 100 / state.documentWidth,
          (matrix[1] * x + matrix[3] * y) * 100 / state.documentHeight)
      setPreview(x || y ? g.selection : null)
      showPixelMove(drag)
      return
    }
    const tool = state.activeTool
    const documentPoint = workspacePoint(event.clientX, event.clientY)
    const point = isLayerTool(tool) && !['healing', 'remove-object', 'patch', 'clone-stamp', 'smudge'].includes(tool) ? localPoint(documentPoint) : documentPoint
    if (g.pan || tool === 'pan' || tool === 'rotate') autoFit.current = false
    const delta = { x: point.x - g.start.x, y: point.y - g.start.y }
    if (delta.x || delta.y) g.points.push(point)
    if (g.pan || tool === 'pan') dispatch({ type: 'set-canvas-offset', x: g.offset.x + event.clientX - g.client.x, y: g.offset.y + event.clientY - g.client.y })
    else if (tool === 'rotate') dispatch({ type: 'set-canvas-rotation', rotation: g.rotation + event.clientX - g.client.x })
    else if (g.moveTargets) {
      const moved = Math.hypot(event.clientX - g.client.x, event.clientY - g.client.y) >= 3
      const next = moved ? movementDelta(g, event) : { x: 0, y: 0 }
      setMovePreview({ targets: g.moveTargets, delta: next })
    }
    else if (g.stroke) {
      const input = pointerInput(event)
      const brushPoint = { ...point, ...input }
      g.stroke = tool === 'brush-line' ? { ...g.stroke, points: [g.stroke.points[0], brushPoint] } : appendBrushPoint(g.stroke, brushPoint)
      g.points.push(point)
      if (tool === 'mask' || tool === 'mask-quick') setMaskPreview({ ...(state.layerMasks[state.selectedLayerId] ?? { strokes: [], inverted: false, applied: false }), applied: false, strokes: [...(state.layerMasks[state.selectedLayerId]?.strokes ?? []), g.stroke] })
      else if (tool !== 'dodge' && tool !== 'burn') setStrokePreview(g.stroke)
    } else if (tool === 'mask-gradient') setMaskPreview({ strokes: [], inverted: false, applied: false, gradient: { from: g.start, to: point } })
    else if (tool === 'lasso-select' && pathRef.current) changePath(addAnchor(pathRef.current, point))
    else if ((tool === 'bezier-select' || tool === 'pen') && pathRef.current && g.pathIndex !== undefined) {
      let next = moveControl(pathRef.current, g.pathIndex, 'out', point)
      next = moveControl(next, g.pathIndex, 'in', { x: 2 * g.start.x - point.x, y: 2 * g.start.y - point.y }); changePath(next)
    } else if (g.shape) {
      g.shape = { ...g.shape, rect: drawSelectionRect(g.start, point, { ratio: event.shiftKey ? 1 : null, fromCenter: event.altKey, bounded: false, artboardRatio: g.shape.kind === 'gradient' ? (selectedLayer?.contentWidth ?? state.documentWidth) / (selectedLayer?.contentHeight ?? state.documentHeight) : state.documentWidth / state.documentHeight }), from: g.start, to: point }; setShapePreview(g.shape)
    } else if (tool === 'subject-select' && state.toolOptions.subjectSelectionModel === 'sam2' && !g.pan) {
      const box = drawSelectionRect(g.start, documentPoint, { bounded: false })
      setPreview(box.width > 0 && box.height > 0 ? createSelection('rectangle', box, state.selection) : null)
    } else if (['selection', 'rectangle-select', 'ellipse-select', 'crop'].includes(tool)) {
      if (reposition.current && g.points.length>=2) {
        const last = g.points[g.points.length-2]
        g.start = { x:g.start.x+point.x-last.x, y:g.start.y+point.y-last.y }
      }
      const ratio = tool === 'crop' ? String(state.toolOptions.cropRatio ?? 'free').split(':').map(Number) : null
      const fixed = ratio && ratio[0] && ratio[1] ? ratio[0] / ratio[1] : tool === 'crop' ? null : state.selection.fixedRatio
      const modifiers = g.selectionModifiers
      const shiftUsedForMode = g.previous && modifiers?.shiftKey
      const altUsedForMode = g.previous && modifiers?.altKey
      const rect = drawSelectionRect(g.start, point, { fromCenter: event.altKey && !altUsedForMode, ratio: event.shiftKey && !shiftUsedForMode ? 1 : fixed, artboardRatio: state.documentWidth / state.documentHeight, bounded: false })
      if (tool === 'crop') setTransform({ ...defaultTransform(), kind: 'crop', rect })
      else {
        if (rect.width <= 0 || rect.height <= 0) { g.selection = undefined; setPreview(null); return }
        g.selection = combineDraft(g.previous, createSelection(tool === 'ellipse-select' ? 'ellipse' : 'rectangle', rect, state.selection), selectionMode(modifiers ?? event))
        setPreview(g.selection)
      }
    }
  }
  const currentTargets = () => validMoveTargets(state, moveTargets.length ? moveTargets : state.selectedLayerIds.map(layerTarget))
  const pickTarget = (point: Point) => {
    if (state.toolOptions.autoSelect === false) return currentTargets()[0]
    const hit = hitMoveTarget(state, point, sourceHit, { includeLocked: true })
    if (!hit || state.toolOptions.moveScope !== 'group') return hit
    let parent = layerParentId(state.layers, hit.layerId)
    if (!parent) return hit
    while (layerParentId(state.layers, parent)) parent = layerParentId(state.layers, parent)!
    return layerTarget(parent)
  }
  const startObjectMove = (event: React.PointerEvent<HTMLElement>, documentPoint: Point, hit: MoveTarget) => {
    if (effectiveLayerState(state.layers, hit.layerId).locked) return
    const targets = state.toolOptions.autoSelect === false && !event.shiftKey
      ? currentTargets() : chooseMoveTargets(state, moveTargets, hit, event.shiftKey)
    setMoveTargets(targets)
    setSelectedTextId(targets.length === 1 && targets[0].kind === 'text' ? targets[0].id : null)

    // Shift-click toggles selection; dragging begins only on a still-selected target.
    if (!targets.length || event.shiftKey) return
    const bounds = moveTargetBounds(state, targets)
    if (!bounds) return
    gesture.current = { pointerId: event.pointerId, start: documentPoint, client: { x: event.clientX, y: event.clientY }, previous: state.selectionVisible ? state.selection : null, offset: { ...state.canvasOffset }, points: [documentPoint], rotation: state.canvasRotation, duplicate: event.altKey, moveTargets: targets, moveBounds: bounds, snapIndex: moveSnapIndex(state, targets) }
    artboardRef.current?.setPointerCapture?.(event.pointerId)
  }
  const down = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button === 1 && !busy && !viewportPan.current && !gesture.current && !refineGesture.current && !textGesture.current) {
      startPan(event, canvasMenuAnchor.current ?? event.currentTarget)
      return
    }
    if (busy || viewportPan.current || gesture.current || textGesture.current || (event.button !== 0 && event.button !== undefined)) return
    const tool = state.activeTool
    if(tool==='transform'&&selectedObjects(state).length)return
    if (refineSelection) {
      if (!refineBrushMode || !onRefineSelectionChange || refineGesture.current) return
      const point = workspacePoint(event.clientX, event.clientY)
      const mode = event.shiftKey ? (refineBrushMode === 'add' ? 'subtract' : 'add') : refineBrushMode
      const segment = refineBrushSelection(point, point)
      const next = { ...combineSelection(refineSelection, segment, mode), feather: refineSelection.feather }
      refineGesture.current = { pointerId: event.pointerId, base: refineSelection, selection: next, point, mode, segments: [segment] }
      onRefineSelectionChange(next)
      artboardRef.current?.setPointerCapture?.(event.pointerId)
      return
    }
    if (unavailable) return notice(unavailable)
    if (event.target instanceof Element && event.target.closest('.object-handle')) return
    if (event.target instanceof Element && event.target.closest('.perspective-handle,.path-point,.selection-handle')) return
    if (event.target instanceof Element && event.target.closest('.selection-overlay') && !['select', 'move', 'fill'].includes(tool) && state.activeToolGroup !== 'selection') return
    if (!isShortcutTextTarget(event.target)) {
      event.preventDefault()
      canvasMenuAnchor.current?.focus({ preventScroll: true })
    }
    if ((selectionInteractive || tool === 'move') && startSelectionDrag(event, workspacePoint(event.clientX, event.clientY))) return
    const documentPoint = workspacePoint(event.clientX, event.clientY)
    if ((tool === 'dodge' || tool === 'burn') && (!selectedLayer || !effectiveLayerState(state.layers, selectedLayer.id).visible || effectiveLayerState(state.layers, selectedLayer.id).locked)) return notice('目标图层不可见或已锁定，未写入色调笔触')
    if (tool === 'text') {
      const hit = hitTextAt(documentPoint)
      if (hit) {
        setSelectedTextId(hit.id)
        setMoveTargets([{ kind: 'text', id: hit.id, layerId: hit.layerId }])
        setTextEditingId(hit.id)
        return
      }
      setMoveTargets([])
      const object = createTextObject(documentPoint, 'point')
      textGesture.current = { pointerId: event.pointerId, start: documentPoint, object, moved: false }
      setTextPreview(object)
      artboardRef.current?.setPointerCapture?.(event.pointerId)
      return
    }
    const point = isLayerTool(tool) && !['healing', 'remove-object', 'patch', 'clone-stamp', 'smudge'].includes(tool) ? localPoint(documentPoint) : documentPoint
    if (tool === 'zoom') { zoom(state.zoom * (event.altKey ? .8 : 1.25)); return }
    if (tool === 'picker' || (event.altKey && ['brush','pencil','soft-brush','brush-line','gradient-brush'].includes(tool))) {
      const svg = scene()
      if (svg) void perform(async () => {
        const area = workArea(svg, [documentPoint])
        const point = area.toPoint(documentPoint)
        return { type: 'set-brush-color', color: await sampleCanvasColor(area.svg, point.x, point.y) }
      })
      return
    }
    if (tool === 'magic-wand') {
      const mode = selectionMode(event)
      const composite = state.toolOptions.magicSampleAll === true
      void perform(async () => {
        const svg = scene()
        if (!svg || (!composite && !selectedLayer)) throw new Error('请选择要取样的图层')
        const sampled = composite ? svg.cloneNode(true) as SVGSVGElement : retouchScopeSvg(svg, state.layers, state.selectedLayerId, 'current', layerSubtreeIds(state.layers, state.selectedLayerId), true)
        sampled.removeAttribute('xmlns')
        if (!composite) for (const child of Array.from(sampled.children)) if (child.localName === 'rect') child.remove()
        const area = workArea(sampled, [documentPoint])
        const next = await contiguousMagicSelection(area.svg, area.toPoint(documentPoint), option('tolerance', 32), state.toolOptions.magicContiguous !== false, processingAbort.current?.signal)
        return { type: 'commit-selection', selection: combineDraft(state.selectionVisible ? state.selection : null, area.fromSelection(next), mode) }
      }, undefined, () => setPreview(null))
      return
    }
    if ((tool === 'subject-select' && state.toolOptions.subjectSelectionModel !== 'sam2') || tool === 'mask-subject') {
      const service = canvasCloudServices().selectSubject
      void perform(async () => {
        if (!selectedLayer || selectedLayer.children || selectedLayer.kind === 'group') throw new Error('请选择普通图层')
        const sampled = layerScene()
        if (service) {
          const selection = await service(serializeSvg(sampled).source)
          return { type: tool === 'mask-subject' ? 'selection-to-mask' : 'commit-selection', selection }
        }
        const layerState = effectiveLayerState(state.layers, selectedLayer.id)
        if (!layerState.visible || layerState.locked) throw new Error('请选择可见且未锁定的图层')
        if (state.documentWidth > 4096 || state.documentHeight > 4096 || state.documentWidth * state.documentHeight > 4_194_304) {
          throw new Error('图像超出本机分割的尺寸限制')
        }
        sampled.removeAttribute('xmlns')
        const signal = processingAbort.current?.signal
        const image = await rasterizeSvgPixels(sampled, signal)
        const selection = await selectSubjectWithSharedModel(imageToPng(image), signal)
        return { type: tool === 'mask-subject' ? 'selection-to-mask' : 'commit-selection', selection }
      })
      return
    }
    if (tool === 'background-eraser') {
      void perform(async () => {
        if (!selectedLayer?.source || selectedLayer.sourceOffset || selectedLayer.transform || selectedLayer.groupId || selectedLayer.rasterRef || selectedLayer.smartObject || selectedLayer.rawSource || selectedLayer.highPrecision || selectedLayer.documentSpace)
          throw new Error('背景橡皮擦需要普通像素图层，请先栅格化')
        const area = rasterWorkArea(rasterSourceSvg(selectedLayer), selectedLayer.contentWidth ?? state.documentWidth, selectedLayer.contentHeight ?? state.documentHeight, [documentPoint], 0, selectedLayer.rasterBounds)
        const image = await rasterizeSvgPixels(area.svg, processingAbort.current?.signal)
        const after = limitToSelection(image, eraseFloodPixels(image, area.toPoint(documentPoint), option('tolerance', 32)), area)
        if (!after.data.some((value, i) => value !== image.data[i])) throw new Error('当前选区内没有可擦除的像素')
        return { type: 'paint-layer', id: selectedLayer.id, rasterBounds: area.bounds, source: imageToPng(after) }
      })
      return
    }
    if ((tool === 'clone-stamp' || tool === 'patch') && event.altKey) { cloneSource.current = documentPoint; cloneAlignmentOrigin.current = null; notice('已设置仿制源，拖动画布开始仿制'); return }
    if (tool === 'clone-stamp' && !cloneSource.current) return notice('请先按住 Alt 点击画布设置仿制源')
    if (tool === 'fill') {
      const reason = toolUnavailableReason(state)
      if (reason) return notice(reason)
      if (state.selectionVisible) {
        if (!selectionContains(state.selection.path, documentPoint)) return notice('点击位置不在当前选区内')
        dispatch(solidFillAction(state.brushColor, option('opacity', 100)))
        return
      }
      const shape = fillShapeAt(state, documentPoint)
      if (shape) {
        dispatch({ type:'update-shape', shape:{...shape, color:state.brushColor, strokeColor:shape.strokeColor??shape.color, fillEnabled:true} })
        return
      }
      void perform(async () => {
        const svg = scene()
        if (!svg) throw new Error('画布尚未就绪')
        const ids = state.toolOptions.fillSampleScope === 'all' ? state.layers.filter(l=>effectiveLayerState(state.layers,l.id).visible).map(l=>l.id) : [state.selectedLayerId]
        const sampled = retouchScopeSvg(svg,state.layers,state.selectedLayerId,'current',ids)
        // The document background is not paint on a sampled layer.
        Array.from(sampled.children).filter(node=>node.tagName.toLowerCase()==='rect').forEach(node=>node.remove())
        const area = workArea(sampled, [documentPoint])
        const image = await rasterizeSvgPixels(area.svg, processingAbort.current?.signal)
        const region = area.fromSelection(bucketSelection(image, area.toPoint(documentPoint), option('fillTolerance',32), state.toolOptions.fillContiguous !== false))
        if (!region.rect.width || !region.rect.height) throw new Error('点击区域没有可填充内容')
        return { type:'add-shape', shape:{ id:freshId(), layerId:state.selectedLayerId, kind:'fill', rect:fullRect, color:state.brushColor, opacity:option('opacity',100), strokeWidth:0, selection:selectionInLayer(state,region) } }
      }, '已填充点击区域，可撤销')
      return
    }
    if (tool === 'select' || tool === 'move') {
      const hit = pickTarget(documentPoint)
      if (!hit) {
        setMoveTargets([]); setSelectedTextId(null); dispatch({ type: 'select-layers', ids: [] })
        gesture.current = { pointerId: event.pointerId, start: documentPoint, client: { x: event.clientX, y: event.clientY }, previous: state.selectionVisible ? state.selection : null, offset: { ...state.canvasOffset }, points: [documentPoint], rotation: state.canvasRotation, pan: true }
        artboardRef.current?.setPointerCapture?.(event.pointerId)
        return
      }
      startObjectMove(event, documentPoint, hit)
      return
    }
    const g: Gesture = { pointerId: event.pointerId, start: point, client: { x: event.clientX, y: event.clientY }, previous: state.selectionVisible ? state.selection : null, offset: { ...state.canvasOffset }, points: [point], rotation: state.canvasRotation }
    if (state.activeToolGroup === 'selection') g.selectionModifiers = { shiftKey: event.shiftKey, altKey: event.altKey }
    if (state.activeToolGroup === 'brush' || ['eraser', 'mask', 'mask-quick', 'healing', 'remove-object', 'clone-stamp', 'patch', 'dodge', 'burn'].includes(tool)) {
      g.stroke = createBrushStroke(freshId(), tool === 'eraser' ? 'erase' : tool === 'mask' || tool === 'mask-quick' || tool === 'healing' ? 'mask' : 'paint', state.selectedLayerId, { ...point, ...pointerInput(event) }, { ...brushSettings(), ...(['healing', 'remove-object', 'patch', 'clone-stamp', 'smudge', 'dodge', 'burn'].includes(tool) ? { size: option('size', 20) } : {}), ...(['dodge', 'burn'].includes(tool) ? { smoothing: 0 } : {}) })
      const last = state.brushAnchor
      if (event.shiftKey && last?.layerId === state.selectedLayerId && last.mode === g.stroke.mode && ['brush','pencil','soft-brush','eraser'].includes(tool)) g.stroke.points.unshift(last.point)
      if (state.selectionVisible && ['brush', 'gradient-brush', 'pencil', 'soft-brush', 'brush-line', 'eraser'].includes(tool)) {
        g.stroke.selection = { ...selectionInLayer(state, state.selection), feather: state.selection.feather / sourcePixelScale }
      }
      if (tool === 'mask' || tool === 'mask-quick') setMaskPreview({ ...(state.layerMasks[state.selectedLayerId] ?? { strokes: [], inverted: false, applied: false }), applied: false, strokes: [...(state.layerMasks[state.selectedLayerId]?.strokes ?? []), g.stroke] })
      else if (tool !== 'dodge' && tool !== 'burn') setStrokePreview(g.stroke)
    }
    if (tool === 'lasso-select') changePath(addAnchor({ kind: 'freehand', anchors: [], closed: false }, point))
    if (['polygon-select', 'bezier-select', 'pen'].includes(tool)) {
      const previous = pathRef.current?.closed ? null : pathRef.current
      if (tool === 'polygon-select' && !previous) polygonMode.current = selectionMode(event)
      const last = previous?.anchors.at(-1)
      if (tool === 'polygon-select' && last?.x === point.x && last.y === point.y) return
      const next = addAnchor(previous ?? { kind: tool === 'polygon-select' ? 'polygon' : 'bezier', anchors: [], closed: false }, point)
      changePath(next); g.pathIndex = next.anchors.length - 1
    }
    if (['shape', 'shape-ellipse', 'shape-line', 'shape-arrow', 'gradient-fill'].includes(tool)) {
      const gradient = tool === 'gradient-fill'
      if (unavailable || state.rasterPreviewOnly) return notice(unavailable ?? '当前文档为只读预览')
      g.shape = { id: freshId(), layerId: gradient ? state.selectedLayerId : freshId(), kind: tool === 'shape-ellipse' ? 'ellipse' : tool === 'shape-line' ? 'line' : tool === 'shape-arrow' ? 'arrow' : tool === 'gradient-fill' ? 'gradient' : 'rectangle', rect: { ...point, width: 0, height: 0 }, color: state.brushColor, opacity: option('opacity', 100), endColor: String(state.toolOptions.gradientEndColor ?? state.backgroundColor ?? '#ffffff'), strokeWidth: option('shapeStrokeWidth', 3) / (gradient ? sourcePixelScale : 1), strokeColor:String(state.toolOptions.shapeStrokeColor??state.brushColor), fillEnabled:state.toolOptions.shapeFillEnabled!==false, cornerRadii:tool==='shape'?[0,1,2,3].map(()=>option('shapeCornerRadius',0)) as [number,number,number,number]:undefined, selection: state.selectionVisible && tool === 'gradient-fill' ? localSelection(state.selection) : undefined }
    }
    gesture.current = g; artboardRef.current?.setPointerCapture?.(event.pointerId)
  }
  const up = (event: React.PointerEvent<HTMLElement>) => {
    const text = textGesture.current
    if (text) {
      if (text.pointerId !== event.pointerId) return
      const point = workspacePoint(event.clientX, event.clientY)
      const delta = { x: point.x - text.start.x, y: point.y - text.start.y }
      const moved = text.moved || Math.abs(delta.x) + Math.abs(delta.y) > .5
      const rect = drawSelectionRect(text.start, point, { bounded: false })
      const object = moved ? { ...text.object, layout: 'paragraph' as const, x: rect.x, y: rect.y, width: Math.max(20, rect.width * state.documentWidth / 100), height: Math.max(20, rect.height * state.documentHeight / 100) } : text.object
      textGesture.current = null
      artboardRef.current?.releasePointerCapture?.(event.pointerId)
      setTextPreview(object)
      setSelectedTextId(object.id)
      setTextEditingId(object.id)
      return
    }
    if (refineGesture.current) {
      if (refineGesture.current.pointerId !== event.pointerId) return
      update(event)
      refineGesture.current = null
      artboardRef.current?.releasePointerCapture?.(event.pointerId)
      return
    }
    const g = gesture.current; if (!g || g.pointerId !== event.pointerId) return
    update(event); gesture.current = null; artboardRef.current?.releasePointerCapture?.(event.pointerId)
    if (g.selectionBorderDrag) {
      if (g.selection && g.previous === state.selection && state.selectionVisible) commitSelection(g.selection)
      else setPreview(null)
      return
    }
    if (g.pixelDrag) return finishPixelMove(g)
    if (state.activeTool === 'rotate' && Math.hypot(event.clientX - g.client.x, event.clientY - g.client.y) < 6) {
      dispatch({ type: 'set-canvas-rotation', rotation: g.rotation + 15 })
      notice('画布已顺时针旋转 15°')
    }
    if (!g.pan && state.activeTool === 'subject-select' && state.toolOptions.subjectSelectionModel === 'sam2') {
      setPreview(null)
      const point = workspacePoint(event.clientX, event.clientY)
      const start = workspacePoint(g.client.x, g.client.y)
      const box = drawSelectionRect(start, point, { bounded: false })
      const useBox = Math.hypot(event.clientX - g.client.x, event.clientY - g.client.y) >= 4 && box.width > 0 && box.height > 0
      void perform(async () => {
        if (!selectedLayer || selectedLayer.children || selectedLayer.kind === 'group' || !effectiveLayerState(state.layers, selectedLayer.id).visible) {
          throw new Error('请选择可见的普通图层')
        }
        if (state.documentWidth > 4096 || state.documentHeight > 4096 || state.documentWidth * state.documentHeight > 4_194_304) {
          throw new Error('图像超出本机分割的尺寸限制')
        }
        const targets = useBox ? [box, { x: box.x + box.width, y: box.y + box.height }] : [point]
        const area = workArea(layerScene(), targets)
        area.svg.removeAttribute('xmlns')
        const prompt = targets.map(area.toPoint).flatMap(({ x, y }) => [x / 100, y / 100])
        const signal = processingAbort.current?.signal
        const image = await rasterizeSvgPixels(area.svg, signal)
        const next = await selectObjectWithSam2(imageToPng(image), prompt, signal)
        return { type: 'commit-selection', selection: combineDraft(g.previous, area.fromSelection(next), selectionMode(g.selectionModifiers ?? event)) }
      })
      return
    }
    if (g.selection && (g.points.length > 1 || g.selection.rect.width > 0)) commitSelection(g.selection)
    else setPreview(null)
    const tool = state.activeTool
    if (g.stroke) {
      if (tool === 'mask' || tool === 'mask-quick') dispatch({ type: 'commit-mask', mask: { ...(state.layerMasks[state.selectedLayerId] ?? { strokes: [], inverted: false, applied: false }), applied: false, strokes: [...(state.layerMasks[state.selectedLayerId]?.strokes ?? []), g.stroke] } })
      else if (tool === 'remove-object') {
        setStrokePreview(null); void launchContentFill({points:g.points,size:g.stroke.size})
      } else if (tool === 'dodge' || tool === 'burn') {
        const stroke = g.stroke
        void perform(async () => {
          const ids = tonalSourceIds(state.layers, state.selectedLayerId)
          const svg = scene(); if (!svg) throw new Error('画布尚未就绪')
          // Keep the real ancestor geometry/visibility; explicit content IDs
          // prune unrelated siblings without turning the target's groups off.
          const area = workArea(retouchScopeSvg(svg, state.layers, state.selectedLayerId, 'current', ids), stroke.points, stroke.size / 2)
          const image = await rasterizeSvgPixels(area.svg, processingAbort.current?.signal)
          const mask = state.selectionVisible ? rasterizeSelectionMask(area.toSelection(state.selection), image.width, image.height) : undefined
          const result = tonalBrushPixels(image, stroke.points.map(area.toPoint), { mode: tool, range: String(state.toolOptions.tonalRange ?? 'midtones') as TonalRange, exposure: option('exposure', 20), size: stroke.size, hardness: stroke.hardness, flow: option('flow', 30), protectTones: state.toolOptions.protectTones !== false, signal: processingAbort.current?.signal }, mask)
          if (!repairCoveragePath(image, result)) throw new Error('此笔触未改变像素，请检查作用范围、曝光量或透明区')
          const parentId = retouchParentId(state.layers, state.selectedLayerId, 'current')
          return { type: 'add-repair-layer', baseLayerId: state.selectedLayerId, baseUndoLength: state.undoStack.length, name: tool === 'dodge' ? '减淡 · 局部曝光' : '加深 · 局部曝光', rasterBounds: area.bounds, preserveSourceAlpha: true, rootPlacement: !parentId, placementParentId: parentId, source: imageToPng(repairDeltaPixels(image, result)), repairCoverage: repairCoveragePath(image, result, area.bounds), repairSourceIds: ids }
        }, '局部曝光已加入独立层，可调不透明度、蒙版或撤销', undefined, true)
      } else if (tool === 'healing') {
        const region = pathSelection({ kind: 'freehand', anchors: g.points, closed: true })
        void perform(async () => {
          const service = canvasCloudServices().heal
          const scope = String(state.toolOptions.sampleScope ?? 'current') as SampleScope
          const area = workArea(layerScene(scope), g.points)
          const svg = area.svg
          const image = await rasterizeSvgPixels(svg, processingAbort.current?.signal)
          if (service) {
            try {
              const source = await service(serializeSvg(svg).source, area.toSelection(region))
              const resultSvg = svg.cloneNode(false) as SVGSVGElement
              const resultImage = document.createElementNS('http://www.w3.org/2000/svg', 'image')
              resultImage.setAttribute('href', source); resultImage.setAttribute('x', String(area.bounds?.x ?? 0)); resultImage.setAttribute('y', String(area.bounds?.y ?? 0)); resultImage.setAttribute('width', String(image.width)); resultImage.setAttribute('height', String(image.height)); resultSvg.append(resultImage)
              const result = await rasterizeSvgPixels(resultSvg, processingAbort.current?.signal)
              return { type: 'add-repair-layer', baseLayerId: state.selectedLayerId, baseUndoLength: state.undoStack.length, name: '修复结果', ...repairOutput(image, result, area) }
            } catch (error) { throw new Error(`远程修复服务失败：${error instanceof Error ? error.message : '网络不可用'}；未写入文档`) }
          }
          const healed = healPixels(image, g.points.map(area.toPoint), { size: g.stroke!.size, opacity: g.stroke!.opacity, signal: processingAbort.current?.signal })
          return { type: 'add-repair-layer', baseLayerId: state.selectedLayerId, baseUndoLength: state.undoStack.length, name: '修复结果', ...repairOutput(image, healed, area) }
        }, '修复完成，已写入当前图层，可撤销')
      } else if (tool === 'patch') void perform(async () => {
        if (!cloneSource.current) throw new Error('请先按住 Alt 点击画布设置修补源')
        if (!state.selectionVisible || state.selection.rect.width <= 0 || state.selection.rect.height <= 0) throw new Error('请先创建目标选区，再拖动修补工具')
        const drag = g.points.length > 1 ? g.points.at(-1)! : cloneSource.current!
        const destination = { ...state.selection.rect, x: state.selection.rect.x + (drag.x - g.points[0].x), y: state.selection.rect.y + (drag.y - g.points[0].y) }
        const source = { ...destination, x: cloneSource.current!.x - destination.width / 2, y: cloneSource.current!.y - destination.height / 2 }
        const points = [source, destination, ...[source, destination].map(r => ({ x: r.x + r.width, y: r.y + r.height }))]
        const area = workArea(layerScene(String(state.toolOptions.sampleScope ?? 'current') as SampleScope), points)
        const image = await rasterizeSvgPixels(area.svg, processingAbort.current?.signal)
        const mapRect = (r: typeof source) => area.toSelection(createSelection('rectangle', r)).rect
        return { type: 'add-repair-layer', baseLayerId: state.selectedLayerId, baseUndoLength: state.undoStack.length, name: '修补结果', ...repairOutput(image, patchPixels(image, mapRect(source), mapRect(destination), option('feather', 12), processingAbort.current?.signal), area) }
      }, '修补完成，可撤销')
      else if (tool === 'clone-stamp' || tool === 'smudge') void perform(async () => {
        if (tool === 'clone-stamp' && !cloneAlignmentOrigin.current) cloneAlignmentOrigin.current = g.points[0]
        const source = tool === 'clone-stamp' ? cloneSource.current : null
        const origin = cloneAlignmentOrigin.current
        const aligned = Boolean(state.toolOptions.cloneAligned ?? true)
        const sampledPoints = source ? g.points.map(point => ({
          x: point.x + source.x - (aligned ? origin! : g.points[0]).x,
          y: point.y + source.y - (aligned ? origin! : g.points[0]).y,
        })) : []
        const area = workArea(layerScene(String(state.toolOptions.sampleScope ?? 'current') as SampleScope), [...g.points, ...sampledPoints, ...(source ? [source] : [])], g.stroke!.size / 2)
        const image = await rasterizeSvgPixels(area.svg, processingAbort.current?.signal)
        const points = g.points.map(area.toPoint)
        const result = source ? clonePixels(image, points, area.toPoint(source), g.stroke!.size, { opacity: g.stroke!.opacity, hardness: g.stroke!.hardness, aligned, alignmentOrigin: origin ? area.toPoint(origin) : undefined }) : smudgePixels(image, points, g.stroke!.size, g.stroke!.opacity)
        return { type: 'add-repair-layer', baseLayerId: state.selectedLayerId, baseUndoLength: state.undoStack.length, name: tool === 'clone-stamp' ? '仿制修复结果' : '涂抹修复结果', ...repairOutput(image, result, area) }
      })
      else if (selectedLayer?.source && selectedLayer.source !== 'fixture' && !selectedLayer.rasterRef && !selectedLayer.smartObject && !selectedLayer.highPrecision && !selectedLayer.rawSource && !selectedLayer.transform &&
          !selectedLayer.sourceOffset && !selectedLayer.groupId && !selectedLayer.documentSpace &&
          !state.brushStrokes.some(item => item.layerId === selectedLayer.id) &&
          !state.canvasShapes.some(item => item.layerId === selectedLayer.id) &&
          !state.canvasTexts.some(item => item.layerId === selectedLayer.id) &&
          ['brush', 'gradient-brush', 'pencil', 'soft-brush', 'brush-line', 'eraser'].includes(tool)) {
        const stroke = g.stroke
        void perform(async () => {
          const raster = rasterSourceSvg(selectedLayer!)
          const area = rasterWorkArea(raster, selectedLayer!.contentWidth ?? state.documentWidth, selectedLayer!.contentHeight ?? state.documentHeight, stroke.points, stroke.size / 2, selectedLayer!.rasterBounds)
          const image = await rasterizeSvgPixels(area.svg, processingAbort.current?.signal)
          const mask = stroke.selection ? rasterizeSelectionMask(area.toSelection(stroke.selection), image.width, image.height) : undefined
          const mappedStroke = { ...stroke, points: stroke.points.map(point => ({ ...point, ...area.toPoint(point) })) }
          const painted = paintBrushStroke(image, mappedStroke, mask)
          if (!painted.data.some((value, index) => value !== image.data[index])) throw new Error('笔触未改变像素，请检查选区和笔触位置')
          const brushAnchor = { layerId: stroke.layerId, mode: stroke.mode, point: stroke.points[stroke.points.length - 1] }
          return { type: 'paint-layer', id: state.selectedLayerId, rasterBounds: area.bounds, source: imageToPng(painted), brushAnchor }
        }, tool === 'eraser' ? '已擦除当前图层像素，可撤销' : '已绘制到当前图层像素，可撤销')
      } else dispatch({ type: 'commit-brush-stroke', stroke: g.stroke })
      setStrokePreview(null); setMaskPreview(null)
    }
    if (tool === 'mask-gradient') { dispatch({ type: 'commit-mask', mask: { strokes: [], inverted: false, applied: false, gradient: { from: g.start, to: localPoint(workspacePoint(event.clientX, event.clientY)) } } }); setMaskPreview(null) }
    if (tool === 'lasso-select' && pathRef.current) {
      const closed = closePath(pathRef.current)
      if (closed.closed) commitSelection(combineDraft(g.previous, pathSelection(closed, state.selection), selectionMode(g.selectionModifiers ?? event)))
      changePath(null)
    }
    if (g.shape) {
      setShapePreview(null)
      if (g.shape.rect.width > .1 || g.shape.rect.height > .1) {
        if (g.shape.kind === 'gradient') dispatch({ type: 'add-shape', shape: { ...g.shape, rect: fullRect } })
        else dispatch({ type: 'create-shape-layer', shape: g.shape })
      }
    }
    if (g.moveTargets) {
      const moved = Math.hypot(event.clientX - g.client.x, event.clientY - g.client.y) >= 3
      if (moved) dispatch({ type: 'move-canvas-targets', targets: g.moveTargets, duplicate: g.duplicate, delta: movementDelta(g, event) })
      setMovePreview(null); setSnapHits({})
    }
  }
  const stopViewportPan = (canvas: HTMLElement, pointerId: number) => {
    if (viewportPan.current?.pointerId !== pointerId) return
    viewportPan.current = null
    setViewportPanning(false)
    if (canvas.hasPointerCapture?.(pointerId)) canvas.releasePointerCapture(pointerId)
  }
  const isViewportBackground = ({ target, currentTarget }: React.SyntheticEvent<HTMLElement>) =>
    target === currentTarget ||
    (target instanceof HTMLElement && target.parentElement === currentTarget && target.matches('.canvas-grid'))
  const startViewportPan = (event: React.PointerEvent<HTMLElement>) => {
    const { currentTarget, pointerId, button, clientX, clientY } = event
    if (!isViewportBackground(event) || busy || viewportPan.current || gesture.current || refineGesture.current || textGesture.current || (button !== 0 && button !== 1)) return
    currentTarget.focus({ preventScroll: true })
    if (button === 0 && (refineSelection || !['select', 'move', 'pan'].includes(state.activeTool))) {
      down(event)
      return
    }
    if (button === 0 && (selectionInteractive || state.activeTool === 'move') && startSelectionDrag(event, workspacePoint(clientX, clientY))) return

    // Off-artboard artwork has no DOM hit surface. Pick document content before starting a background pan.
    if (button === 0 && state.activeTool !== 'pan') {
      const point = workspacePoint(clientX, clientY)
      const hit = pickTarget(point)
      if (hit) {
        event.preventDefault()
        startObjectMove(event, point, hit)
        return
      }
    }

    startPan(event, currentTarget)
  }
  const startPan = (event: React.PointerEvent<HTMLElement>, canvas: HTMLElement) => {
    const { pointerId, clientX, clientY } = event
    viewportPan.current = { pointerId, client: { x: clientX, y: clientY }, offset: { ...state.canvasOffset } }
    setViewportPanning(true)
    event.preventDefault()
    canvas.setPointerCapture?.(pointerId)
  }
  const moveViewportPan = (event: React.PointerEvent<HTMLElement>) => {
    const pan = viewportPan.current
    if (!pan) {
      if (isViewportBackground(event)) moveToolPointer(event)
      return
    }
    if (pan.pointerId !== event.pointerId) return
    event.preventDefault()
    const x = pan.offset.x + event.clientX - pan.client.x
    const y = pan.offset.y + event.clientY - pan.client.y
    if (x === state.canvasOffset.x && y === state.canvasOffset.y) return
    autoFit.current = false
    dispatch({ type: 'set-canvas-offset', x, y })
  }
  const endViewportPan = (event: React.PointerEvent<HTMLElement>) => stopViewportPan(event.currentTarget, event.pointerId)
  const moveToolPointer = (event: React.PointerEvent<HTMLElement>) => {
    showBrushRing(event)
    if (!gesture.current && !busy && state.selectionVisible && (selectionInteractive || state.activeTool === 'move')) {
      const hit = selectionHit(event, workspacePoint(event.clientX, event.clientY))
      setSelectionDragCursor(hit === 'border' ? 'grab' : hit === 'content' ? 'move' : undefined)
    }
    update(event)
  }
  const hideToolCursor = () => {
    setSelectionDragCursor(undefined)
    if (brushRingRef.current) brushRingRef.current.style.display = 'none'
  }
  const closeDrawingPath = () => {
    if (pathRef.current) updatePath(closePath(pathRef.current))
  }
  const minimizeFloatingComposer = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || state.composerPlacement !== 'floating' || state.composerMinimized) return
    const target = event.target
    if (!(target instanceof Element) || !event.currentTarget.contains(target)) return
    if (target.closest('.ai-composer, .zoom-control, .result-stage, [role="dialog"]')) return
    dispatch({ type: 'set-composer-minimized', minimized: true })
  }
  const [brushMenu,setBrushMenu]=useState<Point|null>(null)
  const brushAnchor=useRef<HTMLSpanElement>(null)
  useEffect(()=>setBrushMenu(null),[state.activeTool,documentId])
  const openCanvasMenu = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as Element
    if (target.closest('input,textarea,select,[contenteditable="true"],[role="textbox"],button,[role="menu"],.ai-composer')
      && !target.closest('.selection-overlay')) {
      closeSelectionMenu()
      return
    }
    if (busy || refineSelection) return
    event.preventDefault()
    event.stopPropagation()
    if (['brush','soft-brush','eraser','pencil','gradient-brush','brush-line'].includes(state.activeTool)) {
      setBrushMenu({x:event.clientX,y:event.clientY})
      return
    }
    const point = workspacePoint(event.clientX, event.clientY)
    const hit = ['select', 'move'].includes(state.activeTool)
      ? hitMoveTarget(state, point, sourceHit, { includeLocked: true }) : undefined
    setFillMenu({ x: event.clientX, y: event.clientY, hitLayerId: hit?.layerId === state.selectedLayerId ? undefined : hit?.layerId })
  }
  return <section ref={canvasMenuAnchor} data-canvas-context-menu onPointerDownCapture={minimizeFloatingComposer} onPointerDown={startViewportPan} onPointerMove={moveViewportPan} onPointerUp={event => {
    endViewportPan(event)
    if (isViewportBackground(event)) up(event)
  }} onPointerCancel={event => {
    endViewportPan(event)
    if (isViewportBackground(event) && [gesture.current, refineGesture.current, textGesture.current].some(active => active?.pointerId === event.pointerId)) cancel()
  }} onPointerLeave={hideToolCursor} onDoubleClick={event => {
    if (isViewportBackground(event)) closeDrawingPath()
  }} onLostPointerCapture={event => { if (event.target === event.currentTarget) endViewportPan(event) }} data-viewport-panning={isViewportPanning} tabIndex={-1} onContextMenu={openCanvasMenu} className="canvas-area" aria-label="主画布" aria-busy={busy} onTouchStart={(event) => { if (event.touches.length === 2) { if (viewportPan.current) stopViewportPan(event.currentTarget, viewportPan.current.pointerId); cancel(); pinchStart.current = { distance: distance(event.touches), zoom: state.zoom } } }} onTouchMove={(event) => { if (pinchStart.current && event.touches.length === 2) { event.preventDefault(); zoom(pinchStart.current.zoom * distance(event.touches) / pinchStart.current.distance) } }} onTouchEnd={() => { pinchStart.current = null }} onTouchCancel={() => { pinchStart.current = null }}>
    {brushMenu && createPortal(<>
      <span ref={brushAnchor} style={{position:'fixed',left:brushMenu.x,top:brushMenu.y,pointerEvents:'none'}}/>
      <AnchoredWindow anchor={brushAnchor} title="画笔参数" width={260} dismissOnOutside onClose={()=>setBrushMenu(null)}>
        <NumericScrubber label="大小" value={option('size',20)} min={1} max={500} unit="px" onChange={size=>dispatch({type:'set-tool-options',options:{size}})}/>
        <NumericScrubber label="硬度" value={option('hardness',80)} min={0} max={100} unit="%" onChange={hardness=>dispatch({type:'set-tool-options',options:{hardness}})}/>
      </AnchoredWindow>
    </>,document.body)}
    {fillMenu ? <CanvasSelectionMenu anchor={canvasMenuAnchor.current} x={fillMenu.x} y={fillMenu.y} onClose={closeSelectionMenu} onContentFill={()=>void launchContentFill()} hitLayerId={fillMenu.hitLayerId} onCopySelection={() => copySelection()} onCopyToClipboard={() => copySelectionToClipboard()} onPaste={() => paste(readCanvasClipboard, workspacePoint(fillMenu.x, fillMenu.y))} onRefine={onOpenSelectionRefine}/> : null}
    <SemanticSelectionWorkspace />
    {fillSession ? <ContentFillWorkspace key={`${fillSession.documentId}-${fillSession.revision}`} image={fillSession.image} source={fillSession.source} initialTarget={fillSession.target} onConfirm={confirmContentFill} onCancel={()=>setFillSession(null)}/> : null}
    {!busy && (refineSelection ? !!refineBrushMode : isRoundBrush(state.activeToolId) && !unavailable) ? createPortal(<div ref={brushRingRef} className="brush-cursor-ring" style={{width:Math.max(1,(refineSelection ? refineBrushSize : option('size',20))*state.zoom/100),height:Math.max(1,(refineSelection ? refineBrushSize : option('size',20))*state.zoom/100)}}/>,document.body):null}
    <div className="canvas-grid" style={{ cursor: ['select', 'move', 'pan'].includes(state.activeTool) ? selectionDragCursor ?? 'grab' : cursor }} />
    {state.guideSettings.rulersVisible ? <RulerOverlay offset={state.canvasOffset} anchorRef={artboardRef} width={state.documentWidth} height={state.documentHeight} zoom={state.zoom} toPoint={(x, y) => workspacePoint(x, y)} onCreate={(axis, position) => dispatch({ type: 'update-guide-settings', action: { type: 'add', guide: { id: freshId(), axis, position, locked: false } } })} /> : null}
    <div ref={artboardRef} className="artboard" data-active-tool={state.activeTool} style={{ width: state.documentWidth * crop.width / 100, maxWidth: 'none', flexShrink: 0, aspectRatio: `${state.documentWidth * crop.width}/${state.documentHeight * crop.height}`, transform: `translate(${state.canvasOffset.x}px,${state.canvasOffset.y}px) scale(${state.zoom / 100}) rotate(${state.canvasRotation}deg)` }} onPointerDown={down} onPointerMove={moveToolPointer} onPointerUp={up} onPointerCancel={cancel} onDoubleClick={closeDrawingPath}>
      <div className="canvas-crop-window"><div className="canvas-document" style={{ width: `${10000 / crop.width}%`, height: `${10000 / crop.height}%`, left: `${-crop.x / crop.width * 100}%`, top: `${-crop.y / crop.height * 100}%` }}>
        {filterPreview ? <div hidden><CanvasSceneView state={state} serializationOnly /></div> : null}
        <CanvasSceneView copyPreview={copyPreview} pixelMovePreview={pixelMovePreview} renderStatusTarget={canvasMenuAnchor} filterPreview={!!filterPreview} curveDraftBase={curveDraft ? { layerId: curveDraft.layerId, adjustments: { ...neutralAdjustments, ...state.layers.find(layer=>layer.id === curveDraft.layerId)?.adjustments } } : undefined} state={filterSceneState} strokePreview={strokePreview} shapePreview={shapePreview} maskPreview={maskPreview} editingTextId={textEditingId} textObjectPreview={textObjectPreview} transformPreview={movingLayerId ? { layerId: movingLayerId, draft: sceneState.layers.find(l => l.id === movingLayerId)!.transform ?? defaultTransform() } : transform?.kind === 'transform' ? { layerId: state.selectedLayerId, draft: transform } : null} />
        <GenerationCanvasProgress zoom={state.zoom} />
        <div className="artboard-label-overlay" data-artboard-overlay="true" data-editor-overlay="true" style={{position:'absolute',inset:0,border:'1px dashed #7c8cff',pointerEvents:'none'}}><span style={{position:'absolute',left:8,bottom:'100%',color:'#7c8cff',fontSize:12,whiteSpace:'nowrap'}}>{state.artboards.find(board => board.id === state.activeArtboardId)?.name ?? '画板'} · {state.documentWidth}×{state.documentHeight}</span></div>
        {refineSelection && refinePreviewMode && !refinePreviewAlpha ? <SelectionRefinePreview selection={refineSelection} mode={refinePreviewMode} /> : null}
        {refinePreviewAlpha && refinePreviewMode && refinePreviewMode !== 'original' ? <SelectionRefinePixelPreview preview={refinePreviewAlpha} mode={refinePreviewMode} /> : null}
        <div className="canvas-interaction" aria-label="画布交互层" style={{cursor: refineSelection ? (refineBrushMode ? 'none' : 'wait') : !busy && state.selectionVisible && (selectionInteractive || state.activeTool === 'move') ? selectionDragCursor ?? cursor : cursor}} />
        {!refineSelection && !path && !transform && !quad && state.activeTool !== 'text' && !textEditingId && (state.selectionVisible || preview) ? <SelectionOverlay selection={preview ?? state.selection} screenWidth={state.documentWidth * state.zoom / 100} screenHeight={state.documentHeight * state.zoom / 100} clientPoint={workspacePoint} onPreview={setPreview} onCommit={commitSelection} onCancel={() => setPreview(null)} interactive={selectionInteractive} /> : null}
        {path ? <PathOverlay path={path} onChange={updatePath} toPoint={workspacePoint} onConvert={() => convertPath()} onMask={() => convertPath(true)} /> : null}
        {Object.keys(snapHits).length ? <div aria-label="吸附辅助线" data-export-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 24 }}>{(['x','y'] as const).map(axis => { const hit = snapHits[axis]; return hit ? <div key={axis} style={{ position: 'absolute', ...(axis === 'x' ? { left: `${hit.position / state.documentWidth * 100}%`, top: 0, bottom: 0, borderLeft: '1px solid #ed77ff' } : { top: `${hit.position / state.documentHeight * 100}%`, left: 0, right: 0, borderTop: '1px solid #ed77ff' }) }}><span style={{ color: '#ed77ff', fontSize: 10 }}>{Math.abs(hit.correction).toFixed(1)} px</span></div> : null })}</div> : null}
        <GuideOverlay settings={state.guideSettings} width={state.documentWidth} height={state.documentHeight} toPoint={(x, y) => workspacePoint(x, y)} onMove={(id, position) => dispatch({ type: 'update-guide-settings', action: { type: 'move', id, position } })} onDelete={(id) => dispatch({ type: 'update-guide-settings', action: { type: 'delete', id } })} />
        {['select', 'move'].includes(state.activeTool) && !(state.activeTool === 'move' && state.selectionVisible) && movementBounds && !textEditingId && !selectedShape && !(editableSelection.length === 1 && editableSelection[0].kind === 'text') ? <div data-editor-overlay="true" aria-label="已选对象边框" style={{ position: 'absolute', pointerEvents: 'none', left: `${movementBounds.x}%`, top: `${movementBounds.y}%`, width: `${movementBounds.width}%`, height: `${movementBounds.height}%`, border: '1px solid #a79bff', zIndex: 4 }} /> : null}
        {frame && (state.toolOptions.showTransform!==false || !['move','select'].includes(state.activeTool)) ? <TransformOverlay
          draft={frame} handlesOnly={!!showLayerHandles} onActivate={()=>dispatch({type:'select-tool',tool:'transform'})} outerTransform={frameTransform} interactive={!['select','move','pan'].includes(state.activeTool)}
          onChange={draft => {
            if (showLayerHandles) { transformOwner.current=state.selectedLayerId; dispatch({type:'select-tool',tool:'transform'}) }
            setTransform(rasterRect ? rebaseTransformRect(draft, inverseFrameRect(rasterRect), documentWidth, documentHeight) : draft)
          }}
          onCommit={commitTransform} onCancel={finishTransform} toPoint={transformPoint} artboardRatio={documentWidth / documentHeight}
          snapDraft={(draft, handle, altKey, previous) => {
            const bounds = rasterRect ? (draft: TransformDraft) => rasterFrameCanvasBounds(draft, documentWidth, documentHeight, outerMatrix) : undefined
            const result = snapLayerTransform(state, state.selectedLayerId, draft, transformSnapIndex, handle, altKey, previous, bounds)
            setSnapHits(result.hits)
            return result
          }} onGestureEnd={() => setSnapHits({})} /> : null}
        {quad ? <PerspectiveOverlay quad={quad} onChange={setQuad} toPoint={workspacePoint} onCommit={commitPerspective} onCancel={() => setQuad(null)} /> : null}
        {selectedShape&&(state.activeTool==='transform'||state.toolOptions.showTransform!==false)&&!objectLocked(state,selectedShape.layerId)&&['select','move','shape','shape-ellipse','shape-line','shape-arrow','pen','transform'].includes(state.activeTool)&&!transform?<div style={textLayerStyle(selectedShape.layerId)}><ObjectTransformOverlay key={`${documentId}-${selectedShape.id}`} shape={selectedShape} width={state.layers.find(l=>l.id===selectedShape.layerId)?.contentWidth??state.documentWidth} height={state.layers.find(l=>l.id===selectedShape.layerId)?.contentHeight??state.documentHeight} zoom={state.zoom} toPoint={(x,y)=>documentPointToLayerLocal(state.layers,selectedShape.layerId,workspacePoint(x, y),state.documentWidth,state.documentHeight)} onPreview={setObjectShapePreview} onCommit={shape=>dispatch({type:'update-canvas-objects',shapes:[shape]})} editPath={state.activeTool==='pen'}/></div>:null}
        {['text', 'select', 'move','transform'].includes(state.activeTool) ? sceneState.canvasTexts.filter((object) => object.id !== textPreview?.id && effectiveLayerState(state.layers, object.layerId).visible && !effectiveLayerState(state.layers, object.layerId).locked).map((object) => <div key={object.id} style={textLayerStyle(object.layerId)}><TextObject delegateMove={state.activeTool !== 'text'} moving={!!movePreview && movePreview.targets.some(t => t.kind === 'text' && t.id === object.id) && Math.abs(movePreview.delta.x) + Math.abs(movePreview.delta.y) > .01} object={object} readRenderedBounds={readRenderedTextBounds} selected={selectedTextId === object.id || editableSelection.length===1&&editableSelection[0].kind==='text'&&editableSelection[0].object.id===object.id} autoEdit={textEditingId === object.id} editOnClick={state.activeTool !== 'move' && moveTargets.length <= 1} allowMoveOnSelect onPreview={setTextObjectPreview} onEditStart={() => {setTextEditingId(object.id);setMoveTargets([{kind:'text',id:object.id,layerId:object.layerId}])}} onEditEnd={() => setTextEditingId(null)} onSelect={() => { setSelectedTextId(object.id); setMoveTargets([{ kind: 'text', id: object.id, layerId: object.layerId }]) }} onCommit={(next) => dispatch({ type: 'upsert-text', object: next })} toPoint={(x, y) => documentPointToLayerLocal(sceneState.layers, object.layerId, workspacePoint(x, y), state.documentWidth, state.documentHeight)} documentWidth={state.layers.find(l => l.id === object.layerId)?.contentWidth ?? state.documentWidth} documentHeight={state.layers.find(l => l.id === object.layerId)?.contentHeight ?? state.documentHeight} /></div>) : null}
        {textPreview ? <div className="canvas-text-preview" style={textLayerStyle(textPreview.layerId)}><TextObject key={textPreview.id} object={textPreview} selected autoEdit={textEditingId === textPreview.id} onCommit={(object) => { if (object.text.trim()) dispatch({ type: 'create-text-layer', object }) }} onEditEnd={() => { setTextPreview((current) => current?.id === textPreview.id ? null : current); setTextEditingId((current) => current === textPreview.id ? null : current) }} toPoint={workspacePoint} documentWidth={state.documentWidth} documentHeight={state.documentHeight} /></div> : null}
      </div></div>
    </div>
    <ResultStage />
    {state.composerPlacement === 'floating' ? <AIComposer generateOnCanvas /> : null}
    <div className="canvas-hint" style={{left:state.guideSettings.rulersVisible?rulerWidth+12:18}}>{busy ? '正在处理画布…' : toolHint(state)}</div>{pendingRepair ? <ToolWorkspaceContent><div className="tool-workspace-row" role="group" aria-label="确认修复结果"><span>{pendingRepair.name}已准备好，确认加入独立修复层？</span><button type="button" className="tool-workspace-apply" onClick={confirmRepair}>确认</button><button type="button" onClick={cancelRepair}>取消</button></div></ToolWorkspaceContent> : null}
    <div className={`zoom-control ${state.activeTool === 'rotate' ? 'is-rotate-control' : ''}`}>
      <GuideControls disabled={busy} />
      {state.activeTool === 'rotate' ? <>
        <span className="canvas-rotation-readout">画布旋转 {Math.round(state.canvasRotation)}°</span>
        <button disabled={busy} aria-label="逆时针旋转 15°" onClick={() => dispatch({ type: 'set-canvas-rotation', rotation: state.canvasRotation - 15 })}>↺</button>
        <button disabled={busy} aria-label="顺时针旋转 15°" onClick={() => dispatch({ type: 'set-canvas-rotation', rotation: state.canvasRotation + 15 })}>↻</button>
        <button disabled={busy} aria-label="重置画布旋转" onClick={() => dispatch({ type: 'set-canvas-rotation', rotation: 0 })}>重置</button>
      </> : null}
      <button disabled={busy || !state.undoStack.length} title={state.undoStack.at(-1)?.operation} className="canvas-action-button" aria-label="撤销" onClick={() => { cancel(); dispatch({ type: 'undo' }) }}>↶</button>
      <button disabled={busy || !state.redoStack.length} title={state.redoStack.at(-1)?.operation} className="canvas-action-button" aria-label="重做" onClick={() => { cancel(); dispatch({ type: 'redo' }) }}>↷</button>
      <span className="zoom-divider" aria-hidden="true" />
      <button disabled={busy} aria-label="缩小" onClick={() => zoom(state.zoom - 10)}>−</button>
      <NumericScrubber className="canvas-zoom-input" label="画布缩放百分比" value={state.zoom} min={MIN_CANVAS_ZOOM}
        max={MAX_CANVAS_ZOOM} step={0.1} unit="%" inputOnly commitOnBlur disabled={busy} onChange={zoom} />
      <button disabled={busy} aria-label="放大" onClick={() => zoom(state.zoom + 10)}>＋</button>
      <button disabled={busy} aria-label="适应画布" onClick={() => fitToViewport(true)}>适应</button>
    </div>
  </section>
}
