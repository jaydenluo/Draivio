import type { CanvasTextObject } from '../canvas/TextObject'

type Alignment = CanvasTextObject['align']
const choices = [
  { value: 'left', label: '左对齐', x: 2 },
  { value: 'center', label: '居中对齐', x: 4 },
  { value: 'right', label: '右对齐', x: 6 },
] as const

export function TextAlignmentControls({ value, onChange, disabled }: {
  value?: Alignment
  onChange: (value: Alignment) => void
  disabled?: boolean
}) {
  return <div className="text-alignment-controls" role="group" aria-label="文字水平对齐">
    {choices.map(choice => <button key={choice.value} type="button" aria-label={choice.label} title={choice.label}
      aria-pressed={value === choice.value} disabled={disabled} onClick={() => onChange(choice.value)}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
        <path d={`M2 3h12 M${choice.x} 6.3h8 M2 9.7h12 M${choice.x} 13h8`} />
      </svg>
    </button>)}
  </div>
}
