import * as Tone from 'tone'
import { EnvelopeParams } from '../types/synth.types'

/** Shortest gap between an attack and its release, so a release always lands after it. */
const MIN_NOTE_SECONDS = 0.005

/** How quickly a held note follows the sustain control. */
const SUSTAIN_RAMP_SECONDS = 0.03

/** Triggers remembered for the display. Sequenced notes are scheduled ahead, so one isn't enough. */
const TRIGGER_HISTORY = 16

export interface EnvelopePosition {
  stage: 'held' | 'released'
  /** Seconds since the attack or the release */
  elapsed: number
  level: number
}

/**
 * An ADSR envelope whose triggers can't be reordered when some are scheduled ahead of time, that
 * responds to its sustain level while a note is held, and that can report where it has got to.
 */
export class VoiceEnvelope extends Tone.Envelope {
  private lastAttack = 0
  private lastEvent = 0
  private silentFrom = 0
  private held = false
  private triggers: { stage: EnvelopePosition['stage']; time: number }[] = []

  /** When the last release reaches zero. Only meaningful after a release. */
  get end() {
    return this.silentFrom
  }

  constructor(params: EnvelopeParams) {
    const { attack, decay, sustain, release } = params
    super({ attack, decay, sustain, release })
  }

  /** Starts the envelope from its current level, and returns when that will actually happen. */
  open(time: number): number {
    const at = Math.max(time, this.lastEvent)
    this.triggerAttack(at)
    this.lastAttack = this.lastEvent = at
    this.held = true
    this.remember('held', at)
    return at
  }

  close(time: number) {
    const at = Math.max(time, this.lastEvent, this.lastAttack + MIN_NOTE_SECONDS)
    this.triggerRelease(at)
    this.silentFrom = at + Number(this.release)
    this.lastEvent = at
    this.held = false
    this.remember('released', at)
  }

  update(params: Partial<EnvelopeParams>, time: number) {
    // The end of the decay that is already scheduled, before its times change
    const decayEnd = this.lastAttack + Number(this.attack) + Number(this.decay)

    if (params.attack !== undefined) this.attack = params.attack
    if (params.decay !== undefined) this.decay = params.decay
    if (params.release !== undefined) this.release = params.release
    if (params.sustain === undefined || params.sustain === this.sustain) return

    this.sustain = params.sustain
    if (!this.held) return
    const at = Math.max(time, decayEnd)
    this._sig.cancelAndHoldAtTime(at)
    this._sig.linearRampToValueAtTime(params.sustain, at + SUSTAIN_RAMP_SECONDS)
  }

  levelAt(time: number): number {
    return this.getValueAtTime(time) as number
  }

  positionAt(time: number): EnvelopePosition | null {
    for (let i = this.triggers.length - 1; i >= 0; i--) {
      const { stage, time: start } = this.triggers[i]
      if (start <= time) return { stage, elapsed: time - start, level: this.levelAt(time) }
    }
    return null
  }

  private remember(stage: EnvelopePosition['stage'], time: number) {
    this.triggers.push({ stage, time })
    if (this.triggers.length > TRIGGER_HISTORY) this.triggers.shift()
  }
}
