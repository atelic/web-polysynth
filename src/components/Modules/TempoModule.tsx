import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { Knob } from '../Controls'
import { DEFAULT_TEMPO_PARAMS } from '../../types/synth.types'

interface TempoModuleProps {
  bpm: number
  isPlaying: boolean
  onBpmChange: (bpm: number) => void
  onTapTempo: () => void
  onToggleTransport: () => void
  className?: string
}

export const TempoModule = memo(function TempoModule({
  bpm,
  isPlaying,
  onBpmChange,
  onTapTempo,
  onToggleTransport,
  className = '',
}: TempoModuleProps) {
  return (
    <ModulePanel
      title="Tempo"
      className={className}
      panelId="tempo"
      summary={`${Math.round(bpm)} BPM`}
    >
      <div className="tempo-controls">
        {/* BPM Display and Control */}
        <Knob
          label="BPM"
          value={bpm}
          min={40}
          max={240}
          onChange={onBpmChange}
          size="sm"
          displayValue={(v: number) => `${Math.round(v)}`}
          defaultValue={DEFAULT_TEMPO_PARAMS.bpm}
        />

        {/* Transport and Tap */}
        <div className="tempo-buttons">
          <button
            type="button"
            className="panel-button"
            aria-pressed={isPlaying}
            onClick={onToggleTransport}
          >
            {isPlaying ? 'Stop' : 'Play'}
          </button>
          <button type="button" className="panel-button" onClick={onTapTempo}>
            Tap
          </button>
        </div>
      </div>
    </ModulePanel>
  )
})
