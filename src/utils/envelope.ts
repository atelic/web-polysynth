import { EnvelopeParams } from '../types/synth.types'
import { KnobScale, fromPosition, toPosition } from './scale'

type TimedStage = 'attack' | 'decay' | 'release'

interface Range {
  min: number
  max: number
}

/** Shared by the knobs and the display, so that both reach the same values */
export const ENVELOPE_RANGES: Record<TimedStage, Range> = {
  attack: { min: 0.001, max: 5 },
  decay: { min: 0.001, max: 5 },
  release: { min: 0.005, max: 8 },
}

export const ENVELOPE_SCALE: KnobScale = 'log'

/** The most of the display's width that each part of the envelope can use, adding up to 1 */
const SHARE = { attack: 0.27, decay: 0.27, sustain: 0.14, release: 0.32 }

/** Part of each share that is always used, so that very short stages keep apart */
const MIN_SHARE = 0.18

/** The path starts to run straight for the target here, to arrive on time. Matches Tone.Envelope. */
const STRAIGHT_FROM = 0.9

const stageWidth = (stage: TimedStage, seconds: number) => {
  const { min, max } = ENVELOPE_RANGES[stage]
  const position = Math.min(1, Math.max(0, toPosition(seconds, min, max, ENVELOPE_SCALE)))
  return SHARE[stage] * (MIN_SHARE + (1 - MIN_SHARE) * position)
}

/** The stage's time after its corner has been moved sideways by a part of the display's width. */
export function dragStage(stage: TimedStage, seconds: number, moved: number): number {
  const { min, max } = ENVELOPE_RANGES[stage]
  const position =
    toPosition(seconds, min, max, ENVELOPE_SCALE) + moved / (SHARE[stage] * (1 - MIN_SHARE))
  return fromPosition(Math.min(1, Math.max(0, position)), min, max, ENVELOPE_SCALE)
}

export interface EnvelopeCorners {
  peak: number
  sustainStart: number
  sustainEnd: number
  end: number
}

/** Where each stage meets the next, from 0 to 1 across the display. */
export function envelopeCorners({ attack, decay, release }: EnvelopeParams): EnvelopeCorners {
  const peak = stageWidth('attack', attack)
  const sustainStart = peak + stageWidth('decay', decay)
  const sustainEnd = sustainStart + SHARE.sustain
  return { peak, sustainStart, sustainEnd, end: sustainEnd + stageWidth('release', release) }
}

/** How much of a falling stage is left, from 1 to 0. This is the curve that the audio follows. */
export function fallRemaining(progress: number, seconds: number): number {
  const timeConstant = Math.log(seconds + 1) / Math.log(200)
  const curve = (p: number) => Math.exp((-p * seconds) / timeConstant)
  if (progress <= STRAIGHT_FROM) return curve(progress)
  return (curve(STRAIGHT_FROM) * (1 - progress)) / (1 - STRAIGHT_FROM)
}
