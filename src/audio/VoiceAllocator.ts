import * as Tone from 'tone'
import {
  EnvelopeParams,
  FilterEnvelopeParams,
  FilterParams,
  OscillatorParams,
} from '../types/synth.types'
import { AUDIO_CONSTANTS } from '../constants/audio'
import { NoteId, Voice, VoiceParams } from './Voice'
import { EnvelopePosition } from './VoiceEnvelope'
import { VoiceModulation } from './VoiceOscillator'

export type { NoteId } from './Voice'

/** Below this envelope level a released voice counts as silent, so there is nothing to glide from. */
const RINGING_LEVEL = 0.01

const RAMP = AUDIO_CONSTANTS.FAST_RAMP_TIME

/** A 24 dB filter is two in a row, so each gets half of the resonance to peak at the same level. */
const stageResonance = ({ Q, slope, type }: FilterParams) =>
  slope === 24 && (type === 'lowpass' || type === 'highpass') ? Q / 2 : Q

/** Pulse width is controlled as an offset from -1 to 1, where 0 is a square wave. */
const pulseOffset = (width: number) => 1 - 2 * width
const limitedLowShare = (offset: number) => Math.min(0.95, Math.max(0.05, (offset + 1) / 2))

/**
 * Assigns held notes to a fixed set of voices.
 *
 * Notes are tracked by id instead of by pitch: releasing an id always releases the voice it
 * started, whatever happened to pitch bend, octave or mode while it was held.
 */
export class VoiceAllocator {
  private readonly voices: Voice[]
  /** Held notes, oldest first. */
  private readonly held = new Map<NoteId, number>()
  private lastVoice: Voice | null = null
  private counter = 0
  private mono = false

  private params: VoiceParams

  /** Inputs for modulation that moves every voice */
  readonly modulation: VoiceModulation
  /** Pulse width control and modulation, before they are limited to a usable range */
  readonly pulseInput = new Tone.Gain(1)
  private readonly pulseControl: Tone.Signal
  private readonly bend = new Tone.Signal(0)

  constructor(voiceCount: number, params: VoiceParams, output: Tone.InputNode) {
    this.params = params

    this.pulseControl = new Tone.Signal(pulseOffset(params.oscillator.pulseWidth))
    this.pulseControl.connect(this.pulseInput)
    // Stops modulation from closing the pulse completely
    const pulseLimit = new Tone.WaveShaper(limitedLowShare, 41)
    this.pulseInput.connect(pulseLimit)

    this.modulation = {
      pitch: new Tone.Gain(1),
      pulseLowShare: pulseLimit,
      cutoff: new Tone.Signal({ value: params.filter.frequency, units: 'frequency' }),
      cutoffDetune: new Tone.Gain(1),
      resonance: new Tone.Signal({ value: stageResonance(params.filter), units: 'positive' }),
    }
    this.bend.connect(this.modulation.pitch)

    this.voices = Array.from(
      { length: voiceCount },
      () => new Voice(params, this.modulation, output)
    )
  }

  get heldCount() {
    return this.held.size
  }

  /** Pitch of the most recent note that is still held. */
  get latestFrequency(): number | null {
    return Array.from(this.held.values()).pop() ?? null
  }

  /** Starts a note, and returns whether it glided from the previous one. */
  noteOn(id: NoteId, frequency: number, time: number, glideTime = 0): boolean {
    if (this.held.has(id)) this.noteOff(id, time)

    const legato = this.mono && this.held.size > 0
    const previous = this.lastVoice
    const canGlide =
      glideTime > 0 &&
      previous !== null &&
      (previous.noteId !== null || previous.ampEnvelope.levelAt(time) > RINGING_LEVEL)
    const from = canGlide ? previous.frequencyAt(time) : undefined

    const voice = this.mono ? this.voices[0] : this.nextVoice(time)
    // A stolen voice's old note is no longer sounding, so stop tracking it
    if (!this.mono && voice.noteId !== null) this.held.delete(voice.noteId)

    this.held.set(id, frequency)
    voice.noteId = id
    voice.order = ++this.counter
    this.lastVoice = voice

    const startTime = legato ? time : voice.attack(time)
    voice.moveTo(frequency, startTime, canGlide ? glideTime : 0, from)
    return canGlide
  }

