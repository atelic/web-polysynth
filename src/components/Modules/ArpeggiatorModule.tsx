import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { ToggleButton, SegmentedSelector } from '../Controls'
import { ArpPattern, ArpRate, ArpeggiatorParams } from '../../types/synth.types'

interface ArpeggiatorModuleProps {
  params: ArpeggiatorParams
  onEnabledChange: (enabled: boolean) => void
  onPatternChange: (pattern: ArpPattern) => void
  onRateChange: (rate: ArpRate) => void
  onOctavesChange: (octaves: 1 | 2 | 3) => void
  className?: string
}

const PATTERN_OPTIONS: { value: ArpPattern; label: string }[] = [
  { value: 'up', label: 'UP' },
  { value: 'down', label: 'DN' },
  { value: 'upDown', label: 'U/D' },
  { value: 'random', label: 'RND' },
]

const RATE_OPTIONS: { value: ArpRate; label: string }[] = [
  { value: '1/4', label: '1/4' },
  { value: '1/8', label: '1/8' },
  { value: '1/16', label: '1/16' },
  { value: '1/32', label: '1/32' },
]

const OCTAVE_OPTIONS: { value: 1 | 2 | 3; label: string }[] = [
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
]

function arpSummary({ enabled, pattern, rate }: ArpeggiatorParams): string {
  if (!enabled) return 'Off'
  const label = PATTERN_OPTIONS.find((option) => option.value === pattern)?.label
  return `${label} · ${rate}`
}

export const ArpeggiatorModule = memo(function ArpeggiatorModule({
  params,
  onEnabledChange,
  onPatternChange,
  onRateChange,
  onOctavesChange,
  className = '',
}: ArpeggiatorModuleProps) {
  return (
    <ModulePanel
      title="Arpeggiator"
      className={className}
      panelId="arpeggiator"
      summary={arpSummary(params)}
    >
      <div className="arp-controls">
        {/* On/Off toggle */}
        <ToggleButton label="Active" value={params.enabled} onChange={onEnabledChange} />

        {/* Pattern */}
        <SegmentedSelector
          className="arp-pattern"
          label="Pattern"
          value={params.pattern}
          options={PATTERN_OPTIONS}
          onChange={onPatternChange}
        />

        {/* Rate */}
        <SegmentedSelector
          className="arp-rate"
          label="Rate"
          value={params.rate}
          options={RATE_OPTIONS}
          onChange={onRateChange}
        />

        {/* Octaves */}
        <SegmentedSelector
          className="arp-octaves"
          label="Octaves"
          value={params.octaves}
          options={OCTAVE_OPTIONS}
          onChange={onOctavesChange}
        />
      </div>
    </ModulePanel>
  )
})
