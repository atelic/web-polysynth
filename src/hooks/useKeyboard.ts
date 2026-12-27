import { useEffect, useCallback, useRef } from 'react'
import { NOTE_KEY_CODES } from '../constants/frequencies'

interface UseKeyboardOptions {
  onNoteOn: (code: string) => void
  onNoteOff: (code: string) => void
  onOctaveChange: (direction: 'up' | 'down') => void
  onToggleHold: () => void
  enabled?: boolean
}

export function useKeyboard({
  onNoteOn,
  onNoteOff,
  onOctaveChange,
  onToggleHold,
  enabled = true,
}: UseKeyboardOptions) {
  const activeKeysRef = useRef<Set<string>>(new Set())

  const releaseAllKeys = useCallback(() => {
    activeKeysRef.current.forEach((code) => onNoteOff(code))
    activeKeysRef.current.clear()
  }, [onNoteOff])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // macOS never sends keyup for keys that are let go while Cmd is down
      if (e.key === 'Meta') releaseAllKeys()

      if (!enabled || e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest('input, textarea, select, dialog'))
      )
        return

      // Prevent default for synth keys to avoid browser shortcuts
      if (NOTE_KEY_CODES.has(e.code) || ['KeyZ', 'KeyX', 'KeyC'].includes(e.code)) {
        e.preventDefault()
      }

      if (e.code === 'KeyZ') {
        onOctaveChange('down')
        return
      }

      if (e.code === 'KeyX') {
        onOctaveChange('up')
        return
      }

      if (e.code === 'KeyC') {
        onToggleHold()
        return
      }

      if (NOTE_KEY_CODES.has(e.code) && !activeKeysRef.current.has(e.code)) {
        activeKeysRef.current.add(e.code)
        onNoteOn(e.code)
      }
    },
    [enabled, onNoteOn, onOctaveChange, onToggleHold, releaseAllKeys]
  )

  const handleKeyUp = useCallback(
    (e: KeyboardEvent) => {
      if (!enabled) return

      if (activeKeysRef.current.delete(e.code)) {
        onNoteOff(e.code)
      }
    },
    [enabled, onNoteOff]
  )

  useEffect(() => {
    if (!enabled) return

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    // Key releases that happen in another window or tab never reach this one
    window.addEventListener('blur', releaseAllKeys)
    document.addEventListener('visibilitychange', releaseAllKeys)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', releaseAllKeys)
      document.removeEventListener('visibilitychange', releaseAllKeys)
    }
  }, [enabled, handleKeyDown, handleKeyUp, releaseAllKeys])

  return {
    activeKeys: activeKeysRef.current,
  }
}
