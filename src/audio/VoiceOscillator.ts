import * as Tone from 'tone'
import { WaveformType } from '../types/synth.types'
import { Connection } from './Connection'
import { UnisonSettings, UnisonStack } from './UnisonStack'

/** Signals that every voice listens to, so that one control or LFO moves them all together. */
export interface VoiceModulation {
  /** Pitch bend and vibrato, in cents */
  pitch: Tone.Gain
  /** The share of each cycle, from 0 to 1, that square waves spend low */
  pulseLowShare: Tone.ToneAudioNode
  cutoff: Tone.Signal<'frequency'>
  /** Added to the cutoff, in cents */
  cutoffDetune: Tone.Gain
  resonance: Tone.Signal<'positive'>
}

/** The pitch that a voice's oscillators share */
export interface VoicePitch {
  frequency: Tone.Signal<'frequency'>
  /** Length of one cycle, in seconds. Always 1 / frequency */
  cycle: Tone.Signal
  /** Everything that moves the pitch from there, in cents */
  detunes: Tone.ToneAudioNode[]
}

/** The furthest that tuning, bend, vibrato and the pitch envelope can move a note together */
const MAX_DETUNE_CENTS = 9700

/** Long enough for one cycle of the lowest notes */
const MAX_PULSE_DELAY = 1

/** Turns cents, scaled to the range from -1 to 1, into how much higher the pitch gets. */
const pitchRatio = (position: number) => Math.pow(2, (position * MAX_DETUNE_CENTS) / 1200)
/** The same for how much shorter a cycle gets */
const cycleRatio = (position: number) => pitchRatio(-position)

/**
 * An oscillator with a level, unison and, for square waves, a pulse width that can be modulated.
 *
 * A pulse is a sawtooth minus a copy of itself that is late by the time a pulse spends low. Unlike
 * switching between two levels, this adds no harsh aliasing on high notes, and the result is always
 * centred on zero. The delay has to follow everything that moves the pitch.
 *
 * Bends are turned into Hz once and shared by all unison copies, instead of in every copy. Parts that
 * can't be heard are disconnected, so that they take no processing time.
 *
 * Unison copies share that delay. It is timed for the middle of the stack, so the width of the most
 * detuned copies is off by at most 3%, which can't be heard and saves a delay for every copy.
 */
export class VoiceOscillator {
  private readonly source: UnisonStack
  private readonly late = new Tone.Delay(0, MAX_PULSE_DELAY)
  private readonly lateLevel = new Tone.Gain(0)
  private readonly tuning = new Tone.Signal(0)
  private readonly detune = new Tone.Gain(1)
  private readonly detunePosition = new Tone.Gain(1 / MAX_DETUNE_CENTS)
  private readonly frequencyRatio = new Tone.WaveShaper(pitchRatio, 4097)
  private readonly frequency = new Tone.Gain(0)
  private readonly detuneRatio = new Tone.WaveShaper(cycleRatio, 4097)
  private readonly cycle = new Tone.Gain(0)
  private readonly pulse = new Tone.Gain(0)
  private readonly level: Tone.Gain
  private readonly pulseConnection: Connection
  private readonly outputConnection: Connection

  constructor(
    waveform: WaveformType,
    level: number,
    unison: UnisonSettings,
    pitch: VoicePitch,
    pulseLowShare: Tone.ToneAudioNode,
    output: Tone.InputNode
  ) {
    this.level = new Tone.Gain(level)

    pitch.detunes.forEach((detune) => detune.connect(this.detune))
    this.tuning.connect(this.detune)
    this.detune.connect(this.detunePosition)

    // Frequency = the note's own pitch x change from detuning
    this.detunePosition.connect(this.frequencyRatio)
    this.frequencyRatio.connect(this.frequency.gain)
    pitch.frequency.connect(this.frequency)
    this.source = new UnisonStack(this.frequency, unison)

    // Delay = cycle at the note's own pitch x change from detuning x share spent low
    this.detunePosition.connect(this.detuneRatio)
    this.detuneRatio.connect(this.cycle.gain)
    pitch.cycle.connect(this.cycle)
    pulseLowShare.connect(this.pulse.gain)
    this.cycle.connect(this.pulse)
    this.pulse.connect(this.late.delayTime)

    this.source.output.connect(this.level)
    this.source.output.chain(this.late, this.lateLevel)
    this.pulseConnection = new Connection(this.lateLevel, this.level)
    this.outputConnection = new Connection(this.level, output)
    if (level > 0) this.outputConnection.open()

    this.setWaveform(waveform)
  }

  setWaveform(waveform: WaveformType) {
    const isPulse = waveform === 'square'
    this.source.setType(isPulse ? 'sawtooth' : waveform)
    this.lateLevel.gain.value = isPulse ? -1 : 0
    if (isPulse) this.pulseConnection.open()
    else this.pulseConnection.close()
  }

  setLevel(level: number, rampTime: number) {
    if (level > 0) this.outputConnection.open()
    else this.outputConnection.close(rampTime)
    this.level.gain.rampTo(level, rampTime)
  }

  setUnison(unison: UnisonSettings) {
    this.source.update(unison)
  }

  /** Offsets the oscillator from the voice's pitch. */
  setTuning(cents: number, rampTime: number) {
    this.tuning.rampTo(cents, rampTime)
  }

  dispose() {
    this.pulseConnection.dispose()
    this.outputConnection.dispose()
    ;[
      this.source,
      this.late,
      this.lateLevel,
      this.tuning,
      this.detune,
      this.detunePosition,
      this.frequencyRatio,
      this.frequency,
      this.detuneRatio,
      this.cycle,
      this.pulse,
      this.level,
    ].forEach((node) => node.dispose())
  }
}
