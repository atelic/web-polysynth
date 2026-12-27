import {
  FilterEnvelopeParams,
  FilterParams,
  ModulationRouting,
  SynthPresetParams,
  DEFAULT_AMP_ENVELOPE_PARAMS,
  DEFAULT_ARPEGGIATOR_PARAMS,
  DEFAULT_CHORUS_PARAMS,
  DEFAULT_EFFECT_PARAMS,
  DEFAULT_FILTER_ENVELOPE_PARAMS,
  DEFAULT_FILTER_PARAMS,
  DEFAULT_GLIDE_PARAMS,
  DEFAULT_LFO_PARAMS,
  DEFAULT_MASTER_PARAMS,
  DEFAULT_MOD_ROUTING,
  DEFAULT_OSCILLATOR_PARAMS,
  DEFAULT_PHASER_PARAMS,
  DEFAULT_PITCH_BEND_RANGE,
  DEFAULT_TEMPO_PARAMS,
} from '../types/synth.types'
import { AUDIO_CONSTANTS } from '../constants/audio'

type Fields = Record<string, unknown>

const asFields = (value: unknown): Fields =>
  value && typeof value === 'object' ? (value as Fields) : {}

/** Keeps the known fields that have the right type, and fills in the rest with defaults. */
function pick<T extends object>(value: unknown, defaults: T): T {
  const fields = asFields(value)
  const result = { ...defaults }
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    if (typeof fields[key] === typeof defaults[key]) result[key] = fields[key] as T[typeof key]
  }
  return result
}

/** What version 1 modulation added to the cutoff at full amount, in Hz */
const V1_ENVELOPE_HZ = 8000
const V1_LFO_HZ = 5000

/** Octaves between a cutoff and the same cutoff with some Hz added */
const octavesAbove = (frequency: number, hz: number) => Math.log2((frequency + hz) / frequency)

/**
 * Version 1 had a fixed amp decay and sustain, and moved the cutoff by a number of Hz instead of
 * octaves. Amounts are converted so that the cutoff still reaches the same peak and sustain points.
 */
function fromVersion1(params: Fields): Fields {
  const master = asFields(params.master)
  const effects = asFields(params.effects)
  const filter = pick<FilterParams>(effects.lowpass, DEFAULT_FILTER_PARAMS)
  const envelope = pick<FilterEnvelopeParams>(params.filterEnvelope, DEFAULT_FILTER_ENVELOPE_PARAMS)
  const lfo = pick(params.lfo, DEFAULT_LFO_PARAMS)

  const peakHz = envelope.amount * V1_ENVELOPE_HZ
  const peakOctaves = octavesAbove(filter.frequency, peakHz)
  const sustain =
    peakOctaves > 0
      ? octavesAbove(filter.frequency, peakHz * envelope.sustain) / peakOctaves
      : envelope.sustain

  const routes = Array.isArray(params.modRouting) ? params.modRouting.map(asFields) : []
  const route = routes.find((r) => r.target === 'filterCutoff')
  const lfoAmount = route?.enabled && typeof route.amount === 'number' ? route.amount : 0
  const lfoOctaves = octavesAbove(filter.frequency, lfo.depth * lfoAmount * V1_LFO_HZ)
  const newLfoAmount =
    lfo.depth > 0 ? (lfoOctaves * 1200) / AUDIO_CONSTANTS.LFO_FILTER_MAX_CENTS / lfo.depth : 0

  return {
    ...params,
    oscillator: {
      ...asFields(params.oscillator),
      waveform: master.waveform ?? asFields(params.oscillator).waveform,
    },
    filter,
    ampEnvelope: { ...DEFAULT_AMP_ENVELOPE_PARAMS, attack: master.attack, release: master.release },
    filterEnvelope: {
      ...envelope,
      sustain,
      amount: Math.min(1, (peakOctaves * 1200) / AUDIO_CONSTANTS.FILTER_ENV_MAX_CENTS),
    },
    modRouting: [{ target: 'filterCutoff', amount: Math.min(1, newLfoAmount) }],
  }
}

/** Makes any saved preset complete, whichever version of the app it was saved with. */
export function migratePresetParams(saved: unknown): SynthPresetParams {
  const fields = asFields(saved)
  const params = fields.version === 2 ? fields : fromVersion1(fields)
  const effects = asFields(params.effects)
  const routes = Array.isArray(params.modRouting) ? params.modRouting.map(asFields) : []

  return {
    version: 2,
    master: pick(params.master, DEFAULT_MASTER_PARAMS),
    effects: {
      highpass: pick(effects.highpass, DEFAULT_EFFECT_PARAMS.highpass),
      reverb: pick(effects.reverb, DEFAULT_EFFECT_PARAMS.reverb),
      delay: pick(effects.delay, DEFAULT_EFFECT_PARAMS.delay),
      distortion: pick(effects.distortion, DEFAULT_EFFECT_PARAMS.distortion),
    },
    oscillator: pick(params.oscillator, DEFAULT_OSCILLATOR_PARAMS),
    lfo: pick(params.lfo, DEFAULT_LFO_PARAMS),
    modRouting: DEFAULT_MOD_ROUTING.map((route) =>
      pick<ModulationRouting>(
        routes.find((r) => r.target === route.target),
        route
      )
    ),
    glide: pick(params.glide, DEFAULT_GLIDE_PARAMS),
    filter: pick(params.filter, DEFAULT_FILTER_PARAMS),
    ampEnvelope: pick(params.ampEnvelope, DEFAULT_AMP_ENVELOPE_PARAMS),
    filterEnvelope: pick(params.filterEnvelope, DEFAULT_FILTER_ENVELOPE_PARAMS),
    chorus: pick(params.chorus, DEFAULT_CHORUS_PARAMS),
    phaser: pick(params.phaser, DEFAULT_PHASER_PARAMS),
    arpeggiator: pick(params.arpeggiator, DEFAULT_ARPEGGIATOR_PARAMS),
    tempo: pick(params.tempo, DEFAULT_TEMPO_PARAMS),
    pitchBendRange:
      typeof params.pitchBendRange === 'number' ? params.pitchBendRange : DEFAULT_PITCH_BEND_RANGE,
  }
}
