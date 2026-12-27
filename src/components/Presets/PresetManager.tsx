import { useState, useCallback } from 'react'
import { Preset, PresetCategory, SynthPresetParams } from '../../types/synth.types'
import { PresetModal } from './PresetModal'

interface PresetManagerProps {
  presets: Preset[]
  currentPresetId: string | null
  onLoadPreset: (id: string) => SynthPresetParams | null
  onSavePreset: (name: string, category: PresetCategory, params: SynthPresetParams) => void
  onDeletePreset: (id: string) => boolean
  onInitPreset: () => SynthPresetParams
  onReset: () => void
  getCurrentParams: () => SynthPresetParams
  isUserPreset: (id: string) => boolean
}

const CATEGORIES: { value: PresetCategory; label: string }[] = [
  { value: 'bass', label: 'Bass' },
  { value: 'lead', label: 'Lead' },
  { value: 'pad', label: 'Pad' },
  { value: 'fx', label: 'FX' },
  { value: 'user', label: 'User' },
]

export function PresetManager({
  presets,
  currentPresetId,
  onLoadPreset,
  onSavePreset,
  onDeletePreset,
  onInitPreset,
  onReset,
  getCurrentParams,
  isUserPreset,
}: PresetManagerProps) {
  const [activeCategory, setActiveCategory] = useState<PresetCategory | 'all'>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)

  const filteredPresets =
    activeCategory === 'all' ? presets : presets.filter((p) => p.category === activeCategory)

  const currentPreset = currentPresetId ? presets.find((p) => p.id === currentPresetId) : null

  const handleSave = useCallback(
    (name: string, category: PresetCategory) => {
      const params = getCurrentParams()
      onSavePreset(name, category, params)
      setIsModalOpen(false)
    },
    [getCurrentParams, onSavePreset]
  )

  const handleDelete = useCallback(() => {
    if (currentPresetId && isUserPreset(currentPresetId)) {
      if (confirm('Delete this preset?')) {
        onDeletePreset(currentPresetId)
      }
    }
  }, [currentPresetId, isUserPreset, onDeletePreset])

  return (
    <div className="preset-manager">
      {/* Category tabs */}
      <div className="preset-categories">
        <button
          className={`${
            activeCategory === 'all'
              ? 'bg-ableton-orange text-ableton-bg'
              : 'text-ableton-text-secondary hover:bg-ableton-surface-light'
          }`}
          aria-pressed={activeCategory === 'all'}
          onClick={() => setActiveCategory('all')}
        >
          All
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            className={`${
              activeCategory === cat.value
                ? 'bg-ableton-orange text-ableton-bg'
                : 'text-ableton-text-secondary hover:bg-ableton-surface-light'
            }`}
            aria-pressed={activeCategory === cat.value}
            onClick={() => setActiveCategory(cat.value)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <select
        aria-label="Preset"
        className="preset-select"
        value={currentPresetId ?? ''}
        onChange={(event) => {
          onLoadPreset(event.target.value)
          // Hand the computer keyboard back to the synth
          event.target.blur()
        }}
      >
        <option value="" disabled>
          {filteredPresets.length ? 'Choose a preset' : 'No presets in this category'}
        </option>
        {currentPreset && !filteredPresets.includes(currentPreset) && (
          <option value={currentPreset.id} hidden>
            {currentPreset.name}
          </option>
        )}
        {filteredPresets.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {preset.name}
          </option>
        ))}
      </select>

      {/* Action buttons */}
      <div className="preset-actions">
        <button type="button" onClick={onInitPreset}>
          Init
        </button>
        <button type="button" onClick={onReset}>
          Reset
        </button>
        <button type="button" onClick={() => setIsModalOpen(true)}>
          Save
        </button>
        {currentPresetId && isUserPreset(currentPresetId) && (
          <button type="button" className="preset-delete" onClick={handleDelete}>
            Del
          </button>
        )}
      </div>

      {/* Save modal */}
      {isModalOpen && (
        <PresetModal
          onSave={handleSave}
          onCancel={() => setIsModalOpen(false)}
          initialName={currentPreset?.name || ''}
          initialCategory={currentPreset?.category || 'user'}
        />
      )}
    </div>
  )
}
