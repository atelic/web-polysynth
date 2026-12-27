import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { formatMix, formatPercent, formatTime } from '../../utils'
import { Knob } from '../Controls'
import { DEFAULT_EFFECT_PARAMS } from '../../types/synth.types'

interface ReverbModuleProps {
  decay: number
  wet: number
  onDecayChange: (value: number) => void
  onWetChange: (value: number) => void
  className?: string
}

export const ReverbModule = memo(function ReverbModule({
  decay,
  wet,
  onDecayChange,
  onWetChange,
  className = '',
}: ReverbModuleProps) {
  return (
    <ModulePanel title="Reverb" className={className} panelId="reverb" summary={formatMix(wet)}>
      <div className="control-row control-row--2">
        <Knob
          value={decay}
          min={0.1}
          max={10}
          onChange={onDecayChange}
          size="sm"
          label="Decay"
          displayValue={formatTime}
          defaultValue={DEFAULT_EFFECT_PARAMS.reverb.decay}
        />
        <Knob
          value={wet}
          min={0}
          max={1}
          onChange={onWetChange}
          size="sm"
          label="Mix"
          displayValue={formatPercent}
          defaultValue={DEFAULT_EFFECT_PARAMS.reverb.wet}
        />
      </div>
    </ModulePanel>
  )
})
