import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  Preset,
  SynthPresetParams,
  PresetCategory,
  DEFAULT_MASTER_PARAMS,
  DEFAULT_EFFECT_PARAMS,
  DEFAULT_LFO_PARAMS,
  DEFAULT_MOD_ROUTING,
  DEFAULT_OSCILLATOR_PARAMS,
  DEFAULT_GLIDE_PARAMS,
  DEFAULT_FILTER_PARAMS,
  DEFAULT_AMP_ENVELOPE_PARAMS,
  DEFAULT_FILTER_ENVELOPE_PARAMS,
  DEFAULT_CHORUS_PARAMS,
  DEFAULT_PHASER_PARAMS,
  DEFAULT_ARPEGGIATOR_PARAMS,
  DEFAULT_TEMPO_PARAMS,
  DEFAULT_PITCH_BEND_RANGE,
} from '../types/synth.types'
import { FACTORY_PRESETS } from '../constants/factoryPresets'
import { migratePresetParams } from '../utils/presetMigration'

// From before the app was called Contour. Changing it would lose the presets people have saved
const STORAGE_KEY = 'web-monosynth-presets'

export const DEFAULT_PRESET_PARAMS: SynthPresetParams = {
  version: 2,
  master: DEFAULT_MASTER_PARAMS,
  effects: DEFAULT_EFFECT_PARAMS,
  oscillator: DEFAULT_OSCILLATOR_PARAMS,
  lfo: DEFAULT_LFO_PARAMS,
  modRouting: DEFAULT_MOD_ROUTING,
  glide: DEFAULT_GLIDE_PARAMS,
  filter: DEFAULT_FILTER_PARAMS,
  ampEnvelope: DEFAULT_AMP_ENVELOPE_PARAMS,
  filterEnvelope: DEFAULT_FILTER_ENVELOPE_PARAMS,
  chorus: DEFAULT_CHORUS_PARAMS,
  phaser: DEFAULT_PHASER_PARAMS,
  arpeggiator: DEFAULT_ARPEGGIATOR_PARAMS,
  tempo: DEFAULT_TEMPO_PARAMS,
  pitchBendRange: DEFAULT_PITCH_BEND_RANGE,
}

export function usePresets() {
  const [userPresets, setUserPresets] = useState<Preset[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as Preset[]
        // Migrate old presets
        const migrated = parsed.map((preset) => ({
          ...preset,
          params: migratePresetParams(preset.params),
        }))
        return migrated
      }
    } catch (e) {
      console.error('Failed to load presets from localStorage:', e)
    }
    return []
  })
  const [currentPresetId, setCurrentPresetId] = useState<string | null>(null)
  const persistedPresets = useRef(userPresets)

  useEffect(() => {
    if (persistedPresets.current === userPresets) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userPresets))
      persistedPresets.current = userPresets
    } catch (e) {
      console.error('Failed to save presets to localStorage:', e)
    }
  }, [userPresets])

  const allPresets = useMemo(() => [...FACTORY_PRESETS, ...userPresets], [userPresets])

  const getPresetById = useCallback(
    (id: string) => {
      return allPresets.find((p) => p.id === id)
    },
    [allPresets]
  )

  const savePreset = useCallback(
    (name: string, category: PresetCategory, params: SynthPresetParams) => {
      const newPreset: Preset = {
        id: `user-${crypto.randomUUID()}`,
        name,
        category,
        params,
      }
      setUserPresets((prev) => [...prev, newPreset])
      setCurrentPresetId(newPreset.id)
      return newPreset
    },
    []
  )

  const deletePreset = useCallback((id: string) => {
    // Only allow deleting user presets
    if (!id.startsWith('user-')) return false
    setUserPresets((prev) => prev.filter((p) => p.id !== id))
    setCurrentPresetId(null)
    return true
  }, [])

  const loadPreset = useCallback(
    (id: string): SynthPresetParams | null => {
      const preset = getPresetById(id)
      if (preset) {
        setCurrentPresetId(id)
        return preset.params
      }
      return null
    },
    [getPresetById]
  )

  const initPreset = useCallback(() => {
    setCurrentPresetId(null)
    return DEFAULT_PRESET_PARAMS
  }, [])

  const isUserPreset = useCallback((id: string) => {
    return id.startsWith('user-')
  }, [])

  return {
    presets: allPresets,
    userPresets,
    factoryPresets: FACTORY_PRESETS,
    currentPresetId,
    getPresetById,
    savePreset,
    deletePreset,
    loadPreset,
    initPreset,
    isUserPreset,
  }
}
