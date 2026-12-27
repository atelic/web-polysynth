import * as Tone from 'tone'
import { AUDIO_CONSTANTS } from '../constants/audio'
import { setWaveform, UnisonWaveform } from './unisonWaves'

export interface UnisonSettings {
  /** Number of copies, where 1 is a plain oscillator */
  voices: number
  /** How far the outer copies are detuned, in cents */
  detune: number
  /** Stereo width, from 0 to 1 */
  spread: number
}

interface UnisonCopy {
  oscillator: OscillatorNode
  /** How much of the copy goes to the left and right speakers */
  sides: [Tone.Gain, Tone.Gain]
}

const RAMP = AUDIO_CONSTANTS.FAST_RAMP_TIME

/**
 * Where each copy starts in its cycle, in degrees. Copies that all start together would open the
 * first note with a loud click. These add up about as much as unrelated oscillators do.
 */
const START_PHASES = [
  0, 325, 120, 35, 120, 285, 5, 270, 300, 95, 255, 280, 120, 240, 50, 295,
] as const

/** Places a copy from -1 (most flat) to 1 (most sharp). */
const tuningPosition = (index: number, count: number) =>
  count > 1 ? (2 * index) / (count - 1) - 1 : 0

/** Alternates sides, so that neither speaker gets all of the flat or all of the sharp copies. */
const panPosition = (index: number, count: number) =>
  tuningPosition(index, count) * (Math.min(index, count - 1 - index) % 2 === 0 ? 1 : -1)

/** Left and right levels that keep the loudness the same for any number of copies and any width. */
const sideLevels = (index: number, count: number, spread: number): [number, number] => {
  const angle = ((panPosition(index, count) * spread + 1) * Math.PI) / 4
  const level = Math.sqrt(2 / count)
  return [Math.cos(angle) * level, Math.sin(angle) * level]
}

/**
 * Sets whether an oscillator reads its pitch at every sample, or once per block of 128 (under 3ms).
 * Blocks take a third of the processing time, and in a detuned stack the difference can't be heard.
 *
 * Tone.js wraps browser nodes in a library that hides this setting, so this looks inside. If that
 * ever stops working, stacks sound the same and only cost more.
 */
const setPitchRate = (oscillator: OscillatorNode, rate: AutomationRate) => {
  const wrapper = oscillator as { _nativeOscillatorNode?: OscillatorNode }
  if (wrapper._nativeOscillatorNode) {
    wrapper._nativeOscillatorNode.frequency.automationRate = rate
  }
}

const pitchRate = (count: number): AutomationRate => (count > 1 ? 'k-rate' : 'a-rate')

/**
 * Copies of one oscillator, detuned around its pitch and spread across the stereo field.
 *
 * There can be hundreds of these playing at once, so each copy is as few nodes as possible: a plain
 * browser oscillator, as the Tone.js one adds three nodes of its own, and a level for each side.
 */
export class UnisonStack {
  readonly output = new Tone.Merge(2)
  private copies: UnisonCopy[] = []
  private type: UnisonWaveform = 'sine'
  private settings: UnisonSettings = { voices: 0, detune: 0, spread: 0 }

  constructor(
    /** The pitch in Hz, with everything that bends it already applied */
    private readonly frequency: Tone.Gain,
    settings: UnisonSettings
  ) {
    this.update(settings)
  }

  setType(type: UnisonWaveform) {
    if (type === this.type) return
    this.type = type
    this.copies.forEach(({ oscillator }, i) =>
      setWaveform(this.output.context, oscillator, type, START_PHASES[i])
    )
  }

  update({ voices, detune, spread }: UnisonSettings) {
    const count = Math.min(AUDIO_CONSTANTS.UNISON_MAX_VOICES, Math.max(1, Math.round(voices)))
    const { voices: oldCount, detune: oldDetune, spread: oldSpread } = this.settings
    if (count === oldCount && detune === oldDetune && spread === oldSpread) return
    this.settings = { voices: count, detune, spread }

    this.copies.splice(count).forEach((copy) => this.retire(copy))
    const now = this.output.immediate()
    this.copies.forEach(({ oscillator, sides }, i) => {
      setPitchRate(oscillator, pitchRate(count))
      // Settles within the ramp time, from wherever the last change had got to
      oscillator.detune.setTargetAtTime(tuningPosition(i, count) * detune, now, RAMP / 5)
      const levels = sideLevels(i, count, spread)
      sides.forEach((side, channel) => side.gain.rampTo(levels[channel], RAMP))
    })
    for (let i = this.copies.length; i < count; i++) {
      this.copies.push(this.createCopy(i, count, oldCount > 0))
    }
  }

  dispose() {
    this.copies.forEach((copy) => this.disposeCopy(copy))
    this.copies = []
    this.output.dispose()
  }

  private createCopy(index: number, count: number, fadeIn: boolean): UnisonCopy {
    const { detune, spread } = this.settings
    const { context } = this.output
    const oscillator = context.createOscillator()
    setWaveform(context, oscillator, this.type, START_PHASES[index])
    // The shared pitch is added to this
    oscillator.frequency.value = 0
    setPitchRate(oscillator, pitchRate(count))
    oscillator.detune.value = tuningPosition(index, count) * detune
    this.frequency.connect(oscillator.frequency)

    const sides = sideLevels(index, count, spread).map((level, channel) => {
      const side = new Tone.Gain(fadeIn ? 0 : level)
      Tone.connect(oscillator, side)
      side.connect(this.output, 0, channel)
      if (fadeIn) side.gain.rampTo(level, RAMP)
      return side
    }) as UnisonCopy['sides']

    oscillator.start()
    return { oscillator, sides }
  }

  /** Fades a copy out before removing it, so that a held note doesn't click. */
  private retire(copy: UnisonCopy) {
    copy.sides.forEach((side) => side.gain.rampTo(0, RAMP))
    this.output.context.setTimeout(() => this.disposeCopy(copy), RAMP * 4)
  }

  private disposeCopy({ oscillator, sides }: UnisonCopy) {
    // Retired copies can outlive the stack, in which case the pitch is already gone
    if (!this.frequency.disposed) this.frequency.disconnect(oscillator.frequency)
    oscillator.stop()
    oscillator.disconnect()
    sides.forEach((side) => side.dispose())
  }
}
