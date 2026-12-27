import { useCallback, useEffect, useRef, useState } from 'react'
import { EnvelopePosition } from '../../audio/VoiceEnvelope'
import { useAnimationFrame } from '../../hooks/useAnimationFrame'
import { EnvelopeParams } from '../../types/synth.types'
import { dragStage, envelopeCorners, fallRemaining } from '../../utils/envelope'

interface EnvelopeDisplayProps {
  params: EnvelopeParams
  defaults: EnvelopeParams
  onChange: (changed: Partial<EnvelopeParams>) => void
  /** Where the newest note is, for the moving dot */
  getPosition: () => EnvelopePosition | null
  label: string
}

type Handle = 'attack' | 'decay' | 'release'

const HANDLE_PARAMS: Record<Handle, (keyof EnvelopeParams)[]> = {
  attack: ['attack'],
  decay: ['decay', 'sustain'],
  release: ['release'],
}

const PADDING = { x: 9, top: 9, bottom: 19 }
const CURVE_STEPS = 24

/** How quickly the dot crosses the sustain section, which has no length of its own */
const SUSTAIN_DRIFT_SECONDS = 1.5

const clamp = (value: number) => Math.max(0, Math.min(1, value))

/**
 * Draws an envelope and lets its corners be dragged. The knobs beside it set the same values, so
 * the corners are left out of the tab order.
 */
