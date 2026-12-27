import * as Tone from 'tone'
import { WaveformType } from '../types/synth.types'

/** Squares are made from sawtooths, so they never need a wave of their own. */
export type UnisonWaveform = Exclude<WaveformType, 'square'>

const HARMONICS = 2048

/** How loud each harmonic of a waveform is. */
const HARMONIC_LEVELS: Record<UnisonWaveform, (n: number) => number> = {
  sine: (n) => (n === 1 ? 1 : 0),
  sawtooth: (n) => ((n % 2 === 1 ? 1 : -1) * 2) / (n * Math.PI),
  triangle: (n) => (n % 2 === 1 ? ((n % 4 === 1 ? 1 : -1) * 8) / (n * Math.PI) ** 2 : 0),
}

const cache = new WeakMap<Tone.BaseContext, Map<string, PeriodicWave>>()

/** A waveform that starts part of the way through its cycle. Waves are slow to make, so they are shared. */
function shiftedWave(context: Tone.BaseContext, type: UnisonWaveform, degrees: number) {
  const waves = cache.get(context) ?? new Map<string, PeriodicWave>()
  cache.set(context, waves)

  const key = `${type} ${degrees}`
  const cached = waves.get(key)
  if (cached) return cached

  const phase = (degrees * Math.PI) / 180
  const real = new Float32Array(HARMONICS)
  const imag = new Float32Array(HARMONICS)
  for (let n = 1; n < HARMONICS; n++) {
    const level = HARMONIC_LEVELS[type](n)
    real[n] = -level * Math.sin(phase * n)
    imag[n] = level * Math.cos(phase * n)
  }
  const wave = context.createPeriodicWave(real, imag)
  waves.set(key, wave)
  return wave
}

export function setWaveform(
  context: Tone.BaseContext,
  oscillator: OscillatorNode,
  type: UnisonWaveform,
  degrees: number
) {
  if (degrees === 0) oscillator.type = type
  else oscillator.setPeriodicWave(shiftedWave(context, type, degrees))
}
