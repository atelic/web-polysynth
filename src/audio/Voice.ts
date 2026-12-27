import * as Tone from 'tone'
import {
  EnvelopeParams,
  FilterEnvelopeParams,
  FilterParams,
  FilterSlope,
  OscillatorParams,
} from '../types/synth.types'
import { AUDIO_CONSTANTS } from '../constants/audio'
import { Connection } from './Connection'
import { UnisonSettings } from './UnisonStack'
import { VoiceEnvelope } from './VoiceEnvelope'
import { VoiceModulation, VoiceOscillator } from './VoiceOscillator'

/** Identifies who is holding a note (a key code, or the arpeggiator). */
export type NoteId = string

export interface VoiceParams {
  oscillator: OscillatorParams
  filter: FilterParams
  ampEnvelope: EnvelopeParams
  filterEnvelope: FilterEnvelopeParams
}

/** Key tracking leaves the cutoff alone at middle C. */
const KEY_TRACKING_CENTRE_HZ = 261.63

const RAMP = AUDIO_CONSTANTS.FAST_RAMP_TIME

const tuningCents = ({ osc2Semitones, osc2Cents }: OscillatorParams) =>
  Math.round(osc2Semitones) * 100 + osc2Cents

const subRatio = (octave: -1 | -2) => Math.pow(2, octave)

/** An oscillator that is turned down gets no copies, as they would only cost processing time. */
const unison = (params: OscillatorParams, level: number): UnisonSettings => ({
  voices: level > 0 ? params.unisonVoices : 1,
  detune: params.unisonDetune,
  spread: params.unisonSpread,
})

/** Fades a source to a level, and disconnects it while that is zero. */
const fadeLevel = (gain: Tone.Gain, connection: Connection, level: number) => {
  if (level > 0) connection.open()
  else connection.close(RAMP)
  gain.gain.rampTo(level, RAMP)
}

const rolloff = (slope: FilterSlope) => (slope === 24 ? -24 : -12)

/**
 * One complete subtractive voice:
 * oscillators, sub and noise -> filter (moved by its own envelope) -> amp envelope.
 *
 * A voice disconnects itself once its release has faded out, so only sounding notes cost anything.
 */
export class Voice {
  readonly ampEnvelope: VoiceEnvelope
  readonly filterEnvelope: VoiceEnvelope
  noteId: NoteId | null = null
  /** Increases with every note, so the lowest value is the least recently used voice. */
  order = 0

  private readonly pitch = new Tone.Signal({ value: 440, units: 'frequency' })
  private readonly cycle = new Tone.Signal(1 / 440)
  private readonly osc1: VoiceOscillator
  private readonly osc2: VoiceOscillator
  private readonly sub = new Tone.Oscillator({ type: 'sine', frequency: 0 })
  private readonly subPitch: Tone.Gain
  private readonly subLevel: Tone.Gain
  private readonly noise: Tone.Noise
  private readonly noiseLevel: Tone.Gain

  private readonly filter: Tone.Filter
  private readonly keyCents = new Tone.Signal(0)
  private readonly keyTracking: Tone.Gain
  private readonly envelopeToCutoff: Tone.Gain
  private readonly envelopeToPitch: Tone.Gain
  private readonly amp = new Tone.Gain(0)

  private readonly subConnection: Connection
  private readonly noiseConnection: Connection
  private readonly outputConnection: Connection

  constructor(
    { oscillator, filter, ampEnvelope, filterEnvelope }: VoiceParams,
    modulation: VoiceModulation,
    output: Tone.InputNode
  ) {
    this.ampEnvelope = new VoiceEnvelope(ampEnvelope)
    this.filterEnvelope = new VoiceEnvelope(filterEnvelope)

    this.filter = new Tone.Filter({
      type: filter.type,
      rolloff: rolloff(filter.slope),
      frequency: 0,
      Q: 0,
    })
    modulation.cutoff.connect(this.filter.frequency)
    modulation.resonance.connect(this.filter.Q)
    modulation.cutoffDetune.connect(this.filter.detune)

    this.keyTracking = new Tone.Gain(filter.keyTracking)
    this.keyCents.connect(this.keyTracking)
    this.keyTracking.connect(this.filter.detune)

    this.envelopeToCutoff = new Tone.Gain(
      filterEnvelope.amount * AUDIO_CONSTANTS.FILTER_ENV_MAX_CENTS
    )
    this.filterEnvelope.connect(this.envelopeToCutoff)
    this.envelopeToCutoff.connect(this.filter.detune)

    this.envelopeToPitch = new Tone.Gain(
      filterEnvelope.pitchAmount * AUDIO_CONSTANTS.PITCH_ENV_MAX_CENTS
    )
    this.filterEnvelope.connect(this.envelopeToPitch)

    const detunes = [modulation.pitch, this.envelopeToPitch]
    const pitch = { frequency: this.pitch, cycle: this.cycle, detunes }
    this.osc1 = new VoiceOscillator(
      oscillator.waveform,
      oscillator.level,
      unison(oscillator, oscillator.level),
      pitch,
      modulation.pulseLowShare,
      this.filter
    )
    this.osc2 = new VoiceOscillator(
      oscillator.osc2Waveform,
      oscillator.osc2Level,
      unison(oscillator, oscillator.osc2Level),
      pitch,
      modulation.pulseLowShare,
      this.filter
    )
    this.osc2.setTuning(tuningCents(oscillator), 0)

    this.subPitch = new Tone.Gain(subRatio(oscillator.subOscOctave))
    this.pitch.connect(this.subPitch)
    this.subPitch.connect(this.sub.frequency)
    detunes.forEach((detune) => detune.connect(this.sub.detune))
    this.subLevel = new Tone.Gain(oscillator.subOscLevel)
    this.sub.connect(this.subLevel)
    this.subConnection = new Connection(this.subLevel, this.filter)
    if (oscillator.subOscLevel > 0) this.subConnection.open()
    this.sub.start()

    this.noise = new Tone.Noise(oscillator.noiseType)
    this.noiseLevel = new Tone.Gain(oscillator.noiseLevel)
    this.noise.connect(this.noiseLevel)
    this.noiseConnection = new Connection(this.noiseLevel, this.filter)
    if (oscillator.noiseLevel > 0) this.noiseConnection.open()
    // Voices start at different points, so that their noise adds up as noise and not as one louder copy
    this.noise.start(undefined, Math.random() * 4)

    this.ampEnvelope.connect(this.amp.gain)
    this.filter.connect(this.amp)
    this.outputConnection = new Connection(this.amp, output)
  }

