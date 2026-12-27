import { useState, useCallback, useRef, useMemo, ReactNode } from 'react'
import { useAudioEngine } from '../hooks/useAudioEngine'
import { usePresets, DEFAULT_PRESET_PARAMS } from '../hooks/usePresets'
import { useTempo } from '../hooks/useTempo'
import { useArpeggiator } from '../hooks/useArpeggiator'
import {
  SynthPresetParams,
  ModulationTarget,
  EnvelopeParams,
  FilterEnvelopeParams,
  FilterParams,
  OscillatorParams,
  LFOWaveform,
  ArpPattern,
  ArpRate,
} from '../types/synth.types'
import { SynthStateContext } from './SynthStateContext'
import { SynthActionsContext } from './SynthActionsContext'
import { SynthStateContextValue, SynthActionsContextValue } from './types'

interface HeldKey {
  frequency: number
  /** How many inputs have the key down. 0 means that only Hold keeps it on. */
  holders: number
  target: 'engine' | 'arpeggiator'
}

interface SynthProviderProps {
  children: ReactNode
  getFrequency: (code: string, octave: number) => number | null
}

export function SynthProvider({ children, getFrequency }: SynthProviderProps) {
  const audioEngine = useAudioEngine()
  const presetsHook = usePresets()
  const tempoHook = useTempo()

  const [params, setParams] = useState<SynthPresetParams>(DEFAULT_PRESET_PARAMS)
  const [pitchBendValue, setPitchBendValue] = useState(0)
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set())

  // Keys that are down or on hold. A key can be held by the mouse and the computer keyboard at the same time,
  // and has to be released wherever it was sent, even if the arpeggiator was toggled since.
  const heldKeysRef = useRef<Map<string, HeldKey>>(new Map())
  const arpEnabledRef = useRef(false)
  const [hold, setHoldState] = useState(false)
  const holdRef = useRef(false)

  const arpeggiatorHook = useArpeggiator({
    playArpNote: audioEngine.playArpNote,
    stopArpNote: audioEngine.stopArpNote,
    getToneTime: tempoHook.getToneTime,
    requestTransportStart: tempoHook.requestTransportStart,
    releaseTransport: tempoHook.releaseTransport,
  })

  const { playNote, stopNote } = audioEngine
  const {
    addNote: addArpNote,
    removeNote: removeArpNote,
    setEnabled: setArpeggiatorEnabled,
  } = arpeggiatorHook

  const startKey = useCallback(
    (code: string, frequency: number, holders: number) => {
      const target = arpEnabledRef.current ? 'arpeggiator' : 'engine'
      heldKeysRef.current.set(code, { frequency, holders, target })
      if (target === 'arpeggiator') addArpNote(code, frequency)
      else playNote(code, frequency)
    },
    [playNote, addArpNote]
  )

  const stopKey = useCallback(
    (code: string) => {
      const target = heldKeysRef.current.get(code)?.target
      heldKeysRef.current.delete(code)
      if (target === 'arpeggiator') removeArpNote(code)
      else if (target === 'engine') stopNote(code)
    },
    [stopNote, removeArpNote]
  )

  const showActiveKeys = useCallback(() => setActiveKeys(new Set(heldKeysRef.current.keys())), [])

  const handleNoteOn = useCallback(
    (code: string) => {
      const pressed = heldKeysRef.current.get(code)
      if (pressed && pressed.holders > 0) {
        pressed.holders += 1
        return
      }

      const frequency = getFrequency(code, params.master.octave)
      if (!frequency) return

      // With every key up, the next one starts a new chord in place of the one on hold
      const keys = Array.from(heldKeysRef.current.entries())
      const isNewChord = keys.every(([, key]) => key.holders === 0)
      const replaced = isNewChord ? keys.map(([other]) => other).filter((c) => c !== code) : []

      if (arpEnabledRef.current) {
        // New note first, as the arpeggiator would lose its place in the beat if it ran out of notes
        startKey(code, frequency, 1)
        replaced.forEach(stopKey)
      } else {
        // Old notes first, so that they free their voices and mono mode starts a new note
        replaced.forEach(stopKey)
        startKey(code, frequency, 1)
      }
      showActiveKeys()
    },
    [params.master.octave, getFrequency, startKey, stopKey, showActiveKeys]
  )

  const handleNoteOff = useCallback(
    (code: string) => {
      const held = heldKeysRef.current.get(code)
      if (!held || held.holders === 0) return

      held.holders -= 1
      if (held.holders > 0 || holdRef.current) return

      stopKey(code)
      showActiveKeys()
    },
    [stopKey, showActiveKeys]
  )

  const setHold = useCallback(
    (enabled: boolean) => {
      holdRef.current = enabled
      setHoldState(enabled)
      if (enabled) return

      // Keys that are still down keep playing until they are let go
      Array.from(heldKeysRef.current.entries()).forEach(([code, key]) => {
        if (key.holders === 0) stopKey(code)
      })
      showActiveKeys()
    },
    [stopKey, showActiveKeys]
  )

  const toggleHold = useCallback(() => setHold(!holdRef.current), [setHold])

  const setArpEnabled = useCallback(
    (enabled: boolean) => {
      const changed = enabled !== arpEnabledRef.current
      arpEnabledRef.current = enabled
      setArpeggiatorEnabled(enabled)
      if (!changed) return

      // Hand over the notes that are on, to be arpeggiated or played as a chord
      const keys = Array.from(heldKeysRef.current.entries())
      keys.forEach(([code]) => stopKey(code))
      keys.forEach(([code, key]) => startKey(code, key.frequency, key.holders))
    },
    [setArpeggiatorEnabled, startKey, stopKey]
  )

  const handleOctaveChange = useCallback(
    (direction: 'up' | 'down') => {
      const newOctave = Math.max(
        0,
        Math.min(5, params.master.octave + (direction === 'up' ? 1 : -1))
      )
      setParams((prev) => ({
        ...prev,
        master: { ...prev.master, octave: newOctave },
      }))
    },
    [params.master.octave]
  )

  const syncParamsToEngine = useCallback(
    (loadedParams: SynthPresetParams) => {
      audioEngine.setVolume(loadedParams.master.volume)
      audioEngine.setMonoMode(loadedParams.master.mono)
      audioEngine.setOscillator(loadedParams.oscillator)
      audioEngine.setFilter(loadedParams.filter)
      audioEngine.setAmpEnvelope(loadedParams.ampEnvelope)
      audioEngine.setFilterEnvelope(loadedParams.filterEnvelope)
      audioEngine.setGlideEnabled(loadedParams.glide.enabled)
      audioEngine.setGlideTime(loadedParams.glide.time)
      audioEngine.setPitchBendRange(loadedParams.pitchBendRange)
      audioEngine.setLFORate(loadedParams.lfo.rate)
      audioEngine.setLFODepth(loadedParams.lfo.depth)
      audioEngine.setLFOWaveform(loadedParams.lfo.waveform)
      loadedParams.modRouting.forEach((r) => {
        audioEngine.setModRouting(r.target, r.amount)
      })
      audioEngine.setHighpassFrequency(loadedParams.effects.highpass.frequency)
      audioEngine.setHighpassQ(loadedParams.effects.highpass.Q)
      audioEngine.setDistortionAmount(loadedParams.effects.distortion.amount)
      audioEngine.setDistortionWet(loadedParams.effects.distortion.wet)
      audioEngine.setChorusRate(loadedParams.chorus.rate)
      audioEngine.setChorusDepth(loadedParams.chorus.depth)
      audioEngine.setChorusWet(loadedParams.chorus.wet)
      audioEngine.setPhaserRate(loadedParams.phaser.rate)
      audioEngine.setPhaserDepth(loadedParams.phaser.depth)
      audioEngine.setPhaserWet(loadedParams.phaser.wet)
      audioEngine.setDelayTime(loadedParams.effects.delay.time)
      audioEngine.setDelayFeedback(loadedParams.effects.delay.feedback)
      audioEngine.setDelayWet(loadedParams.effects.delay.wet)
      audioEngine.setReverbDecay(loadedParams.effects.reverb.decay)
      audioEngine.setReverbWet(loadedParams.effects.reverb.wet)
      tempoHook.setBpm(loadedParams.tempo.bpm)
      setArpEnabled(loadedParams.arpeggiator.enabled)
      arpeggiatorHook.setPattern(loadedParams.arpeggiator.pattern)
      arpeggiatorHook.setRate(loadedParams.arpeggiator.rate)
      arpeggiatorHook.setOctaves(loadedParams.arpeggiator.octaves)
    },
    [audioEngine, tempoHook, arpeggiatorHook, setArpEnabled]
  )

  const setVolume = useCallback((v: number) => {
    setParams((p) => ({ ...p, master: { ...p.master, volume: v } }))
    audioEngine.setVolume(v)
  }, [audioEngine])

  const setOctave = useCallback((v: number) => {
    setParams((p) => ({ ...p, master: { ...p.master, octave: v } }))
  }, [])

  const setMonoMode = useCallback((v: boolean) => {
    setParams((p) => ({ ...p, master: { ...p.master, mono: v } }))
    audioEngine.setMonoMode(v)
  }, [audioEngine])

  const setOscillator = useCallback((changed: Partial<OscillatorParams>) => {
    setParams((p) => ({ ...p, oscillator: { ...p.oscillator, ...changed } }))
    audioEngine.setOscillator(changed)
  }, [audioEngine])

  const setFilter = useCallback((changed: Partial<FilterParams>) => {
    setParams((p) => ({ ...p, filter: { ...p.filter, ...changed } }))
    audioEngine.setFilter(changed)
  }, [audioEngine])

  const setAmpEnvelope = useCallback((changed: Partial<EnvelopeParams>) => {
    setParams((p) => ({ ...p, ampEnvelope: { ...p.ampEnvelope, ...changed } }))
    audioEngine.setAmpEnvelope(changed)
  }, [audioEngine])

  const setFilterEnvelope = useCallback((changed: Partial<FilterEnvelopeParams>) => {
    setParams((p) => ({ ...p, filterEnvelope: { ...p.filterEnvelope, ...changed } }))
    audioEngine.setFilterEnvelope(changed)
  }, [audioEngine])

  const setGlideEnabled = useCallback((v: boolean) => {
    setParams((p) => ({ ...p, glide: { ...p.glide, enabled: v } }))
    audioEngine.setGlideEnabled(v)
  }, [audioEngine])

  const setGlideTime = useCallback((v: number) => {
    setParams((p) => ({ ...p, glide: { ...p.glide, time: v } }))
    audioEngine.setGlideTime(v)
  }, [audioEngine])

  const setPitchBend = useCallback((v: number) => {
    setPitchBendValue(v)
    audioEngine.setPitchBend(v)
  }, [audioEngine])

  const setPitchBendRange = useCallback((v: number) => {
    setParams((p) => ({ ...p, pitchBendRange: v }))
    audioEngine.setPitchBendRange(v)
  }, [audioEngine])

  const setLFORate = useCallback((v: number) => {
    setParams((p) => ({ ...p, lfo: { ...p.lfo, rate: v } }))
    audioEngine.setLFORate(v)
  }, [audioEngine])

  const setLFODepth = useCallback((v: number) => {
    setParams((p) => ({ ...p, lfo: { ...p.lfo, depth: v } }))
    audioEngine.setLFODepth(v)
  }, [audioEngine])

  const setLFOWaveform = useCallback((v: LFOWaveform) => {
    setParams((p) => ({ ...p, lfo: { ...p.lfo, waveform: v } }))
    audioEngine.setLFOWaveform(v)
  }, [audioEngine])

  const setModRouting = useCallback((target: ModulationTarget, amount: number) => {
    setParams((prev) => ({
      ...prev,
      modRouting: prev.modRouting.map((r) =>
        r.target === target ? { ...r, amount } : r
      ),
    }))
    audioEngine.setModRouting(target, amount)
  }, [audioEngine])

  const setHighpassFrequency = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, highpass: { ...p.effects.highpass, frequency: v } } }))
    audioEngine.setHighpassFrequency(v)
  }, [audioEngine])

  const setHighpassQ = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, highpass: { ...p.effects.highpass, Q: v } } }))
    audioEngine.setHighpassQ(v)
  }, [audioEngine])

  const setDistortionAmount = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, distortion: { ...p.effects.distortion, amount: v } } }))
    audioEngine.setDistortionAmount(v)
  }, [audioEngine])

  const setDistortionWet = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, distortion: { ...p.effects.distortion, wet: v } } }))
    audioEngine.setDistortionWet(v)
  }, [audioEngine])

  const setChorusRate = useCallback((v: number) => {
    setParams((p) => ({ ...p, chorus: { ...p.chorus, rate: v } }))
    audioEngine.setChorusRate(v)
  }, [audioEngine])

  const setChorusDepth = useCallback((v: number) => {
    setParams((p) => ({ ...p, chorus: { ...p.chorus, depth: v } }))
    audioEngine.setChorusDepth(v)
  }, [audioEngine])

  const setChorusWet = useCallback((v: number) => {
    setParams((p) => ({ ...p, chorus: { ...p.chorus, wet: v } }))
    audioEngine.setChorusWet(v)
  }, [audioEngine])

  const setPhaserRate = useCallback((v: number) => {
    setParams((p) => ({ ...p, phaser: { ...p.phaser, rate: v } }))
    audioEngine.setPhaserRate(v)
  }, [audioEngine])

  const setPhaserDepth = useCallback((v: number) => {
    setParams((p) => ({ ...p, phaser: { ...p.phaser, depth: v } }))
    audioEngine.setPhaserDepth(v)
  }, [audioEngine])

  const setPhaserWet = useCallback((v: number) => {
    setParams((p) => ({ ...p, phaser: { ...p.phaser, wet: v } }))
    audioEngine.setPhaserWet(v)
  }, [audioEngine])

  const setDelayTime = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, delay: { ...p.effects.delay, time: v } } }))
    audioEngine.setDelayTime(v)
  }, [audioEngine])

  const setDelayFeedback = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, delay: { ...p.effects.delay, feedback: v } } }))
    audioEngine.setDelayFeedback(v)
  }, [audioEngine])

  const setDelayWet = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, delay: { ...p.effects.delay, wet: v } } }))
    audioEngine.setDelayWet(v)
  }, [audioEngine])

  const setReverbDecay = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, reverb: { ...p.effects.reverb, decay: v } } }))
    audioEngine.setReverbDecay(v)
  }, [audioEngine])

  const setReverbWet = useCallback((v: number) => {
    setParams((p) => ({ ...p, effects: { ...p.effects, reverb: { ...p.effects.reverb, wet: v } } }))
    audioEngine.setReverbWet(v)
  }, [audioEngine])

  const setBpm = useCallback((v: number) => {
    setParams((p) => ({ ...p, tempo: { ...p.tempo, bpm: v } }))
    tempoHook.setBpm(v)
  }, [tempoHook])

  const setArpPattern = useCallback((v: ArpPattern) => {
    arpeggiatorHook.setPattern(v)
  }, [arpeggiatorHook])

  const setArpRate = useCallback((v: ArpRate) => {
    arpeggiatorHook.setRate(v)
  }, [arpeggiatorHook])

  const setArpOctaves = useCallback((v: 1 | 2 | 3) => {
    arpeggiatorHook.setOctaves(v)
  }, [arpeggiatorHook])

  const loadPreset = useCallback((id: string) => {
    const loadedParams = presetsHook.loadPreset(id)
    if (loadedParams) {
      setParams(loadedParams)
      syncParamsToEngine(loadedParams)
    }
    return loadedParams
  }, [presetsHook, syncParamsToEngine])

  const initPreset = useCallback(() => {
    const initParams = presetsHook.initPreset()
    setParams(initParams)
    syncParamsToEngine(initParams)
    return initParams
  }, [presetsHook, syncParamsToEngine])

  const handleReset = useCallback(() => {
    setParams(DEFAULT_PRESET_PARAMS)
    syncParamsToEngine(DEFAULT_PRESET_PARAMS)
    setPitchBendValue(0)
    audioEngine.setPitchBend(0)
    setHold(false)
  }, [syncParamsToEngine, audioEngine, setHold])

  const getCurrentParams = useCallback((): SynthPresetParams => {
    return {
      ...params,
      arpeggiator: arpeggiatorHook.params,
      tempo: { bpm: tempoHook.bpm },
    }
  }, [params, arpeggiatorHook.params, tempoHook.bpm])

  const stateValue = useMemo<SynthStateContextValue>(() => ({
    params,
    pitchBendValue,
    activeKeys,
    hold,
    isInitialized: audioEngine.isInitialized,
    isPlaying: audioEngine.isPlaying,
    tempo: {
      bpm: tempoHook.bpm,
      isPlaying: tempoHook.isPlaying,
    },
    arpeggiator: {
      params: arpeggiatorHook.params,
    },
    presets: {
      presets: presetsHook.presets,
      currentPresetId: presetsHook.currentPresetId,
    },
  }), [
    params,
    pitchBendValue,
    activeKeys,
    hold,
    audioEngine.isInitialized,
    audioEngine.isPlaying,
    tempoHook.bpm,
    tempoHook.isPlaying,
    arpeggiatorHook.params,
    presetsHook.presets,
    presetsHook.currentPresetId,
  ])

  const actionsValue = useMemo<SynthActionsContextValue>(() => ({
    initializeAudio: audioEngine.initializeAudio,
    handleNoteOn,
    handleNoteOff,
    toggleHold,
    handleOctaveChange,
    setVolume,
    setOctave,
    setMonoMode,
    setOscillator,
    setFilter,
    setAmpEnvelope,
    setFilterEnvelope,
    setGlideEnabled,
    setGlideTime,
    setPitchBend,
    setPitchBendRange,
    setLFORate,
    setLFODepth,
    setLFOWaveform,
    setModRouting,
    setHighpassFrequency,
    setHighpassQ,
    setDistortionAmount,
    setDistortionWet,
    setChorusRate,
    setChorusDepth,
    setChorusWet,
    setPhaserRate,
    setPhaserDepth,
    setPhaserWet,
    setDelayTime,
    setDelayFeedback,
    setDelayWet,
    setReverbDecay,
    setReverbWet,
    getMeterLevel: audioEngine.getMeterLevel,
    getWaveformData: audioEngine.getWaveformData,
    getFFTData: audioEngine.getFFTData,
    getEnvelopePosition: audioEngine.getEnvelopePosition,
    setBpm,
    tapTempo: tempoHook.tapTempo,
    toggleTransport: tempoHook.toggleTransport,
    startTransport: tempoHook.startTransport,
    stopTransport: tempoHook.stopTransport,
    getNoteTime: tempoHook.getNoteTime,
    setArpEnabled,
    setArpPattern,
    setArpRate,
    setArpOctaves,
    clearArpNotes: arpeggiatorHook.clearNotes,
    loadPreset,
    savePreset: presetsHook.savePreset,
    deletePreset: presetsHook.deletePreset,
    initPreset,
    isUserPreset: presetsHook.isUserPreset,
    handleReset,
    getCurrentParams,
  }), [
    audioEngine.initializeAudio,
    audioEngine.getMeterLevel,
    audioEngine.getWaveformData,
    audioEngine.getFFTData,
    audioEngine.getEnvelopePosition,
    handleNoteOn,
    handleNoteOff,
    toggleHold,
    handleOctaveChange,
    setVolume,
    setOctave,
    setMonoMode,
    setOscillator,
    setFilter,
    setAmpEnvelope,
    setFilterEnvelope,
    setGlideEnabled,
    setGlideTime,
    setPitchBend,
    setPitchBendRange,
    setLFORate,
    setLFODepth,
    setLFOWaveform,
    setModRouting,
    setHighpassFrequency,
    setHighpassQ,
    setDistortionAmount,
    setDistortionWet,
    setChorusRate,
    setChorusDepth,
    setChorusWet,
    setPhaserRate,
    setPhaserDepth,
    setPhaserWet,
    setDelayTime,
    setDelayFeedback,
    setDelayWet,
    setReverbDecay,
    setReverbWet,
    setBpm,
    tempoHook.tapTempo,
    tempoHook.toggleTransport,
    tempoHook.startTransport,
    tempoHook.stopTransport,
    tempoHook.getNoteTime,
    setArpEnabled,
    setArpPattern,
    setArpRate,
    setArpOctaves,
    arpeggiatorHook.clearNotes,
    loadPreset,
    presetsHook.savePreset,
    presetsHook.deletePreset,
    initPreset,
    presetsHook.isUserPreset,
    handleReset,
    getCurrentParams,
  ])

  return (
    <SynthStateContext.Provider value={stateValue}>
      <SynthActionsContext.Provider value={actionsValue}>
        {children}
      </SynthActionsContext.Provider>
    </SynthStateContext.Provider>
  )
}
