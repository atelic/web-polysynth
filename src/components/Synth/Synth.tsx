import { useCallback, useState } from 'react'
import { useSynth } from '../../context'
import { useKeyboard } from '../../hooks/useKeyboard'
import { setAllMinimized, useAllMinimized } from '../../hooks/useMinimizedPanels'
import { VisualizerErrorBoundary } from '../ErrorBoundary'
import { Keyboard } from '../Keyboard'
import {
  MasterModule,
  EnvelopeModule,
  FilterModule,
  ReverbModule,
  DelayModule,
  DistortionModule,
  OscillatorModule,
  LFOModule,
  PitchModule,
  ChorusModule,
  PhaserModule,
  TempoModule,
  ArpeggiatorModule,
} from '../Modules'
import { VUMeter, WaveformDisplay, SpectrumAnalyzer } from '../Visualizers'
import { PresetManager } from '../Presets'
import { Knob } from '../Controls'
import { formatSigned, formatSignedPercent } from '../../utils'
import { AUDIO_CONSTANTS } from '../../constants/audio'
import {
  DEFAULT_AMP_ENVELOPE_PARAMS,
  DEFAULT_FILTER_ENVELOPE_PARAMS,
} from '../../types/synth.types'

type BootState = 'idle' | 'starting' | 'error'

function StartOverlay({ onStart }: { onStart: () => Promise<void> }) {
  const [bootState, setBootState] = useState<BootState>('idle')
  const [errorMessage, setErrorMessage] = useState('')

  const handleStart = async () => {
    if (bootState === 'starting') return

    setBootState('starting')
    setErrorMessage('')

    try {
      await onStart()
    } catch (error) {
      console.error('Unable to start audio engine:', error)
      setErrorMessage(error instanceof Error ? error.message : 'Audio could not be started.')
      setBootState('error')
    }
  }

  const statusLabel =
    bootState === 'starting'
      ? 'Starting audio engine'
      : bootState === 'error'
        ? 'Audio engine unavailable'
        : 'Audio engine offline'

  return (
    <div className="start-room min-h-[100dvh] bg-ableton-bg px-4 py-4">
      <div className="power-console">
        <div className="power-console__rail" aria-hidden="true" />
        <div className="power-console__face">
          <div className="power-console__identity">
            <h1 className="start-title">Contour</h1>
            <p className="start-copy">A synth for your browser.</p>
          </div>
          <div className="power-console__controls">
            <div role="status" className="start-display">
              <span
                className={`status-dot ${bootState === 'starting' ? 'status-dot--starting' : 'status-dot--idle'}`}
              />
              <span>{statusLabel}</span>
            </div>
            <button
              type="button"
              onClick={handleStart}
              className="power-switch"
              disabled={bootState === 'starting'}
            >
              <span className="power-switch__lamp" />
              <span>
                {bootState === 'starting'
                  ? 'Starting'
                  : bootState === 'error'
                    ? 'Try again'
                    : 'Power on'}
              </span>
            </button>
            {bootState === 'error' ? (
              <p className="start-error" role="alert">
                {errorMessage}
              </p>
            ) : null}
          </div>
        </div>
        <div className="power-console__rail" aria-hidden="true" />
      </div>
    </div>
  )
}

type MobilePanel = 'voice' | 'shape' | 'mod' | 'fx'

const MOBILE_PANELS: { id: MobilePanel; label: string }[] = [
  { id: 'voice', label: 'Voice' },
  { id: 'shape', label: 'Shape' },
  { id: 'mod', label: 'Mod / Arp' },
  { id: 'fx', label: 'Effects' },
]

