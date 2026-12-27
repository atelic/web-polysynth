import {
  SynthPresetParams,
  EnvelopeParams,
  FilterEnvelopeParams,
  FilterParams,
  OscillatorParams,
  LFOWaveform,
  ModulationTarget,
  ArpPattern,
  ArpRate,
  PresetCategory,
  ArpeggiatorParams,
  Preset,
} from '../types/synth.types'
import { EnvelopePosition } from '../audio/VoiceEnvelope'

export type EnvelopeName = 'ampEnvelope' | 'filterEnvelope'

export interface SynthStateContextValue {
  params: SynthPresetParams
  pitchBendValue: number
  /** Keys whose notes are on, whether they are down or on hold */
  activeKeys: Set<string>
  hold: boolean
  isInitialized: boolean
  isPlaying: boolean

  tempo: {
    bpm: number
    isPlaying: boolean
  }

  arpeggiator: {
    params: ArpeggiatorParams
  }

  presets: {
    presets: Preset[]
    currentPresetId: string | null
  }
}

export interface SynthActionsContextValue {
  initializeAudio: () => Promise<void>

  handleNoteOn: (code: string) => void
  handleNoteOff: (code: string) => void
  /** While on, notes keep playing after their keys are let go */
  toggleHold: () => void
  handleOctaveChange: (direction: 'up' | 'down') => void

  setVolume: (value: number) => void
  setOctave: (octave: number) => void
  setMonoMode: (enabled: boolean) => void

  /** These take only the values that changed */
  setOscillator: (changed: Partial<OscillatorParams>) => void
  setFilter: (changed: Partial<FilterParams>) => void
  setAmpEnvelope: (changed: Partial<EnvelopeParams>) => void
  setFilterEnvelope: (changed: Partial<FilterEnvelopeParams>) => void
  getEnvelopePosition: (name: EnvelopeName) => EnvelopePosition | null

  setGlideEnabled: (enabled: boolean) => void
  setGlideTime: (time: number) => void
  setPitchBend: (value: number) => void
  setPitchBendRange: (range: number) => void

  setLFORate: (rate: number) => void
  setLFODepth: (depth: number) => void
  setLFOWaveform: (waveform: LFOWaveform) => void
  setModRouting: (target: ModulationTarget, amount: number) => void

  setHighpassFrequency: (frequency: number) => void
  setHighpassQ: (q: number) => void

  setDistortionAmount: (amount: number) => void
  setDistortionWet: (wet: number) => void
  setChorusRate: (rate: number) => void
  setChorusDepth: (depth: number) => void
  setChorusWet: (wet: number) => void
  setPhaserRate: (rate: number) => void
  setPhaserDepth: (depth: number) => void
  setPhaserWet: (wet: number) => void
  setDelayTime: (time: number) => void
  setDelayFeedback: (feedback: number) => void
  setDelayWet: (wet: number) => void
  setReverbDecay: (decay: number) => void
  setReverbWet: (wet: number) => void

  getMeterLevel: () => number
  getWaveformData: () => Float32Array
  getFFTData: () => Float32Array

  setBpm: (bpm: number) => void
  tapTempo: () => void
  toggleTransport: () => void
  startTransport: () => void
  stopTransport: () => void
  getNoteTime: (rate: ArpRate) => number

  setArpEnabled: (enabled: boolean) => void
  setArpPattern: (pattern: ArpPattern) => void
  setArpRate: (rate: ArpRate) => void
  setArpOctaves: (octaves: 1 | 2 | 3) => void
  clearArpNotes: () => void

  loadPreset: (id: string) => SynthPresetParams | null
  savePreset: (name: string, category: PresetCategory, params: SynthPresetParams) => void
  deletePreset: (id: string) => boolean
  initPreset: () => SynthPresetParams
  isUserPreset: (id: string) => boolean
  handleReset: () => void
  getCurrentParams: () => SynthPresetParams
}

export type SynthContextValue = SynthStateContextValue & SynthActionsContextValue
