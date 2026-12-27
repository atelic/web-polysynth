interface OctaveDisplayProps {
  octave: number
  onOctaveChange: (octave: number) => void
}

export function OctaveDisplay({ octave, onOctaveChange }: OctaveDisplayProps) {
  return (
    <div className="control-field">
      <span className="knob-label">Octave</span>
      <div className="control-field__body">
        <button
          type="button"
          aria-label="Octave down"
          title="Octave down (Z)"
          onClick={() => onOctaveChange(Math.max(0, octave - 1))}
          disabled={octave <= 0}
          className="step-button"
        >
          −
        </button>
        <span className="w-7 text-center font-mono text-base tabular-nums text-ableton-text">
          {octave}
        </span>
        <button
          type="button"
          aria-label="Octave up"
          title="Octave up (X)"
          onClick={() => onOctaveChange(Math.min(5, octave + 1))}
          disabled={octave >= 5}
          className="step-button"
        >
          +
        </button>
      </div>
    </div>
  )
}
