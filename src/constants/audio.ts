/**
 * Audio engine constants
 * Extracted from various files to centralize magic numbers
 */

export const AUDIO_CONSTANTS = {
  // Voice configuration
  POLY_VOICE_COUNT: 16,
  UNISON_MAX_VOICES: 16,
  UNISON_MAX_CENTS: 50,

  // Modulation ranges, at full amount
  FILTER_ENV_MAX_CENTS: 8 * 1200,
  PITCH_ENV_MAX_CENTS: 4 * 1200,
  LFO_FILTER_MAX_CENTS: 4 * 1200,
  LFO_PITCH_MAX_CENTS: 1200,
  LFO_PULSE_WIDTH_MAX: 0.45,

  // UI control sensitivity
  KNOB_DRAG_SENSITIVITY_PX: 150,

  // Filter frequency bounds for UI
  FILTER_MIN_FREQ_HZ: 20,
  FILTER_MAX_FREQ_HZ: 20000,
  HIGHPASS_MAX_FREQ_HZ: 5000,

  // Ramp times for smooth transitions (seconds)
  DEFAULT_RAMP_TIME: 0.1,
  FAST_RAMP_TIME: 0.05,
  PITCH_BEND_RAMP_TIME: 0.02,
} as const

export type AudioConstants = typeof AUDIO_CONSTANTS
