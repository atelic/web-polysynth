/** Shared value formatting, so the same kind of value reads the same in every module */

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`
}

/** The mix of an effect, for a glance at whether it is in use */
export function formatMix(wet: number): string {
  return wet > 0 ? formatPercent(wet) : 'Off'
}

export function formatTime(seconds: number): string {
  return seconds >= 1 ? `${seconds.toFixed(1)}s` : `${Math.round(seconds * 1000)}ms`
}

export function formatFrequency(hz: number): string {
  if (hz >= 1000) return `${(hz / 1000).toFixed(1)}kHz`
  return hz < 20 ? `${hz.toFixed(1)}Hz` : `${Math.round(hz)}Hz`
}

export function formatSignedPercent(value: number): string {
  const percent = Math.round(value * 100)
  return percent > 0 ? `+${percent}%` : `${percent}%`
}

export function formatSigned(value: number): string {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : `${rounded}`
}
