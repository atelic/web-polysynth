/** 'log' gives every doubling of the value the same travel, which suits frequencies and times. */
export type KnobScale = 'linear' | 'log'

/** Where a value sits between min and max, from 0 to 1. */
export function toPosition(value: number, min: number, max: number, scale: KnobScale): number {
  if (scale === 'log') return Math.log(value / min) / Math.log(max / min)
  return (value - min) / (max - min)
}

export function fromPosition(position: number, min: number, max: number, scale: KnobScale): number {
  if (scale === 'log') return min * Math.pow(max / min, position)
  return min + position * (max - min)
}
