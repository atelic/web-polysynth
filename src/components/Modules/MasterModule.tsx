import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { Knob, OctaveDisplay, ToggleButton } from '../Controls'
import { DEFAULT_MASTER_PARAMS } from '../../types/synth.types'

interface MasterModuleProps {
  volume: number
  octave: number
  mono: boolean
  onVolumeChange: (value: number) => void
  onOctaveChange: (octave: number) => void
  onMonoChange: (mono: boolean) => void
  className?: string
}

export const MasterModule = memo(function MasterModule({
  volume,
  octave,
  mono,
  onVolumeChange,
  onOctaveChange,
  onMonoChange,
  className = '',
}: MasterModuleProps) {
  return (
    <ModulePanel
      title="Master"
      className={className}
      panelId="master"
      summary={`${volume.toFixed(0)}dB · Oct ${octave} · ${mono ? 'Mono' : 'Poly'}`}
    >
      <div className="master-controls">
        <Knob
          value={volume}
          min={-60}
          max={0}
          onChange={onVolumeChange}
          size="sm"
          label="Volume"
          unit="dB"
          displayValue={(v) => v.toFixed(0)}
          defaultValue={DEFAULT_MASTER_PARAMS.volume}
        />
        <OctaveDisplay octave={octave} onOctaveChange={onOctaveChange} />
        <ToggleButton label="Mono" value={mono} onChange={onMonoChange} />
      </div>
    </ModulePanel>
  )
})
