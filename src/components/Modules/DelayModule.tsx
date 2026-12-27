import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { formatMix, formatPercent, formatTime } from '../../utils'
import { Knob } from '../Controls'
import { DEFAULT_EFFECT_PARAMS } from '../../types/synth.types'

interface DelayModuleProps {
  time: number
  feedback: number
  wet: number
  onTimeChange: (value: number) => void
  onFeedbackChange: (value: number) => void
  onWetChange: (value: number) => void
  className?: string
}

export const DelayModule = memo(function DelayModule({
  time,
  feedback,
  wet,
  onTimeChange,
  onFeedbackChange,
  onWetChange,
  className = '',
}: DelayModuleProps) {
  return (
    <ModulePanel
      title="Delay"
      className={className}
      panelId="delay"
      summary={formatMix(wet)}
      titleExtra={
        <div className="grid grid-cols-[1fr_0.7fr] gap-1.5" aria-hidden="true">
          <div className="h-1 rounded-full bg-ableton-bg">
            <div
              className="h-full rounded-full bg-ableton-accent"
              style={{ width: `${Math.min(100, Math.max(8, time * 100))}%` }}
            />
          </div>
          <div className="h-1 rounded-full bg-ableton-bg">
            <div
              className="h-full rounded-full bg-ableton-green"
              style={{ width: `${Math.round(feedback * 100)}%` }}
            />
          </div>
        </div>
      }
    >
      <div className="control-row control-row--3">
        <Knob
          value={time}
          min={0.01}
          max={1}
          onChange={onTimeChange}
          label="Time"
          size="sm"
          displayValue={formatTime}
          defaultValue={DEFAULT_EFFECT_PARAMS.delay.time}
        />
        <Knob
          value={feedback}
          min={0}
          max={0.9}
          onChange={onFeedbackChange}
          label="Fdbk"
          size="sm"
          displayValue={formatPercent}
          defaultValue={DEFAULT_EFFECT_PARAMS.delay.feedback}
        />
        <Knob
          value={wet}
          min={0}
          max={1}
          onChange={onWetChange}
          label="Mix"
          size="sm"
          displayValue={formatPercent}
          defaultValue={DEFAULT_EFFECT_PARAMS.delay.wet}
        />
      </div>
    </ModulePanel>
  )
})
