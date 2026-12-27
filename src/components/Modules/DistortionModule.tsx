import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { formatMix, formatPercent } from '../../utils'
import { Knob } from '../Controls'
import { DEFAULT_EFFECT_PARAMS } from '../../types/synth.types'

interface DistortionModuleProps {
  amount: number
  wet: number
  onAmountChange: (value: number) => void
  onWetChange: (value: number) => void
  className?: string
}

export const DistortionModule = memo(function DistortionModule({
  amount,
  wet,
  onAmountChange,
  onWetChange,
  className = '',
}: DistortionModuleProps) {
  return (
    <ModulePanel
      title="Distortion"
      className={className}
      panelId="distortion"
      summary={formatMix(amount > 0 ? wet : 0)}
    >
      <div className="control-row control-row--2">
        <Knob
          value={amount}
          min={0}
          max={1}
          onChange={onAmountChange}
          size="sm"
          label="Drive"
          displayValue={formatPercent}
          defaultValue={DEFAULT_EFFECT_PARAMS.distortion.amount}
        />
        <Knob
          value={wet}
          min={0}
          max={1}
          onChange={onWetChange}
          size="sm"
          label="Mix"
          displayValue={formatPercent}
          defaultValue={DEFAULT_EFFECT_PARAMS.distortion.wet}
        />
      </div>
    </ModulePanel>
  )
})
