import { SelectField } from '../ui/SelectField'
import { Checkbox } from '../ui/Checkbox'
import { NumericScrubber } from './NumericScrubber'
import { useState } from 'react'
import type { Selection } from '../canvas/selectionGeometry'

export type SelectionRefinePreviewMode = 'overlay' | 'black' | 'white' | 'transparent' | 'mask' | 'original'
export type SelectionRefineBrushMode = 'add' | 'subtract'
export type SelectionRefineOutput = 'selection' | 'mask'
export type SelectionRefineParameters = { smooth: number; shift: number; feather: number; contrast: number; edgeRadius: number; density: number; decontaminate: number; colorCorrection: boolean }

export const initialRefineParameters: SelectionRefineParameters = { smooth: 0, shift: 0, feather: 0, contrast: 0, edgeRadius: 0, density: 100, decontaminate: 0, colorCorrection: true }

type Props = {
  selection: Selection
  previewMode: SelectionRefinePreviewMode
  brushMode: SelectionRefineBrushMode
  brushSize: number
  onSelectionChange: (selection: Selection) => void
  onPreviewModeChange: (mode: SelectionRefinePreviewMode) => void
  onBrushModeChange: (mode: SelectionRefineBrushMode) => void
  onBrushSizeChange: (size: number) => void
  onParametersChange?: (parameters: SelectionRefineParameters) => void
  onApply: (selection: Selection, output: SelectionRefineOutput, parameters?: SelectionRefineParameters) => void
  onCancel: () => void
  processing?: boolean
}

const previews = [
  ['overlay', '叠加预览'], ['black', '黑底预览'], ['white', '白底预览'],
  ['transparent', '透明预览'], ['mask', '黑白蒙版预览'], ['original', '原图预览'],
] as const

export function SelectionRefinePanel({ selection, previewMode, brushMode, brushSize, onSelectionChange, onPreviewModeChange, onBrushModeChange, onBrushSizeChange, onParametersChange, onApply, onCancel, processing = false }: Props) {
  const [output, setOutput] = useState<SelectionRefineOutput>('selection')
  const [parameters, setParameters] = useState(initialRefineParameters)
  const [advanced, setAdvanced] = useState(false)
  const update = (patch: Partial<SelectionRefineParameters>) => {
    const next = { ...parameters, ...patch }
    setParameters(next)
    onParametersChange?.(next)
  }
  const valid = selection.rect.width > 0 && selection.rect.height > 0
  return <div className="tool-workspace-row" role="group" aria-label="选择并遮住工作区">
    <button type="button" onClick={onCancel}>取消</button>
    <button type="button" className="tool-workspace-apply" disabled={!valid || processing} onClick={() => onApply(selection, output, parameters)}>应用</button>
    {processing ? <span role="status">正在应用高清结果…</span> : null}
    {!valid ? <span role="status">请先创建有效选区</span> : null}
    <label>输出<SelectField aria-label="输出" disabled={processing} value={output} onValueChange={value => setOutput(value as SelectionRefineOutput)}>
      <option value="selection">更新选区</option><option value="mask">输出为图层蒙版</option>
    </SelectField></label>
    <label>预览<SelectField aria-label="预览模式" disabled={processing} value={previewMode} onValueChange={value => onPreviewModeChange(value as SelectionRefinePreviewMode)}>
      {previews.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </SelectField></label>
    <div className="tool-workspace-row" role="group" aria-label="边缘精修模式">
      <button type="button" aria-label="增加选区" title="画笔增加选区，按住 Shift 临时反转" disabled={processing} aria-pressed={brushMode === 'add'} onClick={() => onBrushModeChange('add')}>＋ 增加</button>
      <button type="button" aria-label="减去选区" title="画笔减去选区，按住 Shift 临时反转" disabled={processing} aria-pressed={brushMode === 'subtract'} onClick={() => onBrushModeChange('subtract')}>− 减去</button>
    </div>
    <NumericScrubber label="画笔大小" value={brushSize} min={4} max={500} unit="px" disabled={processing} onChange={onBrushSizeChange} />
    <NumericScrubber label="羽化" value={selection.feather} unit="px" disabled={processing} onChange={feather => onSelectionChange({ ...selection, feather })} />
    <button type="button" aria-expanded={advanced} disabled={processing} onClick={() => setAdvanced(!advanced)}>边缘参数</button>
    {advanced ? <>
      <NumericScrubber label="边缘检测半径" value={parameters.edgeRadius} max={16} unit="px" disabled={processing} onChange={edgeRadius => update({ edgeRadius })} />
      <NumericScrubber label="移动边缘" value={parameters.shift} min={-32} max={32} unit="px" disabled={processing} onChange={shift => update({ shift })} />
      <NumericScrubber label="对比度" ariaLabel="边缘对比度" value={parameters.contrast} unit="%" disabled={processing} onChange={contrast => update({ contrast })} />
      <NumericScrubber label="平滑" value={parameters.smooth} max={20} unit="px" disabled={processing} onChange={smooth => update({ smooth })} />
      <NumericScrubber label="密度" value={parameters.density} max={200} unit="%" disabled={processing} onChange={density => update({ density })} />
      <NumericScrubber label="去杂边" value={parameters.decontaminate} unit="%" disabled={processing} onChange={decontaminate => update({ decontaminate })} />
      <label><Checkbox checked={parameters.colorCorrection} disabled={processing} onChange={event => update({ colorCorrection: event.currentTarget.checked })} />启用颜色修正</label>
    </> : null}
  </div>
}
