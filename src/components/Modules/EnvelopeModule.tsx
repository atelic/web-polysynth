import { ReactNode } from 'react'
import { EnvelopePosition } from '../../audio/VoiceEnvelope'
import { MinimizablePanel } from '../../hooks/useMinimizedPanels'
import { EnvelopeParams } from '../../types/synth.types'
import { formatPercent, formatTime } from '../../utils'
import { ENVELOPE_RANGES, ENVELOPE_SCALE } from '../../utils/envelope'
import { Knob } from '../Controls'
import { EnvelopeDisplay } from '../Envelope'
import { ModulePanel } from '../Layout/ModulePanel'

interface EnvelopeModuleProps {
  title: string
  panelId: MinimizablePanel
  params: EnvelopeParams
  defaults: EnvelopeParams
  onChange: (changed: Partial<EnvelopeParams>) => void
  getPosition: () => EnvelopePosition | null
  /** Knobs for what the envelope is sent to */
  children?: ReactNode
  className?: string
}

const STAGES = [
  { name: 'attack', label: 'Attack' },
  { name: 'decay', label: 'Decay' },
  { name: 'sustain', label: 'Sustain' },
  { name: 'release', label: 'Release' },
] as const

export function EnvelopeModule({
  title,
  panelId,
  params,
  defaults,
  onChange,
  getPosition,
  children,
  className = '',
}: EnvelopeModuleProps) {
  const summary = [
    `A ${formatTime(params.attack)}`,
    `D ${formatTime(params.decay)}`,
    `S ${formatPercent(params.sustain)}`,
    `R ${formatTime(params.release)}`,
  ].join('  ')

  return (
    <ModulePanel title={title} className={className} panelId={panelId} summary={summary}>
      <div className="envelope-controls">
        <EnvelopeDisplay
          label={title}
          params={params}
          defaults={defaults}
          onChange={onChange}
          getPosition={getPosition}
        />
        <div className="envelope-knobs">
          {STAGES.map(({ name, label }) => (
            <Knob
              key={name}
              label={label}
              value={params[name]}
              {...(name === 'sustain'
                ? { min: 0, max: 1, displayValue: formatPercent }
                : { ...ENVELOPE_RANGES[name], scale: ENVELOPE_SCALE, displayValue: formatTime })}
              onChange={(value) => onChange({ [name]: value })}
              size="sm"
              defaultValue={defaults[name]}
            />
          ))}
          {children}
        </div>
      </div>
    </ModulePanel>
  )
}
