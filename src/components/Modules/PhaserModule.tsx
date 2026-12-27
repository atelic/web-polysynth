import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { formatFrequency, formatMix, formatPercent } from '../../utils'
import { Knob } from '../Controls'
import { PhaserParams, DEFAULT_PHASER_PARAMS } from '../../types/synth.types'

interface PhaserModuleProps {
  params: PhaserParams
  onRateChange: (rate: number) => void
  onDepthChange: (depth: number) => void
  onWetChange: (wet: number) => void
  className?: string
}

export const PhaserModule = memo(function PhaserModule({
  params,
  onRateChange,
  onDepthChange,
  onWetChange,
  className = '',
}: PhaserModuleProps) {
  return (
    <ModulePanel
      title="Phaser"
      className={className}
      panelId="phaser"
      summary={formatMix(params.wet)}
    >
      <div className="control-row control-row--3">
        <Knob
          label="Rate"
          value={params.rate}
          min={0.1}
          max={10}
          onChange={onRateChange}
          size="sm"
          displayValue={formatFrequency}
          defaultValue={DEFAULT_PHASER_PARAMS.rate}
        />
        <Knob
          label="Depth"
          value={params.depth}
          min={0}
          max={1}
          onChange={onDepthChange}
          size="sm"
          displayValue={formatPercent}
          defaultValue={DEFAULT_PHASER_PARAMS.depth}
        />
        <Knob
          label="Mix"
          value={params.wet}
          min={0}
          max={1}
          onChange={onWetChange}
          size="sm"
          displayValue={formatPercent}
          defaultValue={DEFAULT_PHASER_PARAMS.wet}
        />
      </div>
    </ModulePanel>
  )
})
