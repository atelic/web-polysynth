import { Key } from './Key'
import { KEY_MAPPING } from '../../constants/frequencies'

interface KeyboardProps {
  activeKeys: Set<string>
  onNoteOn: (code: string) => void
  onNoteOff: (code: string) => void
  className?: string
}

export function Keyboard({ activeKeys, onNoteOn, onNoteOff, className = '' }: KeyboardProps) {
  // Separate white and black keys for layout
  const whiteKeys = KEY_MAPPING.filter((k) => !k.isBlack)
  const blackKeys = KEY_MAPPING.filter((k) => k.isBlack)

  // Map black keys to their positions relative to white keys
  const blackKeyPositions: Record<string, number> = {
    KeyW: 0, // Between C and D (position 0-1)
    KeyE: 1, // Between D and E (position 1-2)
    KeyT: 3, // Between F and G (position 3-4)
    KeyY: 4, // Between G and A (position 4-5)
    KeyU: 5, // Between A and B (position 5-6)
    KeyO: 7, // Between C and D (octave 2)
  }

  return (
    <div className={className}>
      <div className="keybed">
        <div className="keybed__keys">
          {whiteKeys.map((key, index) => {
            const blackKey = blackKeys.find((bk) => blackKeyPositions[bk.code] === index)
            return (
              <div key={key.code} className="relative">
                <Key
                  noteName={key.noteName}
                  keyCode={key.code}
                  isBlack={false}
                  isActive={activeKeys.has(key.code)}
                  onNoteOn={() => onNoteOn(key.code)}
                  onNoteOff={() => onNoteOff(key.code)}
                />
                {blackKey ? (
                  <Key
                    noteName={blackKey.noteName}
                    keyCode={blackKey.code}
                    isBlack={true}
                    isActive={activeKeys.has(blackKey.code)}
                    onNoteOn={() => onNoteOn(blackKey.code)}
                    onNoteOff={() => onNoteOff(blackKey.code)}
                  />
                ) : null}
              </div>
            )
          })}
        </div>
      </div>

      <p className="keybed-hint">
        <span>Play with A–L and W E T Y U O</span>
        <span>Shift octave with Z / X</span>
        <span>Hold notes with C</span>
      </p>
    </div>
  )
}
