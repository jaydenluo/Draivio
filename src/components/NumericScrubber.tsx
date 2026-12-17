import { useEffect, useRef, useState } from 'react'

type NumericScrubberProps = {
  label: string
  value: number | null
  min?: number
  max?: number
  step?: number
  unit?: string
  ariaLabel?: string
  descriptionId?: string
  onChange: (value: number) => void
  draftValue?: string
  onDraftChange?: (value: string) => void
  className?: string
  disabled?: boolean
  mixed?: boolean
  inputOnly?: boolean
  commitScrubOnRelease?: boolean
  commitOnBlur?: boolean
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const decimalPlaces = (value: number) => {
  const text = String(value)
  const point = text.indexOf('.')
  return point < 0 ? 0 : Math.min(6, text.length - point - 1)
}
const formatValue = (value: number, step: number) => Number(value.toFixed(decimalPlaces(step))).toString()

export function NumericScrubber({ label, value, min = 0, max = 100, step = 1, unit, ariaLabel, descriptionId, onChange, draftValue, onDraftChange, className = '', disabled = false, mixed = false, inputOnly = false, commitScrubOnRelease = false, commitOnBlur = false }: NumericScrubberProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const pendingEdit = useRef(false)
  const dragRef = useRef<{ pointerId: number; startX: number; startValue: number } | null>(null)
  const displayValue = mixed || value === null ? '' : formatValue(value, step)
  const [localDraft, setDraft] = useState(displayValue)
  const draft = draftValue ?? localDraft

  useEffect(() => {
    if (!dragRef.current && document.activeElement !== inputRef.current) setDraft(displayValue)
  }, [displayValue])

  const emit = (next: number, syncDraft = true) => {
    pendingEdit.current = false
    const clamped = clamp(next, min, max)
    if (syncDraft) setDraft(formatValue(clamped, step))
    onChange(clamped)
  }
  const nudge = (direction: 1 | -1, multiplier = 1) => {
    const current = commitOnBlur && draft === '' ? value ?? min : Number(draft)
    emit((Number.isFinite(current) ? current : value ?? min) + direction * step * multiplier)
  }
  const handleInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.currentTarget.value
    setDraft(raw)
    if (onDraftChange) { onDraftChange(raw); return }
    if (commitOnBlur) { pendingEdit.current = true; return }
    if (raw !== '' && Number.isFinite(event.currentTarget.valueAsNumber)) {
      const next = clamp(event.currentTarget.valueAsNumber, min, max)
      setDraft(event.currentTarget.valueAsNumber === next ? raw : formatValue(next, step))
      onChange(next)
    }
  }
  const commitInput = () => {
    if (onDraftChange) return
    if (draft.trim() === '' || (commitOnBlur && !pendingEdit.current)) {
      pendingEdit.current = false
      setDraft(displayValue)
      return
    }
    const parsed = Number(draft)
    emit(Number.isFinite(parsed) ? parsed : value ?? min)
  }
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      nudge(event.key === 'ArrowUp' ? 1 : -1, event.shiftKey ? 10 : 1)
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault()
      nudge(event.key === 'PageUp' ? 1 : -1, 10)
    } else if (event.key === 'Enter' && draftValue === undefined) {
      event.preventDefault()
      if (!commitOnBlur) commitInput()
      event.currentTarget.blur()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      pendingEdit.current = false
      if (!onDraftChange) setDraft(value === null ? '' : formatValue(value, step))
      event.currentTarget.blur()
    }
  }
  const handleWheel = (event: React.WheelEvent<HTMLInputElement>) => {
    if (draftValue !== undefined || inputOnly) return
    event.preventDefault()
    nudge(event.deltaY < 0 ? 1 : -1, event.shiftKey ? 10 : 1)
  }
  const handleScrubDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startValue: value ?? min }
  }
  const handleScrubMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const multiplier = event.shiftKey ? 10 : 1
    const next = drag.startValue + Math.round((event.clientX - drag.startX) / 2) * step * multiplier
    if (commitScrubOnRelease) setDraft(String(Math.min(max, Math.max(min, next))))
    else emit(next)
  }
  const handleScrubUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      if (commitScrubOnRelease) {
        if (event.type === 'pointercancel') setDraft(String(dragRef.current.startValue))
        else if (draft !== '' && Number(draft)!==dragRef.current.startValue) emit(Number(draft))
      }
      dragRef.current = null
    }
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  }

  const suffix = unit && unit !== '°' ? <small className="numeric-scrubber-unit" aria-hidden={inputOnly || undefined}>{unit}</small> : null
  return <div className={`numeric-scrubber ${className}`.trim()}>
    {!inputOnly ? <button type="button" className="numeric-scrubber-label" aria-label={`拖动调整${label}`} title={`拖动调整${label}`} disabled={disabled} onPointerDown={handleScrubDown} onPointerMove={handleScrubMove} onPointerUp={handleScrubUp} onPointerCancel={handleScrubUp}>{label}</button> : null}
    <span className="numeric-scrubber-control">
      <input ref={inputRef} className="numeric-scrubber-input" type="number" aria-label={ariaLabel ?? label} aria-describedby={descriptionId} min={min} max={max} step={step} value={draft} placeholder={mixed ? '混合' : undefined} disabled={disabled} onChange={handleInput} onBlur={commitInput} onKeyDown={handleKeyDown} onWheel={handleWheel} />
      {inputOnly ? suffix : <span className="numeric-scrubber-stepper"><button type="button" aria-label={`增加${label}`} tabIndex={-1} disabled={disabled} onClick={() => nudge(1)}>＋</button><button type="button" aria-label={`减少${label}`} tabIndex={-1} disabled={disabled} onClick={() => nudge(-1)}>−</button></span>}
    </span>
    {!inputOnly ? suffix : null}
  </div>
}