export function EnvelopeDisplay({
  params,
  defaults,
  onChange,
  getPosition,
  label,
}: EnvelopeDisplayProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const dotRef = useRef<SVGCircleElement>(null)
  const dragRef = useRef<{ handle: Handle; x: number; y: number; start: EnvelopeParams }>()
  const [active, setActive] = useState<Handle | null>(null)
  const [size, setSize] = useState({ width: 240, height: 90 })

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width > 0 && height > 0) setSize({ width, height })
    })
    observer.observe(svg)
    return () => observer.disconnect()
  }, [])

  const plotWidth = size.width - PADDING.x * 2
  const plotHeight = size.height - PADDING.top - PADDING.bottom
  const toX = (position: number) => PADDING.x + position * plotWidth
  const toY = (level: number) => PADDING.top + (1 - level) * plotHeight

  const { sustain } = params
  const corners = envelopeCorners(params)
  const handles: Record<Handle, { x: number; y: number }> = {
    attack: { x: toX(corners.peak), y: toY(1) },
    decay: { x: toX(corners.sustainStart), y: toY(sustain) },
    release: { x: toX(corners.end), y: toY(0) },
  }

  const fall = (from: number, to: number, startX: number, endX: number, seconds: number) =>
    Array.from({ length: CURVE_STEPS }, (_, i) => {
      const progress = (i + 1) / CURVE_STEPS
      const level = to + (from - to) * fallRemaining(progress, seconds)
      return `L${toX(startX + (endX - startX) * progress).toFixed(1)} ${toY(level).toFixed(1)}`
    }).join('')

  const line =
    `M${toX(0)} ${toY(0)}L${toX(corners.peak)} ${toY(1)}` +
    fall(1, sustain, corners.peak, corners.sustainStart, params.decay) +
    `L${toX(corners.sustainEnd)} ${toY(sustain)}` +
    fall(sustain, 0, corners.sustainEnd, corners.end, params.release)

  useAnimationFrame(() => {
    const dot = dotRef.current
    if (!dot) return

    const position = getPosition()
    if (!position || (position.stage === 'released' && position.elapsed > params.release)) {
      dot.style.visibility = 'hidden'
      return
    }

    const { stage, elapsed, level } = position
    let x: number
    if (stage === 'released') {
      x = corners.sustainEnd + (corners.end - corners.sustainEnd) * (elapsed / params.release)
    } else if (elapsed < params.attack) {
      x = corners.peak * (elapsed / params.attack)
    } else if (elapsed < params.attack + params.decay) {
      const progress = (elapsed - params.attack) / params.decay
      x = corners.peak + (corners.sustainStart - corners.peak) * progress
    } else {
      const held = elapsed - params.attack - params.decay
      const progress = 1 - Math.exp(-held / SUSTAIN_DRIFT_SECONDS)
      x = corners.sustainStart + (corners.sustainEnd - corners.sustainStart) * progress
    }
    dot.setAttribute('cx', String(toX(x)))
    dot.setAttribute('cy', String(toY(clamp(level))))
    dot.style.visibility = 'visible'
  })

  /** The whole display is the target, so that corners are easy to grab by touch too. */
  const nearestHandle = (event: React.MouseEvent) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const distance = (handle: Handle) =>
      Math.hypot(
        event.clientX - rect.left - handles[handle].x,
        event.clientY - rect.top - handles[handle].y
      )
    return (Object.keys(handles) as Handle[]).reduce((a, b) => (distance(b) < distance(a) ? b : a))
  }

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const handle = nearestHandle(event)
    dragRef.current = { handle, x: event.clientX, y: event.clientY, start: params }
    setActive(handle)
  }

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current
    if (!drag) {
      const handle = nearestHandle(event)
      if (event.pointerType === 'mouse' && handle !== active) setActive(handle)
      return
    }

    const { handle, start } = drag
    const fine = event.shiftKey ? 0.2 : 1
    const movedX = ((event.clientX - drag.x) / plotWidth) * fine
    const movedY = ((event.clientY - drag.y) / plotHeight) * fine
    onChange({
      [handle]: dragStage(handle, start[handle], movedX),
      ...(handle === 'decay' ? { sustain: clamp(start.sustain - movedY) } : {}),
    })
  }

  const endDrag = useCallback(() => {
    dragRef.current = undefined
    setActive(null)
  }, [])

  const handleDoubleClick = (event: React.MouseEvent<SVGSVGElement>) => {
    const names = HANDLE_PARAMS[nearestHandle(event)]
    onChange(Object.fromEntries(names.map((name) => [name, defaults[name]])))
  }

  const letters = [
    { letter: 'A', x: corners.peak / 2 },
    { letter: 'D', x: (corners.peak + corners.sustainStart) / 2 },
    { letter: 'S', x: (corners.sustainStart + corners.sustainEnd) / 2 },
    { letter: 'R', x: (corners.sustainEnd + corners.end) / 2 },
  ]

  return (
    <div className="envelope-display">
      <svg
        ref={svgRef}
        role="img"
        aria-label={`${label} shape`}
        className={dragRef.current ? 'is-dragging' : ''}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => !dragRef.current && setActive(null)}
        onDoubleClick={handleDoubleClick}
      >
        <title>
          Drag the corners. Hold Shift for fine control. Double-click a corner to reset.
        </title>
        <path
          className="envelope-display__grid"
          d={[corners.peak, corners.sustainStart, corners.sustainEnd, corners.end]
            .map((x) => `M${toX(x)} ${toY(1)}V${toY(0)}`)
            .concat(`M${toX(0)} ${toY(0)}H${toX(1)}`)
            .join('')}
        />
        <path className="envelope-display__fill" d={`${line}Z`} />
        <path className="envelope-display__line" d={line} />
        {letters.map(({ letter, x }) => (
          <text key={letter} x={toX(x)} y={size.height - 6}>
            {letter}
          </text>
        ))}
        {(Object.keys(handles) as Handle[]).map((handle) => (
          <circle
            key={handle}
            data-handle={handle}
            className={`envelope-display__handle ${active === handle ? 'is-active' : ''}`}
            cx={handles[handle].x}
            cy={handles[handle].y}
            r={active === handle ? 5.5 : 4}
          />
        ))}
        <circle
          ref={dotRef}
          className="envelope-display__dot"
          r="3.5"
          style={{ visibility: 'hidden' }}
        />
      </svg>
    </div>
  )
}
