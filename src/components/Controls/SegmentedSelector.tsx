import { ReactNode } from 'react'

interface SegmentedSelectorProps<T extends string | number> {
  label: string
  value: T
  options: { value: T; label: ReactNode; name?: string }[]
  onChange: (value: T) => void
  className?: string
}

export function SegmentedSelector<T extends string | number>({
  label,
  value,
  options,
  onChange,
  className = '',
}: SegmentedSelectorProps<T>) {
  return (
    <div className={`control-field ${className}`} role="group" aria-label={label}>
      <span className="knob-label">{label}</span>
      <div className="segmented">
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={value === option.value}
            aria-label={option.name}
            title={option.name}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
