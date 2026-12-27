interface StepperProps {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  label: string
  /** Full name for screen readers, when the label is short */
  name?: string
  /** Explains the control in its tooltip */
  hint?: string
}

export function Stepper({ value, min, max, onChange, label, name = label, hint }: StepperProps) {
  return (
    <div className="control-field" role="group" aria-label={name} title={hint}>
      <span className="knob-label">{label}</span>
      <div className="control-field__body">
        <button
          type="button"
          aria-label={`Fewer ${name.toLowerCase()}`}
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="step-button"
        >
          −
        </button>
        <span className="stepper-value" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          aria-label={`More ${name.toLowerCase()}`}
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="step-button"
        >
          +
        </button>
      </div>
    </div>
  )
}
