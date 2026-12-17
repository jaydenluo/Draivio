import { useCallback, useEffect, useRef, useState } from 'react'
import { RestorationPanel } from '../ai/tools/RestorationPanel'
import { BASIC_UPSCALE_FACTORS, type CanvasEnhancement } from '../imaging/enhancement'
import { INTERPOLATION_OPTIONS, type Interpolation } from '../imaging/interpolation'
import { UpscaleSizeControls } from './UpscaleSizeControls'
import { isInstallableUpscaleModel, isSegmentationModel, modelsForKind, type ModelKind } from '../models/modelCatalog'
import { modelApi } from '../models/modelApi'
import { MODEL_INSTALLATION_CHANGED, type ModelState } from '../models/modelManager'
import { DropdownField } from '../ui/DropdownField'
import { useEditor } from '../state/editor'
import { segmentationEndpoint, SEGMENTATION_MODEL_STORAGE_KEY, storedSegmentationModel } from '../canvas/sharedSegmentation'

const UPSCALE_MODEL_STORAGE_KEY = 'draivio-upscale-model'

export function EnhancementOptions({ kind, onRun, onManage, busy = false }: {
  kind: ModelKind
  busy?: boolean
  onRun?: (options: CanvasEnhancement) => void
  onManage?: (kind: ModelKind) => void
}) {
  const { state } = useEditor()
  const defaultModel = kind === 'upscale' ? 'espcn' : 'basic'
  const [selected, setModel] = useState(() => {
    if (kind === 'cutout') return storedSegmentationModel() ?? defaultModel
    try { return localStorage.getItem(UPSCALE_MODEL_STORAGE_KEY) ?? defaultModel }
    catch { return defaultModel }
  })
  const [installed, setInstalled] = useState<ModelState | null>(null)
  const [interpolation, setInterpolation] = useState<Interpolation>('bicubic')
  const refreshId = useRef(0)
  const refresh = useCallback(() => {
    const id = ++refreshId.current
    void modelApi.getState().then(
      state => { if (id === refreshId.current) setInstalled(state) },
      () => { if (id === refreshId.current) setInstalled(null) },
    )
  }, [])
  useEffect(() => {
    refresh()
    window.addEventListener(MODEL_INSTALLATION_CHANGED, refresh)
    return () => {
      refreshId.current++
      window.removeEventListener(MODEL_INSTALLATION_CHANGED, refresh)
    }
  }, [refresh])
  const options: { id: string; name: string; reason?: string }[] = [
    { id: 'basic', name: kind === 'cutout' ? '基础扣图' : '算法放大' },
    ...(kind === 'upscale' ? [{ id: 'espcn', name: 'ESPCN' }] : []),
    ...modelsForKind(kind).filter(descriptor => descriptor.id !== 'sam2').map(descriptor => ({
      id: descriptor.id,
      name: descriptor.name,
      reason: descriptor.unavailableReason ? '暂不可用' : installed?.[descriptor.id]?.status === 'installed' ? undefined : '未安装',
    })),
  ]
  const model = options.some(option => option.id === selected && !option.reason) ? selected : defaultModel
  const restorationModel = model === 'espcn' || isInstallableUpscaleModel(model) ? model : null
  return <>
    <DropdownField label="模型" minMenuWidth={240} options={options} value={model} onChange={value => {
      setModel(value)
      if (kind === 'upscale') {
        try { localStorage.setItem(UPSCALE_MODEL_STORAGE_KEY, value) } catch { /* Storage is optional. */ }
      } else if (isSegmentationModel(value)) {
        try { localStorage.setItem(SEGMENTATION_MODEL_STORAGE_KEY, value) } catch { /* Storage is optional. */ }
      } else if (value === 'basic') {
        try { localStorage.removeItem(SEGMENTATION_MODEL_STORAGE_KEY) } catch { /* Storage is optional. */ }
      }
    }} onOpen={refresh} disabled={busy} />
    <button type="button" disabled={!onManage} onClick={() => onManage?.(kind)}>管理模型</button>
    {kind === 'cutout' && <button type="button" disabled={busy || !onRun} onClick={() => onRun?.(
      isSegmentationModel(model) ? { kind, model, endpoint: segmentationEndpoint() } : { kind, model: 'basic' },
    )}>执行扣图</button>}
    {kind === 'upscale' && (restorationModel ? <RestorationPanel key={model} model={restorationModel} /> : <>
      <DropdownField label="插值算法" options={INTERPOLATION_OPTIONS} value={interpolation} onChange={setInterpolation} disabled={busy} />
      <UpscaleSizeControls
        key="algorithm"
        factors={BASIC_UPSCALE_FACTORS}
        width={state.documentWidth}
        height={state.documentHeight}
        disabled={busy || !onRun}
        executeLabel="执行"
        onExecute={size => onRun?.(size.mode === 'scale'
          ? { kind, model: 'basic', scale: size.scale, interpolation }
          : { kind, model: 'basic', scale: 2, targetWidth: size.width, targetHeight: size.height, interpolation })}
      />
    </>)}
    {busy && <span className="tool-options-status" role="status">处理中</span>}
  </>
}
