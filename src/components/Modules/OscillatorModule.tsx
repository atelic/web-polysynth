import { memo } from 'react'
import { ModulePanel } from '../Layout/ModulePanel'
import { formatPercent, formatSigned } from '../../utils'
import { Knob, WaveformSelector, SegmentedSelector, Stepper } from '../Controls'
import { AUDIO_CONSTANTS } from '../../constants/audio'
import { NoiseType, OscillatorParams, DEFAULT_OSCILLATOR_PARAMS } from '../../types/synth.types'

interface OscillatorModuleProps {
  params: OscillatorParams
  onChange: (changed: Partial<OscillatorParams>) => void
  className?: string
}

export const OscillatorModule = memo(function OscillatorModule({
  params,
  onChange,
  className = '',
}: OscillatorModuleProps) {
  const level = (name: 'level' | 'osc2Level' | 'subOscLevel' | 'noiseLevel', source: string) => (
    <Knob
      label="Level"
      name={`${source} level`}
      value={params[name]}
      min={0}
      max={1}
      onChange={(value) => onChange({ [name]: value })}
      size="sm"
      displayValue={formatPercent}
      defaultValue={DEFAULT_OSCILLATOR_PARAMS[name]}
    />
  )

  return (
    <ModulePanel title="Oscillators" className={className}>
      <div className="sound-sources">
        <div className="sound-source">
          <WaveformSelector
            label="Osc 1"
            value={params.waveform}
            onChange={(waveform) => onChange({ waveform })}
          />
          <div className="sound-source__knobs">
            {level('level', 'Osc 1')}
            <Knob
              label="Width"
              name="Pulse width"
              hint="Pulse width of square waves, on both oscillators."
              value={params.pulseWidth}
              min={0.05}
              max={0.95}
              onChange={(pulseWidth) => onChange({ pulseWidth })}
              size="sm"
              displayValue={formatPercent}
              defaultValue={DEFAULT_OSCILLATOR_PARAMS.pulseWidth}
            />
          </div>
        </div>

        <div className="sound-source">
          <WaveformSelector
            label="Osc 2"
            value={params.osc2Waveform}
            onChange={(osc2Waveform) => onChange({ osc2Waveform })}
          />
          <div className="sound-source__knobs">
            {level('osc2Level', 'Osc 2')}
            <Knob
              label="Tune"
              name="Osc 2 tune"
              value={params.osc2Semitones}
              min={-24}
              max={24}
              onChange={(osc2Semitones) => onChange({ osc2Semitones })}
              size="sm"
              displayValue={(v) => `${formatSigned(v)}st`}
              defaultValue={DEFAULT_OSCILLATOR_PARAMS.osc2Semitones}
            />
            <Knob
              label="Fine"
              name="Osc 2 fine tune"
              value={params.osc2Cents}
              min={-50}
              max={50}
              onChange={(osc2Cents) => onChange({ osc2Cents })}
              size="sm"
              displayValue={(v) => `${formatSigned(v)}ct`}
              defaultValue={DEFAULT_OSCILLATOR_PARAMS.osc2Cents}
            />
          </div>
        </div>

        <div className="sound-source sound-source--unison">
          <Stepper
            label="Unison"
            name="Unison voices"
            hint="Copies of both oscillators, stacked on every note."
            value={params.unisonVoices}
            min={1}
            max={AUDIO_CONSTANTS.UNISON_MAX_VOICES}
            onChange={(unisonVoices) => onChange({ unisonVoices })}
          />
          <div className="sound-source__knobs">
            <Knob
              label="Detune"
              name="Unison detune"
              hint="How far apart the unison voices are tuned."
              value={params.unisonDetune}
              min={0}
              max={AUDIO_CONSTANTS.UNISON_MAX_CENTS}
              onChange={(unisonDetune) => onChange({ unisonDetune })}
              size="sm"
              displayValue={(v) => `${Math.round(v)}ct`}
              defaultValue={DEFAULT_OSCILLATOR_PARAMS.unisonDetune}
            />
            <Knob
              label="Spread"
              name="Unison spread"
              hint="How wide the unison voices sit in stereo."
              value={params.unisonSpread}
              min={0}
              max={1}
              onChange={(unisonSpread) => onChange({ unisonSpread })}
              size="sm"
              displayValue={formatPercent}
              defaultValue={DEFAULT_OSCILLATOR_PARAMS.unisonSpread}
            />
          </div>
        </div>

        <div className="sound-source">
          <SegmentedSelector
            label="Sub"
            value={params.subOscOctave}
            options={[
              { value: -1 as const, label: '-1', name: 'One octave down' },
              { value: -2 as const, label: '-2', name: 'Two octaves down' },
            ]}
            onChange={(subOscOctave) => onChange({ subOscOctave })}
          />
          <div className="sound-source__knobs">{level('subOscLevel', 'Sub')}</div>
        </div>

        <div className="sound-source">
          <SegmentedSelector
            label="Noise"
            value={params.noiseType}
            options={[
              { value: 'white' as NoiseType, label: 'WHT', name: 'White noise' },
              { value: 'pink' as NoiseType, label: 'PNK', name: 'Pink noise' },
            ]}
            onChange={(noiseType) => onChange({ noiseType })}
          />
          <div className="sound-source__knobs">{level('noiseLevel', 'Noise')}</div>
        </div>
      </div>
    </ModulePanel>
  )
})
