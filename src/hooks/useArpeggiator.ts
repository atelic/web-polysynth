import { useState, useCallback, useRef, useEffect } from 'react'
import * as Tone from 'tone'
import { ArpPattern, ArpRate, ArpeggiatorParams, DEFAULT_ARPEGGIATOR_PARAMS } from '../types/synth.types'

interface UseArpeggiatorProps {
  playArpNote: (frequency: number, time: number) => void
  stopArpNote: () => void
  getToneTime: (rate: ArpRate) => string
  requestTransportStart?: (consumerId: string) => void
  releaseTransport?: (consumerId: string) => void
}

const ARPEGGIATOR_CONSUMER_ID = 'arpeggiator'

export function useArpeggiator({
  playArpNote,
  stopArpNote,
  getToneTime,
  requestTransportStart,
  releaseTransport,
}: UseArpeggiatorProps) {
  const [params, setParams] = useState<ArpeggiatorParams>(DEFAULT_ARPEGGIATOR_PARAMS)
  // Held notes by id, so two keys that share a pitch are still separate notes
  const heldNotesRef = useRef<Map<string, number>>(new Map())
  const currentIndexRef = useRef<number>(0)
  const loopRef = useRef<Tone.Loop | null>(null)
  const isRunningRef = useRef<boolean>(false)

  // Use refs for callback functions to avoid stale closures in scheduled callbacks
  const playArpNoteRef = useRef(playArpNote)
  const stopArpNoteRef = useRef(stopArpNote)
  const getToneTimeRef = useRef(getToneTime)
  const paramsRef = useRef(params)

  // Keep refs updated
  const requestTransportStartRef = useRef(requestTransportStart)
  const releaseTransportRef = useRef(releaseTransport)

  useEffect(() => {
    playArpNoteRef.current = playArpNote
    stopArpNoteRef.current = stopArpNote
    getToneTimeRef.current = getToneTime
    requestTransportStartRef.current = requestTransportStart
    releaseTransportRef.current = releaseTransport
    paramsRef.current = params
  }, [playArpNote, stopArpNote, getToneTime, requestTransportStart, releaseTransport, params])

  // Generate sequence based on pattern and octaves
  const generateSequence = useCallback((): number[] => {
    const notes = [...new Set(heldNotesRef.current.values())].sort((a, b) => a - b)
    if (notes.length === 0) return []

    const sequence: number[] = []

    // Add octave variations
    for (let oct = 0; oct < paramsRef.current.octaves; oct++) {
      const multiplier = Math.pow(2, oct)
      sequence.push(...notes.map((n) => n * multiplier))
    }

    switch (paramsRef.current.pattern) {
      case 'up':
        return sequence
      case 'down':
        return sequence.reverse()
      case 'upDown': {
        if (sequence.length <= 1) return sequence
        const upDown = [...sequence, ...sequence.slice(1, -1).reverse()]
        return upDown
      }
      case 'random':
        // Shuffle using Fisher-Yates
        for (let i = sequence.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[sequence[i], sequence[j]] = [sequence[j], sequence[i]]
        }
        return sequence
      default:
        return sequence
    }
  }, [])

  // Start arpeggiator
  const startArp = useCallback(() => {
    if (isRunningRef.current) return
    isRunningRef.current = true

    if (requestTransportStartRef.current) {
      requestTransportStartRef.current(ARPEGGIATOR_CONSUMER_ID)
    } else if (Tone.getTransport().state !== 'started') {
      Tone.getTransport().start()
    }

    const toneTime = getToneTimeRef.current(paramsRef.current.rate)
    currentIndexRef.current = 0

    const playStep = (time: number) => {
      const sequence = generateSequence()
      if (sequence.length === 0) return

      playArpNoteRef.current(sequence[currentIndexRef.current % sequence.length], time)
      // Wrapped when it's read, as the sequence grows while a chord is being pressed
      currentIndexRef.current += 1
    }

    // Play the first step right away, and let the loop take over from the second
    playStep(Tone.now())
    loopRef.current = new Tone.Loop(playStep, toneTime)
    loopRef.current.start(`+${toneTime}`)
  }, [generateSequence])

  // Stop arpeggiator
  const stopArp = useCallback(() => {
    if (!isRunningRef.current) return
    isRunningRef.current = false

    if (loopRef.current) {
      loopRef.current.stop()
      loopRef.current.dispose()
      loopRef.current = null
    }

    stopArpNoteRef.current()

    if (releaseTransportRef.current) {
      releaseTransportRef.current(ARPEGGIATOR_CONSUMER_ID)
    }
  }, [])

  // Add note to arpeggiator
  const addNote = useCallback(
    (id: string, frequency: number) => {
      heldNotesRef.current.set(id, frequency)

      // With the transport stopped, a new note starts it again
      if (isRunningRef.current && Tone.getTransport().state !== 'started') stopArp()
      if (paramsRef.current.enabled && !isRunningRef.current) {
        startArp()
      }
    },
    [startArp, stopArp]
  )

  // Remove note from arpeggiator
  const removeNote = useCallback(
    (id: string) => {
      heldNotesRef.current.delete(id)

      if (heldNotesRef.current.size === 0) {
        stopArp()
      }
    },
    [stopArp]
  )

  // Clear all notes
  const clearNotes = useCallback(() => {
    heldNotesRef.current.clear()
    stopArp()
  }, [stopArp])

  // Update params
  const setEnabled = useCallback(
    (enabled: boolean) => {
      setParams((p) => ({ ...p, enabled }))
      // Update the ref immediately so addNote can use it
      paramsRef.current = { ...paramsRef.current, enabled }
      
      if (!enabled) {
        stopArp()
      } else if (heldNotesRef.current.size > 0 && !isRunningRef.current) {
        startArp()
      }
    },
    [startArp, stopArp]
  )

  const setPattern = useCallback((pattern: ArpPattern) => {
    setParams((p) => ({ ...p, pattern }))
    paramsRef.current = { ...paramsRef.current, pattern }
    currentIndexRef.current = 0
  }, [])

  const setRate = useCallback(
    (rate: ArpRate) => {
      setParams((p) => ({ ...p, rate }))
      paramsRef.current = { ...paramsRef.current, rate }
      
      // Update loop interval if running
      if (isRunningRef.current && loopRef.current) {
        const toneTime = getToneTimeRef.current(rate)
        loopRef.current.interval = toneTime
      }
    },
    []
  )

  const setOctaves = useCallback((octaves: 1 | 2 | 3) => {
    setParams((p) => ({ ...p, octaves }))
    paramsRef.current = { ...paramsRef.current, octaves }
  }, [])

  // Stopping the transport mid-arpeggio would otherwise leave the current step droning
  useEffect(() => {
    const transport = Tone.getTransport()
    const handleStop = () => stopArpNoteRef.current()
    // Steps are scheduled from where the arpeggiator began, but the transport starts over from 0
    const handleStart = () => loopRef.current?.cancel().start(0)
    transport.on('stop', handleStop)
    transport.on('start', handleStart)
    return () => {
      transport.off('start', handleStart)
      transport.off('stop', handleStop)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (loopRef.current) {
        loopRef.current.stop()
        loopRef.current.dispose()
      }
    }
  }, [])

  return {
    params,
    addNote,
    removeNote,
    clearNotes,
    setEnabled,
    setPattern,
    setRate,
    setOctaves,
    isActive: isRunningRef.current,
  }
}
