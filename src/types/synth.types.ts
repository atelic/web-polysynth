export type WaveformType = 'sine' | 'square' | 'triangle' | 'sawtooth'
export type LFOWaveform = 'sine' | 'triangle' | 'square' | 'sawtooth'
export type NoiseType = 'white' | 'pink'
export type ModulationTarget = 'filterCutoff' | 'pitch' | 'pulseWidth' | 'amplitude'
export type FilterType = 'lowpass' | 'bandpass' | 'highpass' | 'notch'
export type FilterSlope = 12 | 24
export type ArpPattern = 'up' | 'down' | 'upDown' | 'random'
export type ArpRate = '1/4' | '1/8' | '1/16' | '1/32'
export type PresetCategory = 'bass' | 'lead' | 'pad' | 'fx' | 'user'

export type NoteName = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B'

export interface KeyConfig {
  code: string
  noteName: NoteName
  isBlack: boolean
  frequencies: Record<number, number>
}

export interface EffectParams {
  highpass: {
    frequency: number
    Q: number
  }
  reverb: {
    decay: number
    wet: number
  }
  delay: {
    time: number
    feedback: number
    wet: number
  }
  distortion: {
    amount: number
    wet: number
  }
}

export interface MasterParams {
  volume: number
  octave: number
  mono: boolean
}

// LFO Parameters
export interface LFOParams {
  rate: number // 0.1-20 Hz
  depth: number // 0-1
  waveform: LFOWaveform
}

export interface ModulationRouting {
  target: ModulationTarget
  amount: number // 0-1, scaled by the LFO depth
}

// Oscillator Parameters
export interface OscillatorParams {
  waveform: WaveformType
  level: number // 0-1
  pulseWidth: number // 0.05-0.95, the duty cycle of square waves
  osc2Waveform: WaveformType
  osc2Level: number // 0-1
  osc2Semitones: number // -24 to 24
  osc2Cents: number // -50 to 50
  unisonVoices: number // 1-16 copies of each oscillator, where 1 is off
  unisonDetune: number // 0-50, how far the outer copies are detuned, in cents
  unisonSpread: number // 0-1, stereo width
  subOscLevel: number // 0-1
  subOscOctave: -1 | -2
  noiseLevel: number // 0-1
  noiseType: NoiseType
}

// Glide/Portamento
export interface GlideParams {
  enabled: boolean
  time: number // 0-2 seconds
}

// Pitch Bend
export interface PitchBendParams {
  value: number // -1 to 1
  range: number // semitones (default 2)
}

// Main filter, one per voice
export interface FilterParams {
  type: FilterType
  slope: FilterSlope
  frequency: number
  Q: number
  keyTracking: number // 0-1, how far the cutoff follows the note
}

export interface EnvelopeParams {
  attack: number // seconds
  decay: number // seconds
  sustain: number // 0-1
  release: number // seconds
}

export interface FilterEnvelopeParams extends EnvelopeParams {
  amount: number // -1 to 1, cutoff modulation depth
  pitchAmount: number // -1 to 1, pitch modulation depth
}

// Additional Effects
export interface ChorusParams {
  rate: number // 0.1-10 Hz
  depth: number // 0-1
  wet: number // 0-1
}

export interface PhaserParams {
  rate: number // 0.1-10 Hz
  depth: number // 0-1
  wet: number // 0-1
}

// Arpeggiator
export interface ArpeggiatorParams {
  enabled: boolean
  pattern: ArpPattern
  rate: ArpRate
  octaves: 1 | 2 | 3
}

// Tempo
export interface TempoParams {
  bpm: number // 40-240
}

// Preset System
export interface Preset {
  id: string
  name: string
  category: PresetCategory
  params: SynthPresetParams
}

export interface SynthPresetParams {
  /** Missing in presets saved before the filter and envelopes moved into each voice */
  version: 2
  master: MasterParams
  effects: EffectParams
  oscillator: OscillatorParams
  lfo: LFOParams
  modRouting: ModulationRouting[]
  glide: GlideParams
  filter: FilterParams
  ampEnvelope: EnvelopeParams
  filterEnvelope: FilterEnvelopeParams
  chorus: ChorusParams
  phaser: PhaserParams
  arpeggiator: ArpeggiatorParams
  tempo: TempoParams
  pitchBendRange: number
}

export const DEFAULT_MASTER_PARAMS: MasterParams = {
  volume: -12,
  octave: 3,
  mono: false,
}

export const DEFAULT_EFFECT_PARAMS: EffectParams = {
  highpass: {
    frequency: 20,
    Q: 1,
  },
  reverb: {
    decay: 1.5,
    wet: 0,
  },
  delay: {
    time: 0.25,
    feedback: 0.3,
    wet: 0,
  },
  distortion: {
    amount: 0,
    wet: 0.5,
  },
}

export const DEFAULT_LFO_PARAMS: LFOParams = {
  rate: 2,
  depth: 0,
  waveform: 'sine',
}

export const DEFAULT_MOD_ROUTING: ModulationRouting[] = [
  { target: 'filterCutoff', amount: 0 },
  { target: 'pitch', amount: 0 },
  { target: 'pulseWidth', amount: 0 },
  { target: 'amplitude', amount: 0 },
]

export const DEFAULT_OSCILLATOR_PARAMS: OscillatorParams = {
  waveform: 'sawtooth',
  level: 1,
  pulseWidth: 0.5,
  osc2Waveform: 'sawtooth',
  osc2Level: 0,
  osc2Semitones: 0,
  osc2Cents: 0,
  unisonVoices: 1,
  unisonDetune: 15,
  unisonSpread: 0.6,
  subOscLevel: 0,
  subOscOctave: -1,
  noiseLevel: 0,
  noiseType: 'white',
}

export const DEFAULT_GLIDE_PARAMS: GlideParams = {
  enabled: false,
  time: 0.1,
}

export const DEFAULT_PITCH_BEND_PARAMS: PitchBendParams = {
  value: 0,
  range: 2,
}

export const DEFAULT_FILTER_PARAMS: FilterParams = {
  type: 'lowpass',
  slope: 12,
  frequency: 20000,
  Q: 1,
  keyTracking: 0,
}

export const DEFAULT_AMP_ENVELOPE_PARAMS: EnvelopeParams = {
  attack: 0.01,
  decay: 0.1,
  sustain: 0.9,
  release: 0.3,
}

export const DEFAULT_FILTER_ENVELOPE_PARAMS: FilterEnvelopeParams = {
  attack: 0.01,
  decay: 0.2,
  sustain: 0.5,
  release: 0.3,
  amount: 0,
  pitchAmount: 0,
}

export const DEFAULT_CHORUS_PARAMS: ChorusParams = {
  rate: 1.5,
  depth: 0.5,
  wet: 0,
}

export const DEFAULT_PHASER_PARAMS: PhaserParams = {
  rate: 0.5,
  depth: 0.5,
  wet: 0,
}

export const DEFAULT_ARPEGGIATOR_PARAMS: ArpeggiatorParams = {
  enabled: false,
  pattern: 'up',
  rate: '1/8',
  octaves: 1,
}

export const DEFAULT_TEMPO_PARAMS: TempoParams = {
  bpm: 120,
}

export const DEFAULT_PITCH_BEND_RANGE = 2
