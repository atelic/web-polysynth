import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { formatTime } from '../../utils'
import { Knob, ToggleButton, PitchWheel } from '../Controls'
import {
  GlideParams,
  DEFAULT_GLIDE_PARAMS,
  DEFAULT_PITCH_BEND_RANGE,
} from '../../types/synth.types'

interface PitchModuleProps {
  glideParams: GlideParams
  pitchBendValue: number
  pitchBendRange: number
  onGlideEnabledChange: (enabled: boolean) => void
  onGlideTimeChange: (time: number) => void
  onPitchBendChange: (value: number) => void
  onPitchBendRangeChange: (range: number) => void
  className?: string
}

export const PitchModule = memo(function PitchModule({
  glideParams,
  pitchBendValue,
  pitchBendRange,
  onGlideEnabledChange,
  onGlideTimeChange,
  onPitchBendChange,
  onPitchBendRangeChange,
  className = '',
}: PitchModuleProps) {
  return (
    <ModulePanel title="Pitch" className={className}>
      <div className="control-row control-row--3">
        {/* Pitch Bend Wheel */}
        <PitchWheel
          value={pitchBendValue}
          onChange={onPitchBendChange}
          label="Bend"
          height={132}
          springBack={true}
        />
        <Knob
          label="Range"
          value={pitchBendRange}
          min={1}
          max={12}
          onChange={onPitchBendRangeChange}
          size="sm"
          displayValue={(v: number) => `${Math.round(v)}st`}
          defaultValue={DEFAULT_PITCH_BEND_RANGE}
        />

        {/* Glide/Portamento */}
        <div className="control-stack">
          <ToggleButton label="Glide" value={glideParams.enabled} onChange={onGlideEnabledChange} />
          <Knob
            label="Time"
            value={glideParams.time}
            min={0.01}
            max={2}
            onChange={onGlideTimeChange}
            size="sm"
            displayValue={formatTime}
            defaultValue={DEFAULT_GLIDE_PARAMS.time}
          />
        </div>
      </div>
    </ModulePanel>
  )
})
