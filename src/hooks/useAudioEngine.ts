import { useState, useRef, useCallback, useEffect } from 'react'
import * as Tone from 'tone'
import {
  LFOWaveform,
  EnvelopeParams,
  FilterEnvelopeParams,
  FilterParams,
  ModulationTarget,
  OscillatorParams,
  DEFAULT_AMP_ENVELOPE_PARAMS,
  DEFAULT_FILTER_PARAMS,
  DEFAULT_MASTER_PARAMS,
  DEFAULT_EFFECT_PARAMS,
  DEFAULT_OSCILLATOR_PARAMS,
  DEFAULT_LFO_PARAMS,
  DEFAULT_GLIDE_PARAMS,
  DEFAULT_FILTER_ENVELOPE_PARAMS,
  DEFAULT_CHORUS_PARAMS,
  DEFAULT_PHASER_PARAMS,
} from '../types/synth.types'
import { AUDIO_CONSTANTS } from '../constants/audio'
import { NoteId, VoiceAllocator } from '../audio/VoiceAllocator'

const ARP_NOTE_ID: NoteId = 'arpeggiator'

const MODULATION_TARGETS: ModulationTarget[] = ['filterCutoff', 'pitch', 'pulseWidth', 'amplitude']

/** Turns each LFO amount (0-1) into the size of the swing on its target. */
const LFO_RANGES: Record<ModulationTarget, (amount: number) => number> = {
  filterCutoff: (amount) => amount * AUDIO_CONSTANTS.LFO_FILTER_MAX_CENTS,
  // Squared, as most of the useful range is a vibrato of much less than a semitone
  pitch: (amount) => amount * amount * AUDIO_CONSTANTS.LFO_PITCH_MAX_CENTS,
  // The pulse offset runs from -1 to 1, so it moves twice as far as the width
  pulseWidth: (amount) => amount * 2 * AUDIO_CONSTANTS.LFO_PULSE_WIDTH_MAX,
  amplitude: (amount) => amount,
}

interface AudioEngineState {
  isInitialized: boolean
  activeNotes: number
}