  noteOff(id: NoteId, time: number, glideTime = 0) {
    if (!this.held.delete(id)) return

    const voice = this.voices.find((v) => v.noteId === id)
    // In mono, only the newest held note owns the voice
    if (!voice) return

    const fallback = this.mono ? Array.from(this.held.entries()).pop() : undefined
    if (fallback) {
      voice.noteId = fallback[0]
      voice.moveTo(fallback[1], time, glideTime)
    } else {
      voice.noteId = null
      voice.release(time)
    }
  }

  releaseAll(time: number) {
    this.held.clear()
    this.voices.forEach((voice) => {
      if (voice.noteId === null) return
      voice.noteId = null
      voice.release(time)
    })
  }

  /** Switches between mono and poly. Held notes start again, as voices are assigned differently. */
  setMono(mono: boolean, time: number) {
    if (mono === this.mono) return
    const held = Array.from(this.held.entries())
    this.releaseAll(time)
    this.mono = mono
    held.forEach(([id, frequency]) => this.noteOn(id, frequency, time))
  }

  setOscillators(changed: Partial<OscillatorParams>) {
    const oscillator = { ...this.params.oscillator, ...changed }
    this.params = { ...this.params, oscillator }
    this.voices.forEach((voice) => voice.setOscillators(oscillator, changed))
    if (changed.pulseWidth !== undefined) {
      this.pulseControl.rampTo(pulseOffset(changed.pulseWidth), RAMP)
    }
  }

  setFilter(changed: Partial<FilterParams>) {
    const filter = { ...this.params.filter, ...changed }
    this.params = { ...this.params, filter }
    this.voices.forEach((voice) => voice.setFilter(changed))
    if (changed.frequency !== undefined) this.modulation.cutoff.rampTo(filter.frequency, RAMP)
    this.modulation.resonance.rampTo(stageResonance(filter), RAMP)
  }

  setAmpEnvelope(changed: Partial<EnvelopeParams>, time: number) {
    this.voices.forEach((voice) => voice.ampEnvelope.update(changed, time))
  }

  setFilterEnvelope(changed: Partial<FilterEnvelopeParams>, time: number) {
    this.voices.forEach((voice) => voice.setFilterEnvelope(changed, time))
  }

  setBend(cents: number, rampTime: number, time: number) {
    this.bend.rampTo(cents, rampTime, time)
  }

  /**
   * Where the newest sounding note is in one of its envelopes, or null before the first note. Held
   * notes come first. This looks at every voice, as the last one used may not have started yet.
   */
  envelopePosition(name: 'ampEnvelope' | 'filterEnvelope', time: number): EnvelopePosition | null {
    return this.voices
      .map((voice) => voice[name].positionAt(time))
      .reduce((best, position) => {
        if (!position || !best) return position ?? best
        if (position.stage !== best.stage) return position.stage === 'held' ? position : best
        return position.elapsed < best.elapsed ? position : best
      }, null)
  }

  dispose() {
    this.voices.forEach((voice) => voice.dispose())
    Object.values(this.modulation).forEach((node: Tone.ToneAudioNode) => node.dispose())
    ;[this.pulseInput, this.pulseControl, this.bend].forEach((node) => node.dispose())
  }

  /** Prefers a silent voice, then the quietest one ringing out, then steals the oldest held. */
  private nextVoice(time: number): Voice {
    const free = this.voices.filter((voice) => voice.noteId === null)
    const byAge = (a: Voice, b: Voice) => a.order - b.order
    if (free.length === 0) return [...this.voices].sort(byAge)[0]
    return free.sort(
      (a, b) => a.ampEnvelope.levelAt(time) - b.ampEnvelope.levelAt(time) || byAge(a, b)
    )[0]
  }
}
