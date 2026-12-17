export function UpscaleFactorButtons<Factor extends number>({ factors, value, onChange, disabled }: {
  factors: readonly Factor[]
  value: Factor
  onChange: (factor: Factor) => void
  disabled: boolean
}) {
  return <div className="tool-option-field">
    <span>放大倍数</span>
    <div className="tool-option-modes tool-option-modes-text" role="group" aria-label="放大倍数">
      {factors.map(factor => <button key={factor} type="button" disabled={disabled} aria-pressed={value === factor} onClick={() => onChange(factor)}>
        {factor}×
      </button>)}
    </div>
  </div>
}