function SynthUI() {
  const synth = useSynth()
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>('voice')
  const allMinimized = useAllMinimized()

  const { getEnvelopePosition } = synth
  const getAmpPosition = useCallback(
    () => getEnvelopePosition('ampEnvelope'),
    [getEnvelopePosition]
  )
  const getFilterPosition = useCallback(
    () => getEnvelopePosition('filterEnvelope'),
    [getEnvelopePosition]
  )

  useKeyboard({
    onNoteOn: synth.handleNoteOn,
    onNoteOff: synth.handleNoteOff,
    onOctaveChange: synth.handleOctaveChange,
    onToggleHold: synth.toggleHold,
    enabled: synth.isInitialized,
  })

  return (
    <div className="synth-shell min-h-[100dvh] bg-ableton-bg p-2 sm:p-3">
      <div className="synth-chassis">
        <header className="synth-header">
          <div className="brand-block">
            <h1 className="brand-title">Contour</h1>
          </div>
          <div className="preset-strip">
            <PresetManager
              presets={synth.presets.presets}
              currentPresetId={synth.presets.currentPresetId}
              onLoadPreset={synth.loadPreset}
              onSavePreset={synth.savePreset}
              onDeletePreset={synth.deletePreset}
              onInitPreset={synth.initPreset}
              onReset={synth.handleReset}
              getCurrentParams={synth.getCurrentParams}
              isUserPreset={synth.isUserPreset}
            />
          </div>
          <div className="scope-cluster">
            <div className="signal-readout">
              <span className="signal-readout__status">
                <span className="status-dot" />
                {synth.isPlaying ? 'Signal' : 'Ready'}
              </span>
              <span className="signal-readout__tempo">
                <strong>{Math.round(synth.tempo.bpm)}</strong>
                <small>BPM</small>
              </span>
            </div>
            <VisualizerErrorBoundary name="Waveform">
              <WaveformDisplay
                getWaveformData={synth.getWaveformData}
                isPlaying={synth.isInitialized}
                compact
              />
            </VisualizerErrorBoundary>
            <VisualizerErrorBoundary name="Spectrum">
              <SpectrumAnalyzer
                getFFTData={synth.getFFTData}
                isActive={synth.isInitialized}
                compact
              />
            </VisualizerErrorBoundary>
            <VisualizerErrorBoundary name="VU Meter">
              <VUMeter
                getMeterLevel={synth.getMeterLevel}
                isPlaying={synth.isInitialized}
                compact
              />
            </VisualizerErrorBoundary>
          </div>
        </header>

        <nav className="mobile-panel-nav" aria-label="Synth control banks">
          {MOBILE_PANELS.map((panel) => (
            <button
              key={panel.id}
              className={mobilePanel === panel.id ? 'is-active' : ''}
              onClick={() => setMobilePanel(panel.id)}
              aria-pressed={mobilePanel === panel.id}
            >
              {panel.label}
            </button>
          ))}
        </nav>

        <div className="module-rack">
          <section
            className={`instrument-bank bank-voice ${mobilePanel === 'voice' ? 'is-active' : ''}`}
            aria-label="Voice controls"
          >
            <PitchModule
              className="rack-pitch"
              glideParams={synth.params.glide}
              pitchBendValue={synth.pitchBendValue}
              pitchBendRange={synth.params.pitchBendRange}
              onGlideEnabledChange={synth.setGlideEnabled}
              onGlideTimeChange={synth.setGlideTime}
              onPitchBendChange={synth.setPitchBend}
              onPitchBendRangeChange={synth.setPitchBendRange}
            />
            <OscillatorModule
              className="rack-oscillator"
              params={synth.params.oscillator}
              onChange={synth.setOscillator}
            />
            <MasterModule
              className="rack-master"
              volume={synth.params.master.volume}
              octave={synth.params.master.octave}
              mono={synth.params.master.mono}
              onVolumeChange={synth.setVolume}
              onOctaveChange={synth.setOctave}
              onMonoChange={synth.setMonoMode}
            />
          </section>

          <section
            className={`instrument-bank bank-shape ${mobilePanel === 'shape' ? 'is-active' : ''}`}
            aria-label="Filter and envelope controls"
          >
            <FilterModule
              className="rack-filter"
              params={synth.params.filter}
              highpassFreq={synth.params.effects.highpass.frequency}
              highpassQ={synth.params.effects.highpass.Q}
              onChange={synth.setFilter}
              onHighpassFreqChange={synth.setHighpassFrequency}
              onHighpassQChange={synth.setHighpassQ}
            />
            <EnvelopeModule
              className="rack-amp-envelope"
              panelId="amp-envelope"
              title="Amp envelope"
              params={synth.params.ampEnvelope}
              defaults={DEFAULT_AMP_ENVELOPE_PARAMS}
              onChange={synth.setAmpEnvelope}
              getPosition={getAmpPosition}
            />
            <EnvelopeModule
              className="rack-filter-envelope"
              panelId="filter-envelope"
              title="Filter envelope"
              params={synth.params.filterEnvelope}
              defaults={DEFAULT_FILTER_ENVELOPE_PARAMS}
              onChange={synth.setFilterEnvelope}
              getPosition={getFilterPosition}
            >
              <Knob
                label="Cutoff"
                name="Filter envelope to cutoff"
                hint="How far the envelope moves the cutoff, up or down."
                value={synth.params.filterEnvelope.amount}
                min={-1}
                max={1}
                onChange={(amount) => synth.setFilterEnvelope({ amount })}
                size="sm"
                displayValue={formatSignedPercent}
                defaultValue={DEFAULT_FILTER_ENVELOPE_PARAMS.amount}
              />
              <Knob
                label="Pitch"
                name="Filter envelope to pitch"
                hint="How far the envelope moves the pitch. Try it for drums and zaps."
                value={synth.params.filterEnvelope.pitchAmount}
                min={-1}
                max={1}
                onChange={(pitchAmount) => synth.setFilterEnvelope({ pitchAmount })}
                size="sm"
                displayValue={(v) =>
                  `${formatSigned((v * AUDIO_CONSTANTS.PITCH_ENV_MAX_CENTS) / 100)}st`
                }
                defaultValue={DEFAULT_FILTER_ENVELOPE_PARAMS.pitchAmount}
              />
            </EnvelopeModule>
          </section>

          <section
            className={`instrument-bank bank-mod ${mobilePanel === 'mod' ? 'is-active' : ''}`}
            aria-label="Modulation and arpeggiator controls"
          >
            <LFOModule
              className="rack-lfo"
              lfoParams={synth.params.lfo}
              modRouting={synth.params.modRouting}
              onRateChange={synth.setLFORate}
              onDepthChange={synth.setLFODepth}
              onWaveformChange={synth.setLFOWaveform}
              onRoutingChange={synth.setModRouting}
            />
            <TempoModule
              className="rack-tempo"
              bpm={synth.tempo.bpm}
              isPlaying={synth.tempo.isPlaying}
              onBpmChange={synth.setBpm}
              onTapTempo={synth.tapTempo}
              onToggleTransport={synth.toggleTransport}
            />
            <ArpeggiatorModule
              className="rack-arpeggiator"
              params={synth.arpeggiator.params}
              onEnabledChange={synth.setArpEnabled}
              onPatternChange={synth.setArpPattern}
              onRateChange={synth.setArpRate}
              onOctavesChange={synth.setArpOctaves}
            />
          </section>

          <section
            className={`instrument-bank bank-fx ${mobilePanel === 'fx' ? 'is-active' : ''}`}
            aria-label="Effects controls"
          >
            <DistortionModule
              className="rack-distortion"
              amount={synth.params.effects.distortion.amount}
              wet={synth.params.effects.distortion.wet}
              onAmountChange={synth.setDistortionAmount}
              onWetChange={synth.setDistortionWet}
            />
            <ChorusModule
              className="rack-chorus"
              params={synth.params.chorus}
              onRateChange={synth.setChorusRate}
              onDepthChange={synth.setChorusDepth}
              onWetChange={synth.setChorusWet}
            />
            <PhaserModule
              className="rack-phaser"
              params={synth.params.phaser}
              onRateChange={synth.setPhaserRate}
              onDepthChange={synth.setPhaserDepth}
              onWetChange={synth.setPhaserWet}
            />
            <DelayModule
              className="rack-delay"
              time={synth.params.effects.delay.time}
              feedback={synth.params.effects.delay.feedback}
              wet={synth.params.effects.delay.wet}
              onTimeChange={synth.setDelayTime}
              onFeedbackChange={synth.setDelayFeedback}
              onWetChange={synth.setDelayWet}
            />
            <ReverbModule
              className="rack-reverb"
              decay={synth.params.effects.reverb.decay}
              wet={synth.params.effects.reverb.wet}
              onDecayChange={synth.setReverbDecay}
              onWetChange={synth.setReverbWet}
            />
          </section>
        </div>

        <div className="rack-strip">
          <button
            type="button"
            className="hold-button"
            title={
              synth.hold ? 'Stop holding notes (C)' : 'Keep notes playing after you let go (C)'
            }
            aria-pressed={synth.hold}
            onClick={synth.toggleHold}
          >
            <span className="hold-button__lamp" aria-hidden="true" />
            Hold
          </button>
          <div className="signal-path" aria-hidden="true">
            <span>OSC</span>
            <i />
            <span>FILTER</span>
            <i />
            <span>AMP</span>
            <i />
            <span>FX</span>
            <i />
            <span>OUT</span>
          </div>
          <button
            type="button"
            className="rack-strip__toggle"
            onClick={() => setAllMinimized(!allMinimized)}
          >
            {allMinimized ? 'Expand panels' : 'Minimize panels'}
          </button>
        </div>

        <div className="keybed-stage">
          <Keyboard
            activeKeys={synth.activeKeys}
            onNoteOn={synth.handleNoteOn}
            onNoteOff={synth.handleNoteOff}
          />
        </div>

        <footer className="synth-footer">
          <span>Atelic Instruments · Contour</span>
          <span className="synth-footer__tips">
            <span>Shift + drag for fine control</span>
            <span>Double-click to reset</span>
          </span>
        </footer>
      </div>
    </div>
  )
}

export function Synth() {
  const synth = useSynth()

  if (!synth.isInitialized) {
    return <StartOverlay onStart={synth.initializeAudio} />
  }

  return <SynthUI />
}
