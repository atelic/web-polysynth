import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { formatFrequency, formatPercent } from '../../utils'
import { Knob, SegmentedSelector } from '../Controls'
import {
  FilterParams,
  FilterSlope,
  FilterType,
  DEFAULT_EFFECT_PARAMS,
  DEFAULT_FILTER_PARAMS,
} from '../../types/synth.types'
import { AUDIO_CONSTANTS } from '../../constants/audio'

interface FilterModuleProps {
  params: FilterParams
  highpassFreq: number
  highpassQ: number
  onChange: (changed: Partial<FilterParams>) => void
  onHighpassFreqChange: (value: number) => void
  onHighpassQChange: (value: number) => void
  className?: string
}

const TYPE_OPTIONS: { value: FilterType; label: string; name: string }[] = [
  { value: 'lowpass', label: 'LP', name: 'Lowpass' },
  { value: 'bandpass', label: 'BP', name: 'Bandpass' },
  { value: 'highpass', label: 'HP', name: 'Highpass' },
  { value: 'notch', label: 'NT', name: 'Notch' },
]

const SLOPE_OPTIONS: { value: FilterSlope; label: string; name: string }[] = [
  { value: 12, label: '12', name: '12 dB per octave' },
  { value: 24, label: '24', name: '24 dB per octave' },
]

export const FilterModule = memo(function FilterModule({
  params,
  highpassFreq,
  highpassQ,
  onChange,
  onHighpassFreqChange,
  onHighpassQChange,
  className = '',
}: FilterModuleProps) {
  return (
    <ModulePanel title="Filter" className={className}>
      <div className="switch-row">
        <SegmentedSelector
          label="Type"
          value={params.type}
          options={TYPE_OPTIONS}
          onChange={(type) => onChange({ type })}
        />
        <SegmentedSelector
          label="Slope"
          value={params.slope}
          options={SLOPE_OPTIONS}
          onChange={(slope) => onChange({ slope })}
        />
      </div>

      <div className="control-row control-row--5">
        <Knob
          value={params.frequency}
          min={AUDIO_CONSTANTS.FILTER_MIN_FREQ_HZ}
          max={AUDIO_CONSTANTS.FILTER_MAX_FREQ_HZ}
          scale="log"
          onChange={(frequency) => onChange({ frequency })}
          label="Cutoff"
          size="sm"
          displayValue={formatFrequency}
          defaultValue={DEFAULT_FILTER_PARAMS.frequency}
        />
        <Knob
          value={params.Q}
          min={0.1}
          max={15}
          onChange={(Q) => onChange({ Q })}
          label="Reso"
          name="Resonance"
          size="sm"
          displayValue={(v) => v.toFixed(1)}
          defaultValue={DEFAULT_FILTER_PARAMS.Q}
        />
        <Knob
          value={params.keyTracking}
          min={0}
          max={1}
          onChange={(keyTracking) => onChange({ keyTracking })}
          label="Key"
          name="Key tracking"
          hint="How far the cutoff follows the note you play."
          size="sm"
          displayValue={formatPercent}
          defaultValue={DEFAULT_FILTER_PARAMS.keyTracking}
        />
        <Knob
          value={highpassFreq}
          min={20}
          max={AUDIO_CONSTANTS.HIGHPASS_MAX_FREQ_HZ}
          scale="log"
          onChange={onHighpassFreqChange}
          label="HPF"
          name="Highpass cutoff"
          hint="A second filter that removes low end after the voices are mixed."
          size="sm"
          displayValue={formatFrequency}
          defaultValue={DEFAULT_EFFECT_PARAMS.highpass.frequency}
        />
        <Knob
          value={highpassQ}
          min={0.1}
          max={15}
          onChange={onHighpassQChange}
          label="HP Q"
          name="Highpass resonance"
          size="sm"
          displayValue={(v) => v.toFixed(1)}
          defaultValue={DEFAULT_EFFECT_PARAMS.highpass.Q}
        />
      </div>
    </ModulePanel>
  )
})
