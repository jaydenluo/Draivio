import { useEffect, useState } from 'react'
import { Checkbox } from '../ui/Checkbox'
import { NumericScrubber } from './NumericScrubber'
import { UpscaleFactorButtons } from './UpscaleFactorButtons'

export type UpscaleSize<Factor extends number> =
  | { mode: 'scale'; scale: Factor }
  | { mode: 'target'; width: number; height: number }

export function UpscaleSizeControls<Factor extends number>({ factors, width, height, disabled, executeLabel, onExecute }: {
  factors: readonly [Factor, ...Factor[]]
  width: number
  height: number
  disabled: boolean
  executeLabel: string
  onExecute: (size: UpscaleSize<Factor>) => void
}) {
  const [mode, setMode] = useState<'scale' | 'target'>('scale')
  const [scale, setScale] = useState(factors[0])
  const [targetWidth, setTargetWidth] = useState(width)
  const [targetHeight, setTargetHeight] = useState(height)
  const [lockAspect, setLockAspect] = useState(true)
  useEffect(() => {
    setTargetWidth(width)
    setTargetHeight(height)
  }, [width, height])

  return <>
    <div className="tool-option-modes tool-option-modes-text" role="group" aria-label="放大方式">
      <button type="button" disabled={disabled} aria-pressed={mode === 'scale'} onClick={() => setMode('scale')}>按倍数</button>
      <button type="button" disabled={disabled} aria-pressed={mode === 'target'} onClick={() => setMode('target')}>目标分辨率</button>
    </div>
    {mode === 'scale' ? <UpscaleFactorButtons factors={factors} value={scale} onChange={setScale} disabled={disabled} /> : <>
      <NumericScrubber className="tool-option-field" label="宽度" ariaLabel="目标宽度" min={1} max={16384} value={targetWidth} disabled={disabled} onChange={value => {
        const next = Math.round(value)
        setTargetWidth(next)
        if (lockAspect) setTargetHeight(Math.max(1, Math.round(next * height / width)))
      }} />
      <NumericScrubber className="tool-option-field" label="高度" ariaLabel="目标高度" min={1} max={16384} value={targetHeight} disabled={disabled} onChange={value => {
        const next = Math.round(value)
        setTargetHeight(next)
        if (lockAspect) setTargetWidth(Math.max(1, Math.round(next * width / height)))
      }} />
      <label className="tool-option-field"><Checkbox checked={lockAspect} disabled={disabled} onChange={event => setLockAspect(event.currentTarget.checked)} />保持宽高比</label>
    </>}
    <button type="button" disabled={disabled} onClick={() => onExecute(mode === 'scale'
      ? { mode, scale }
      : { mode, width: targetWidth, height: targetHeight })}>{executeLabel}</button>
  </>
}
