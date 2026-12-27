import { WaveformType } from '../../types/synth.types'
import { SegmentedSelector } from './SegmentedSelector'

interface WaveformSelectorProps {
  label: string
  value: WaveformType
  onChange: (waveform: WaveformType) => void
}

function WaveIcon({ path }: { path: string }) {
  return (
    <svg viewBox="-1 -1 26 14" className="h-3 w-[22px]" aria-hidden="true">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

const WAVEFORM_OPTIONS: { value: WaveformType; name: string; label: React.ReactNode }[] = [
  { value: 'sine', name: 'Sine', label: <WaveIcon path="M0 6 Q6 -6 12 6 Q18 18 24 6" /> },
  { value: 'triangle', name: 'Triangle', label: <WaveIcon path="M0 6 L6 0 L18 12 L24 6" /> },
  { value: 'sawtooth', name: 'Saw', label: <WaveIcon path="M0 12 L12 0 L12 12 L24 0 L24 12" /> },
  {
    value: 'square',
    name: 'Square',
    label: <WaveIcon path="M0 12 L0 0 L12 0 L12 12 L24 12 L24 0" />,
  },
]

export function WaveformSelector({ label, value, onChange }: WaveformSelectorProps) {
  return (
    <SegmentedSelector
      label={label}
      value={value}
      options={WAVEFORM_OPTIONS}
      onChange={onChange}
    />
  )
}
