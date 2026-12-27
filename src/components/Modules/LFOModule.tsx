import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { formatFrequency, formatPercent } from '../../utils'
import { Knob, SegmentedSelector } from '../Controls'
import {
  LFOWaveform,
  LFOParams,
  ModulationRouting,
  ModulationTarget,
  DEFAULT_LFO_PARAMS,
} from '../../types/synth.types'

interface LFOModuleProps {
  lfoParams: LFOParams
  modRouting: ModulationRouting[]
  onRateChange: (rate: number) => void
  onDepthChange: (depth: number) => void
  onWaveformChange: (waveform: LFOWaveform) => void
  onRoutingChange: (target: ModulationTarget, amount: number) => void
  className?: string
}

const LFO_WAVEFORM_OPTIONS: { value: LFOWaveform; label: string }[] = [
  { value: 'sine', label: 'SIN' },
  { value: 'triangle', label: 'TRI' },
  { value: 'square', label: 'SQR' },
  { value: 'sawtooth', label: 'SAW' },
]

const TARGETS: { target: ModulationTarget; label: string; name: string; hint: string }[] = [
  {
    target: 'filterCutoff',
    label: 'Filter',
    name: 'LFO to filter',
    hint: 'Moves the filter cutoff.',
  },
  { target: 'pitch', label: 'Pitch', name: 'LFO to pitch', hint: 'Vibrato.' },
  {
    target: 'pulseWidth',
    label: 'Width',
    name: 'LFO to pulse width',
    hint: 'Moves the pulse width of square waves.',
  },
  { target: 'amplitude', label: 'Amp', name: 'LFO to amp', hint: 'Tremolo.' },
]

export const LFOModule = memo(function LFOModule({
  lfoParams,
  modRouting,
  onRateChange,
  onDepthChange,
  onWaveformChange,
  onRoutingChange,
  className = '',
}: LFOModuleProps) {
  return (
    <ModulePanel title="LFO" className={className}>
      <div className="lfo-shape">
        <SegmentedSelector
          label="Waveform"
          value={lfoParams.waveform}
          options={LFO_WAVEFORM_OPTIONS}
          onChange={onWaveformChange}
        />
        <Knob
          label="Rate"
          name="LFO rate"
          value={lfoParams.rate}
          min={0.1}
          max={20}
          scale="log"
          onChange={onRateChange}
          size="sm"
          displayValue={formatFrequency}
          defaultValue={DEFAULT_LFO_PARAMS.rate}
        />
        <Knob
          label="Depth"
          name="LFO depth"
          hint="Scales all four amounts below."
          value={lfoParams.depth}
          min={0}
          max={1}
          onChange={onDepthChange}
          size="sm"
          displayValue={formatPercent}
          defaultValue={DEFAULT_LFO_PARAMS.depth}
        />
      </div>

      <div className="control-row control-row--4">
        {TARGETS.map(({ target, label, name, hint }) => (
          <Knob
            key={target}
            label={label}
            name={name}
            hint={hint}
            value={modRouting.find((route) => route.target === target)?.amount ?? 0}
            min={0}
            max={1}
            onChange={(value) => onRoutingChange(target, value)}
            size="sm"
            displayValue={formatPercent}
            defaultValue={0}
          />
        ))}
      </div>
    </ModulePanel>
  )
})