export function useAudioEngine() {
  const [state, setState] = useState<AudioEngineState>({
    isInitialized: false,
    activeNotes: 0,
  })
  const isInitializingRef = useRef(false)

  // Main voices (poly, or mono with last-note priority)
  const voicesRef = useRef<VoiceAllocator | null>(null)

  // LFO, with one gain per modulation target
  const lfoRef = useRef<Tone.LFO | null>(null)
  const lfoTargetsRef = useRef<Record<ModulationTarget, Tone.Gain> | null>(null)
  const lfoDepthRef = useRef<number>(DEFAULT_LFO_PARAMS.depth)
  const lfoAmountsRef = useRef<Record<ModulationTarget, number>>({
    filterCutoff: 0,
    pitch: 0,
    pulseWidth: 0,
    amplitude: 0,
  })

  // Mixing
  const masterMixerRef = useRef<Tone.Gain | null>(null)
  const masterGainRef = useRef<Tone.Gain | null>(null)

  // The main filter is part of each voice. This one tidies up the low end of the whole mix
  const highpassRef = useRef<Tone.Filter | null>(null)

  // Effects
  const distortionRef = useRef<Tone.Distortion | null>(null)
  const chorusRef = useRef<Tone.Chorus | null>(null)
  const phaserRef = useRef<Tone.Phaser | null>(null)
  const delayRef = useRef<Tone.FeedbackDelay | null>(null)
  const reverbRef = useRef<Tone.Reverb | null>(null)

  const limiterRef = useRef<Tone.Limiter | null>(null)

  // Analysis
  const meterRef = useRef<Tone.Meter | null>(null)
  const analyserRef = useRef<Tone.Analyser | null>(null)
  const fftRef = useRef<Tone.FFT | null>(null)

  // State tracking
  const glideEnabledRef = useRef<boolean>(DEFAULT_GLIDE_PARAMS.enabled)
  const glideTimeRef = useRef<number>(DEFAULT_GLIDE_PARAMS.time)
  const pitchBendValueRef = useRef<number>(0)
  const pitchBendRangeRef = useRef<number>(2)
  const initializeAudio = useCallback(async () => {
    if (state.isInitialized || isInitializingRef.current) return

    isInitializingRef.current = true

    try {
      await Tone.start()

      if (Tone.getContext().state !== 'running') {
        throw new Error('Your browser prevented the audio context from starting.')
      }

      // Create master mixer. Silent voices disconnect from it, and without a fixed number of channels
      // that would switch the effects between mono and stereo, which resets them
      masterMixerRef.current = new Tone.Gain(1)
      masterMixerRef.current.channelCount = 2
      masterMixerRef.current.channelCountMode = 'explicit'

    // Create the main voices
    const voices = new VoiceAllocator(
      AUDIO_CONSTANTS.POLY_VOICE_COUNT,
      {
        oscillator: DEFAULT_OSCILLATOR_PARAMS,
        filter: DEFAULT_FILTER_PARAMS,
        ampEnvelope: DEFAULT_AMP_ENVELOPE_PARAMS,
        filterEnvelope: DEFAULT_FILTER_ENVELOPE_PARAMS,
      },
      masterMixerRef.current
    )
    voicesRef.current = voices

    // Create LFO, connected to everything it can modulate. Unused targets have a gain of 0
    lfoRef.current = new Tone.LFO({
      frequency: DEFAULT_LFO_PARAMS.rate,
      min: -1,
      max: 1,
      type: DEFAULT_LFO_PARAMS.waveform,
    })
    const lfoTargets = {
      filterCutoff: new Tone.Gain(0),
      pitch: new Tone.Gain(0),
      pulseWidth: new Tone.Gain(0),
      amplitude: new Tone.Gain(0),
    }
    lfoRef.current.fan(...Object.values(lfoTargets))
    lfoTargets.filterCutoff.connect(voices.modulation.cutoffDetune)
    lfoTargets.pitch.connect(voices.modulation.pitch)
    lfoTargets.pulseWidth.connect(voices.pulseInput)
    lfoTargets.amplitude.connect(masterMixerRef.current.gain)
    lfoTargetsRef.current = lfoTargets

    highpassRef.current = new Tone.Filter({
      frequency: DEFAULT_EFFECT_PARAMS.highpass.frequency,
      type: 'highpass',
      Q: DEFAULT_EFFECT_PARAMS.highpass.Q,
    })

    // Create effects
    distortionRef.current = new Tone.Distortion({
      distortion: DEFAULT_EFFECT_PARAMS.distortion.amount,
      wet: DEFAULT_EFFECT_PARAMS.distortion.wet,
    })

    chorusRef.current = new Tone.Chorus({
      frequency: DEFAULT_CHORUS_PARAMS.rate,
      depth: DEFAULT_CHORUS_PARAMS.depth,
      wet: DEFAULT_CHORUS_PARAMS.wet,
    })

    phaserRef.current = new Tone.Phaser({
      frequency: DEFAULT_PHASER_PARAMS.rate,
      octaves: 3,
      baseFrequency: 350,
      wet: DEFAULT_PHASER_PARAMS.wet,
    })

    delayRef.current = new Tone.FeedbackDelay({
      delayTime: DEFAULT_EFFECT_PARAMS.delay.time,
      feedback: DEFAULT_EFFECT_PARAMS.delay.feedback,
      wet: DEFAULT_EFFECT_PARAMS.delay.wet,
    })

    reverbRef.current = new Tone.Reverb({
      decay: DEFAULT_EFFECT_PARAMS.reverb.decay,
      wet: DEFAULT_EFFECT_PARAMS.reverb.wet,
    })

    // Create analysis nodes
    meterRef.current = new Tone.Meter()
    analyserRef.current = new Tone.Analyser('waveform', 256)
    fftRef.current = new Tone.FFT(256)

    // Stops resonant or stacked sounds from clipping
    limiterRef.current = new Tone.Limiter(-1)

    // Master gain
    masterGainRef.current = new Tone.Gain(Tone.dbToGain(DEFAULT_MASTER_PARAMS.volume))

    // Signal chain: voices -> mixer -> highpass -> effects -> output
    masterMixerRef.current.chain(
      highpassRef.current,
      distortionRef.current,
      chorusRef.current,
      phaserRef.current,
      delayRef.current,
      reverbRef.current,
      masterGainRef.current,
      meterRef.current,
      analyserRef.current,
      fftRef.current,
      limiterRef.current,
      Tone.getDestination()
    )

    // Start oscillators
    lfoRef.current.start()
    chorusRef.current.start()

      setState({ isInitialized: true, activeNotes: 0 })
    } finally {
      isInitializingRef.current = false
    }
  }, [state.isInitialized])

  const updateActiveNotes = useCallback(() => {
    const activeNotes = voicesRef.current?.heldCount ?? 0
    setState((s) => (s.activeNotes === activeNotes ? s : { ...s, activeNotes }))
  }, [])

  // Notes from the keyboard use Tone.immediate(), because Tone.now() adds a 100ms lookahead that is
  // only useful for sequenced notes and makes both the start and the end of a played note feel late.
  const playNote = useCallback(
    (id: NoteId, frequency: number) => {
      const voices = voicesRef.current
      if (!voices) return

      const time = Tone.immediate()
      const glideTime = glideEnabledRef.current ? glideTimeRef.current : 0
      voices.noteOn(id, frequency, time, glideTime)
      updateActiveNotes()
    },
    [updateActiveNotes]
  )

  const stopNote = useCallback(
    (id: NoteId) => {
      const voices = voicesRef.current
      if (!voices) return

      const time = Tone.immediate()
      const glideTime = glideEnabledRef.current ? glideTimeRef.current : 0
      voices.noteOff(id, time, glideTime)
      updateActiveNotes()
    },
    [updateActiveNotes]
  )

  // Plays one arpeggiator step, replacing the previous one. Steps are scheduled slightly ahead.
  const playArpNote = useCallback(
    (frequency: number, time: number) => {
      const voices = voicesRef.current
      if (!voices) return

      voices.noteOn(ARP_NOTE_ID, frequency, time)
      updateActiveNotes()
    },
    [updateActiveNotes]
  )

  const stopArpNote = useCallback(() => stopNote(ARP_NOTE_ID), [stopNote])

  // Master controls
  const setVolume = useCallback((volume: number) => {
    if (!masterGainRef.current) return
    masterGainRef.current.gain.rampTo(Tone.dbToGain(volume), 0.1)
  }, [])

  // Mono mode control
  const setMonoMode = useCallback(
    (enabled: boolean) => {
      const voices = voicesRef.current
      if (!voices) return

      voices.setMono(enabled, Tone.immediate())
      updateActiveNotes()
    },
    [updateActiveNotes]
  )

  // Voice controls. Each takes only the values that changed.
  const setOscillator = useCallback((changed: Partial<OscillatorParams>) => {
    voicesRef.current?.setOscillators(changed)
  }, [])

  const setFilter = useCallback((changed: Partial<FilterParams>) => {
    voicesRef.current?.setFilter(changed)
  }, [])

  const setAmpEnvelope = useCallback((changed: Partial<EnvelopeParams>) => {
    voicesRef.current?.setAmpEnvelope(changed, Tone.immediate())
  }, [])

  const setFilterEnvelope = useCallback((changed: Partial<FilterEnvelopeParams>) => {
    voicesRef.current?.setFilterEnvelope(changed, Tone.immediate())
  }, [])

  const getEnvelopePosition = useCallback(
    (name: 'ampEnvelope' | 'filterEnvelope') =>
      voicesRef.current?.envelopePosition(name, Tone.immediate()) ?? null,
    []
  )

  // Glide controls
  const setGlideEnabled = useCallback((enabled: boolean) => {
    glideEnabledRef.current = enabled
  }, [])

  const setGlideTime = useCallback((time: number) => {
    glideTimeRef.current = time
  }, [])

  // Pitch bend controls. Bend is only ever applied as detune, on top of each note's own pitch.
  const applyPitchBend = useCallback(() => {
    const cents = pitchBendValueRef.current * pitchBendRangeRef.current * 100
    const time = Tone.immediate()
    voicesRef.current?.setBend(cents, AUDIO_CONSTANTS.PITCH_BEND_RAMP_TIME, time)
  }, [])

  const setPitchBend = useCallback(
    (value: number) => {
      pitchBendValueRef.current = value
      applyPitchBend()
    },
    [applyPitchBend]
  )

  const setPitchBendRange = useCallback(
    (range: number) => {
      pitchBendRangeRef.current = range
      applyPitchBend()
    },
    [applyPitchBend]
  )

  // LFO controls
  const setLFORate = useCallback((rate: number) => {
    if (!lfoRef.current) return
    lfoRef.current.frequency.rampTo(rate, 0.1)
  }, [])

  const applyLFO = useCallback((target: ModulationTarget) => {
    const amount = lfoAmountsRef.current[target]
    lfoTargetsRef.current?.[target].gain.rampTo(
      lfoDepthRef.current * LFO_RANGES[target](amount),
      AUDIO_CONSTANTS.DEFAULT_RAMP_TIME
    )
  }, [])

  const setLFODepth = useCallback(
    (depth: number) => {
      lfoDepthRef.current = depth
      MODULATION_TARGETS.forEach(applyLFO)
    },
    [applyLFO]
  )

  const setLFOWaveform = useCallback((waveform: LFOWaveform) => {
    if (!lfoRef.current) return
    lfoRef.current.type = waveform
  }, [])

  const setModRouting = useCallback(
    (target: ModulationTarget, amount: number) => {
      lfoAmountsRef.current[target] = amount
      applyLFO(target)
    },
    [applyLFO]
  )

  const setHighpassFrequency = useCallback((frequency: number) => {
    if (!highpassRef.current) return
    highpassRef.current.frequency.rampTo(frequency, 0.05)
  }, [])

  const setHighpassQ = useCallback((q: number) => {
    if (!highpassRef.current) return
    highpassRef.current.Q.rampTo(q, 0.1)
  }, [])

  // Distortion controls
  const setDistortionAmount = useCallback((amount: number) => {
    if (!distortionRef.current) return
    distortionRef.current.distortion = amount
  }, [])

  const setDistortionWet = useCallback((wet: number) => {
    if (!distortionRef.current) return
    distortionRef.current.wet.rampTo(wet, 0.1)
  }, [])

  // Chorus controls
  const setChorusRate = useCallback((rate: number) => {
    if (!chorusRef.current) return
    chorusRef.current.frequency.rampTo(rate, 0.1)
  }, [])

  const setChorusDepth = useCallback((depth: number) => {
    if (!chorusRef.current) return
    chorusRef.current.depth = depth
  }, [])

  const setChorusWet = useCallback((wet: number) => {
    if (!chorusRef.current) return
    chorusRef.current.wet.rampTo(wet, 0.1)
  }, [])

  // Phaser controls
  const setPhaserRate = useCallback((rate: number) => {
    if (!phaserRef.current) return
    phaserRef.current.frequency.rampTo(rate, 0.1)
  }, [])

  const setPhaserDepth = useCallback((depth: number) => {
    if (!phaserRef.current) return
    phaserRef.current.octaves = depth * 6
  }, [])

  const setPhaserWet = useCallback((wet: number) => {
    if (!phaserRef.current) return
    phaserRef.current.wet.rampTo(wet, 0.1)
  }, [])

  // Delay controls
  const setDelayTime = useCallback((time: number) => {
    if (!delayRef.current) return
    delayRef.current.delayTime.rampTo(time, 0.1)
  }, [])

  const setDelayFeedback = useCallback((feedback: number) => {
    if (!delayRef.current) return
    delayRef.current.feedback.rampTo(feedback, 0.1)
  }, [])

  const setDelayWet = useCallback((wet: number) => {
    if (!delayRef.current) return
    delayRef.current.wet.rampTo(wet, 0.1)
  }, [])

  // Reverb controls
  const setReverbDecay = useCallback((decay: number) => {
    if (!reverbRef.current) return
    reverbRef.current.decay = decay
  }, [])

  const setReverbWet = useCallback((wet: number) => {
    if (!reverbRef.current) return
    reverbRef.current.wet.rampTo(wet, 0.1)
  }, [])

  // Get meter level
  const getMeterLevel = useCallback((): number => {
    if (!meterRef.current) return -60
    const value = meterRef.current.getValue()
    return typeof value === 'number' ? value : value[0]
  }, [])

  // Get waveform data
  const getWaveformData = useCallback((): Float32Array => {
    if (!analyserRef.current) return new Float32Array(256)
    return analyserRef.current.getValue() as Float32Array
  }, [])

  // Get FFT data for spectrum analyzer
  const getFFTData = useCallback((): Float32Array => {
    if (!fftRef.current) return new Float32Array(256)
    return fftRef.current.getValue() as Float32Array
  }, [])

  // Cleanup
  useEffect(() => {
    return () => {
      voicesRef.current?.dispose()
      lfoRef.current?.dispose()
      Object.values(lfoTargetsRef.current ?? {}).forEach((gain) => gain.dispose())
      masterMixerRef.current?.dispose()
      masterGainRef.current?.dispose()
      highpassRef.current?.dispose()
      distortionRef.current?.dispose()
      chorusRef.current?.dispose()
      phaserRef.current?.dispose()
      delayRef.current?.dispose()
      reverbRef.current?.dispose()
      meterRef.current?.dispose()
      analyserRef.current?.dispose()
      fftRef.current?.dispose()
      limiterRef.current?.dispose()
    }
  }, [])

  return {
    isInitialized: state.isInitialized,
    isPlaying: state.activeNotes > 0,
    activeNotes: state.activeNotes,
    initializeAudio,
    playNote,
    stopNote,
    playArpNote,
    stopArpNote,
    // Master
    setVolume,
    setMonoMode,
    // Voices
    setOscillator,
    setFilter,
    setAmpEnvelope,
    setFilterEnvelope,
    getEnvelopePosition,
    // Glide
    setGlideEnabled,
    setGlideTime,
    // Pitch bend
    setPitchBend,
    setPitchBendRange,
    // LFO
    setLFORate,
    setLFODepth,
    setLFOWaveform,
    setModRouting,
    // Highpass
    setHighpassFrequency,
    setHighpassQ,
    // Distortion
    setDistortionAmount,
    setDistortionWet,
    // Chorus
    setChorusRate,
    setChorusDepth,
    setChorusWet,
    // Phaser
    setPhaserRate,
    setPhaserDepth,
    setPhaserWet,
    // Delay
    setDelayTime,
    setDelayFeedback,
    setDelayWet,
    // Reverb
    setReverbDecay,
    setReverbWet,
    // Analysis
    getMeterLevel,
    getWaveformData,
    getFFTData,
  }
}