  /** Starts both envelopes, and returns when that will actually happen. */
  attack(time: number): number {
    this.outputConnection.open()
    const at = this.ampEnvelope.open(time)
    this.filterEnvelope.open(at)
    return at
  }

  release(time: number) {
    this.ampEnvelope.close(time)
    this.filterEnvelope.close(time)
    this.outputConnection.close(this.ampEnvelope.end - this.amp.immediate())
  }

  frequencyAt(time: number): number {
    return this.pitch.getValueAtTime(time) as number
  }

  /**
   * Jump or slide to a new pitch. Interrupting a slide carries on from wherever the pitch currently
   * is. The ramp is exponential so that it sounds even across octaves.
   */
  moveTo(frequency: number, time: number, glideTime = 0, from = this.frequencyAt(time)) {
    const cents = (hz: number) => 1200 * Math.log2(hz / KEY_TRACKING_CENTRE_HZ)
    this.pitch.cancelAndHoldAtTime(time)
    this.cycle.cancelAndHoldAtTime(time)
    this.keyCents.cancelAndHoldAtTime(time)
    if (glideTime > 0) {
      this.pitch.setValueAtTime(from, time)
      this.pitch.exponentialRampToValueAtTime(frequency, time + glideTime)
      this.cycle.setValueAtTime(1 / from, time)
      this.cycle.exponentialRampToValueAtTime(1 / frequency, time + glideTime)
      this.keyCents.setValueAtTime(cents(from), time)
      this.keyCents.linearRampToValueAtTime(cents(frequency), time + glideTime)
    } else {
      this.pitch.setValueAtTime(frequency, time)
      this.cycle.setValueAtTime(1 / frequency, time)
      this.keyCents.setValueAtTime(cents(frequency), time)
    }
  }

  setOscillators(params: OscillatorParams, changed: Partial<OscillatorParams>) {
    if (changed.waveform !== undefined) this.osc1.setWaveform(changed.waveform)
    if (changed.osc2Waveform !== undefined) this.osc2.setWaveform(changed.osc2Waveform)
    if (changed.level !== undefined) this.osc1.setLevel(changed.level, RAMP)
    if (changed.osc2Level !== undefined) this.osc2.setLevel(changed.osc2Level, RAMP)
    this.osc1.setUnison(unison(params, params.level))
    this.osc2.setUnison(unison(params, params.osc2Level))
    if (changed.osc2Semitones !== undefined || changed.osc2Cents !== undefined) {
      this.osc2.setTuning(tuningCents(params), RAMP)
    }
    if (changed.subOscLevel !== undefined) {
      fadeLevel(this.subLevel, this.subConnection, changed.subOscLevel)
    }
    if (changed.subOscOctave !== undefined) {
      this.subPitch.gain.value = subRatio(changed.subOscOctave)
    }
    if (changed.noiseLevel !== undefined) {
      fadeLevel(this.noiseLevel, this.noiseConnection, changed.noiseLevel)
    }
    if (changed.noiseType !== undefined && changed.noiseType !== this.noise.type) {
      this.noise.type = changed.noiseType
    }
  }

  /** Cutoff and resonance are shared by all voices, so they aren't set here. */
  setFilter(changed: Partial<FilterParams>) {
    if (changed.type !== undefined) this.filter.type = changed.type
    if (changed.slope !== undefined && this.filter.rolloff !== rolloff(changed.slope)) {
      this.filter.rolloff = rolloff(changed.slope)
    }
    if (changed.keyTracking !== undefined) {
      this.keyTracking.gain.rampTo(changed.keyTracking, RAMP)
    }
  }

  setFilterEnvelope(changed: Partial<FilterEnvelopeParams>, time: number) {
    this.filterEnvelope.update(changed, time)
    if (changed.amount !== undefined) {
      this.envelopeToCutoff.gain.rampTo(changed.amount * AUDIO_CONSTANTS.FILTER_ENV_MAX_CENTS, RAMP)
    }
    if (changed.pitchAmount !== undefined) {
      this.envelopeToPitch.gain.rampTo(
        changed.pitchAmount * AUDIO_CONSTANTS.PITCH_ENV_MAX_CENTS,
        RAMP
      )
    }
  }

  dispose() {
    ;[this.subConnection, this.noiseConnection, this.outputConnection].forEach((connection) =>
      connection.dispose()
    )
    // The oscillators go first, as they disconnect from the signals below
    ;[
      this.osc1,
      this.osc2,
      this.ampEnvelope,
      this.filterEnvelope,
      this.pitch,
      this.cycle,
      this.sub,
      this.subPitch,
      this.subLevel,
      this.noise,
      this.noiseLevel,
      this.filter,
      this.keyCents,
      this.keyTracking,
      this.envelopeToCutoff,
      this.envelopeToPitch,
      this.amp,
    ].forEach((node) => node.dispose())
  }
}
