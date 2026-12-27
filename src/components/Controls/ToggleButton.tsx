interface ToggleButtonProps {
  label: string
  value: boolean
  onChange: (value: boolean) => void
}

export function ToggleButton({ label, value, onChange }: ToggleButtonProps) {
  return (
    <div className="control-field">
      <span className="knob-label">{label}</span>
      <div className="control-field__body">
        <button
          type="button"
          aria-label={label}
          aria-pressed={value}
          className="toggle-button"
          onClick={() => onChange(!value)}
        >
          {value ? 'On' : 'Off'}
        </button>
      </div>
    </div>
  )
}
