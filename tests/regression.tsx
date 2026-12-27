// Run npm run dev, then open /web-polysynth/tests/regression.html.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import * as Tone from 'tone'
import { VoiceAllocator } from '../src/audio/VoiceAllocator'
import { useKeyboard } from '../src/hooks/useKeyboard'
import { migratePresetParams } from '../src/utils/presetMigration'
import { VoiceParams } from '../src/audio/Voice'
import { DEFAULT_PRESET_PARAMS, usePresets } from '../src/hooks/usePresets'

const storageKey = 'web-monosynth-presets'
const original = localStorage.getItem(storageKey)
const root = createRoot(document.getElementById('root')!)
const notes: string[] = []
let presets: ReturnType<typeof usePresets>

export function Harness() {
  presets = usePresets()
  useKeyboard({
    onNoteOn: (code) => notes.push(`on:${code}`),
    onNoteOff: (code) => notes.push(`off:${code}`),
    onOctaveChange: (direction) => notes.push(direction),
    onToggleHold: () => notes.push('hold'),
  })
  return <input aria-label="Preset name" />
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

function key(target: EventTarget, type: string, code: string, options = {}) {
  const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...options })
  target.dispatchEvent(event)
  return event
}

type Patch = { [K in keyof VoiceParams]?: Partial<VoiceParams[K]> }

/** Renders notes offline, and returns a function that measures 100ms of the output. */
async function renderVoices(
  seconds: number,
  play: (voices: VoiceAllocator) => void,
  patch: Patch = {}
) {
  const { oscillator, filter, ampEnvelope, filterEnvelope } = DEFAULT_PRESET_PARAMS
  const params: VoiceParams = {
    oscillator: { ...oscillator, waveform: 'sine', ...patch.oscillator },
    filter: { ...filter, ...patch.filter },
    ampEnvelope: { ...ampEnvelope, release: 0.1, ...patch.ampEnvelope },
    filterEnvelope: { ...filterEnvelope, ...patch.filterEnvelope },
  }
  const buffer = await Tone.Offline(({ destination }) => {
    play(new VoiceAllocator(4, params, destination))
  }, seconds)
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : buffer.getChannelData(0)
  const samples = buffer.getChannelData(0)
  return (time: number) => {
    const start = Math.round(time * buffer.sampleRate)
    const window = samples.slice(start, start + Math.round(buffer.sampleRate * 0.1))
    const crossings = window.reduce(
      (count, sample, i) => count + (i > 0 && window[i - 1] < 0 && sample >= 0 ? 1 : 0),
      0
    )
    const mean = window.reduce((sum, sample) => sum + sample, 0) / window.length
    const rms = Math.sqrt(window.reduce((sum, sample) => sum + sample * sample, 0) / window.length)
    const high = window.reduce((sum, sample) => sum + (sample > mean ? 1 : 0), 0) / window.length
    return {
      level: Math.max(...window.map(Math.abs)),
      frequency: crossings * 10,
      mean,
      rms,
      /** How different the two speakers are, from 0 (mono) */
      width: Math.max(...window.map((sample, i) => Math.abs(sample - right[start + i]))),
      /** Part of the time spent high, which is the width of a pulse */
      duty: high,
    }
  }
}

async function checkVoices() {
  const mono = await renderVoices(2, (voices) => {
    voices.setMono(true, 0)
    voices.noteOn('a', 200, 0.1)
    voices.noteOn('b', 400, 0.2)
    voices.noteOff('a', 0.3)
    voices.noteOff('b', 1)
  })
  assert(Math.abs(mono(0.5).frequency - 400) <= 10, 'Mono must keep playing the newest held note')
  assert(mono(1.5).level < 0.001, 'Releasing mono notes in any order must end in silence')

  const poly = await renderVoices(2, (voices) => {
    ;['a', 'b', 'c', 'd', 'e'].forEach((id, i) => voices.noteOn(id, 200 + i * 50, 0.1))
    assert(voices.heldCount === 4, 'A fifth note must steal a voice')
    ;['a', 'b', 'c', 'd', 'e'].forEach((id) => voices.noteOff(id, 1))
  })
  assert(poly(1.5).level < 0.001, 'Releasing a chord must end in silence')

  const switched = await renderVoices(3, (voices) => {
    voices.noteOn('a', 200, 0.1)
    voices.noteOn('b', 400, 0.2)
    voices.setMono(true, 0.5)
    voices.setMono(false, 1)
    voices.noteOff('b', 1.5)
    voices.noteOff('a', 2)
  })
  assert(Math.abs(switched(0.8).frequency - 400) <= 10, 'Mono must take over the newest held note')
  assert(Math.abs(switched(1.8).frequency - 200) <= 10, 'Poly must bring back every held note')
  assert(switched(2.5).level < 0.001, 'Notes must still end after switching to mono and back')

  const early = await renderVoices(2, (voices) => {
    voices.noteOn('arp', 200, 0.5)
    voices.noteOff('arp', 0.4)
  })
  assert(early(1.5).level < 0.001, 'A release must win over an attack scheduled after it')

  const glide = await renderVoices(3, (voices) => {
    voices.setMono(true, 0)
    voices.noteOn('a', 200, 0)
    voices.noteOn('b', 800, 1, 1)
  })
  assert(
    Math.abs(glide(1.45).frequency - 400) <= 20,
    'Glide must be halfway up after half its time'
  )
  assert(Math.abs(glide(2.5).frequency - 800) <= 10, 'Glide must land on the new note')
}

async function checkSoundShaping() {
  const hold = (voices: VoiceAllocator) => voices.noteOn('a', 200, 0.1)

  const amp = await renderVoices(
    2,
    (voices) => {
      voices.noteOn('a', 200, 0.1)
      voices.noteOff('a', 1.5)
    },
    { ampEnvelope: { attack: 0.2, decay: 0.3, sustain: 0.25, release: 0.2 } }
  )
  assert(Math.abs(amp(0.15).level - 0.75) < 0.05, 'Attack must rise over its whole time')
  assert(Math.abs(amp(1).level - 0.25) < 0.02, 'A held note must settle at the sustain level')
  assert(amp(1.8).level < 0.001, 'Release must end in silence')

  const sustain = await renderVoices(2, (voices) => {
    hold(voices)
    voices.setAmpEnvelope({ sustain: 0.3 }, 1)
  })
  assert(Math.abs(sustain(0.8).level - 0.9) < 0.02, 'Sustain must hold')
  assert(Math.abs(sustain(1.2).level - 0.3) < 0.02, 'Held notes must follow the sustain control')

  const pulse = await renderVoices(1, hold, {
    oscillator: { waveform: 'square', pulseWidth: 0.25 },
  })
  assert(Math.abs(pulse(0.5).duty - 0.25) < 0.03, 'Pulse width must set the duty cycle')
  assert(Math.abs(pulse(0.5).mean) < 0.03, 'Pulses must be centred on zero')

  const bent = await renderVoices(
    1,
    (voices) => {
      voices.setBend(1200, 0.01, 0)
      hold(voices)
    },
    { oscillator: { waveform: 'square', pulseWidth: 0.25 } }
  )
  assert(Math.abs(bent(0.5).duty - 0.25) < 0.03, 'Pulse width must survive pitch bend')

  const tuned = await renderVoices(1, hold, {
    oscillator: { level: 0, osc2Level: 1, osc2Waveform: 'sine', osc2Semitones: 12 },
  })
  assert(Math.abs(tuned(0.5).frequency - 400) <= 10, 'Osc 2 must be tuned in semitones')

  const swept = await renderVoices(2, hold, {
    filter: { frequency: 50, slope: 24 },
    filterEnvelope: { attack: 0.01, decay: 0.6, sustain: 0, amount: 0.8 },
  })
  assert(swept(0.11).rms > 0.4, 'The filter envelope must open the filter')
  assert(swept(1.5).rms < 0.02, 'The filter must close again when its envelope falls')

  const second = await renderVoices(
    2,
    (voices) => {
      voices.noteOn('a', 200, 0.1)
      voices.noteOn('b', 200, 1)
    },
    {
      filter: { frequency: 50, slope: 24 },
      filterEnvelope: { attack: 0.01, decay: 0.6, sustain: 0, amount: 0.8 },
    }
  )
  assert(second(1.01).rms > 0.4, 'Every note must get its own filter envelope')

  const tracked = async (keyTracking: number) =>
    (
      await renderVoices(1, (voices) => voices.noteOn('a', 2093, 0.1), {
        filter: { frequency: 500, slope: 24, keyTracking },
      })
    )(0.5).rms
  assert((await tracked(1)) > 4 * (await tracked(0)), 'Key tracking must open the filter higher up')

  const zap = await renderVoices(1, hold, {
    filterEnvelope: { attack: 0.001, decay: 0.001, sustain: 1, pitchAmount: 0.25 },
  })
  assert(Math.abs(zap(0.5).frequency - 400) <= 10, 'The filter envelope must be able to move pitch')
}

async function checkUnison() {
  const hold = (voices: VoiceAllocator) => voices.noteOn('a', 200, 0.1)
  // Copies drift in and out of phase, so loudness is averaged over a few seconds
  const loudness = (measure: Awaited<ReturnType<typeof renderVoices>>) => {
    const windows = Array.from({ length: 36 }, (_, i) => measure(0.3 + i * 0.1).rms ** 2)
    return Math.sqrt(windows.reduce((sum, power) => sum + power, 0) / windows.length)
  }
  const saw = { waveform: 'sawtooth' as const, unisonDetune: 30, unisonSpread: 0 }

  const single = await renderVoices(4, hold, { oscillator: { ...saw, unisonSpread: 1 } })
  assert(single(1).width < 0.0001, 'One unison voice must stay in the middle')
  assert(Math.abs(single(1).frequency - 200) <= 10, 'One unison voice must stay in tune')

  for (const unisonVoices of [2, 3, 7, 16]) {
    const stack = await renderVoices(4, hold, { oscillator: { ...saw, unisonVoices } })
    const ratio = loudness(stack) / loudness(single)
    assert(ratio > 0.75 && ratio < 1.3, `${unisonVoices} voices must be as loud as one: ${ratio}`)
    assert(stack(1).width < 0.0001, 'Without spread, unison must stay in the middle')
  }

  const wide = await renderVoices(2, hold, {
    oscillator: { ...saw, unisonVoices: 5, unisonSpread: 1 },
  })
  assert(wide(1).width > 0.2, 'Spread must widen the stereo image')

  const pulse = await renderVoices(2, hold, {
    oscillator: {
      waveform: 'square',
      pulseWidth: 0.25,
      unisonVoices: 2,
      unisonDetune: 0,
      unisonSpread: 0,
    },
  })
  assert(Math.abs(pulse(1).mean) < 0.03, 'Unison pulses must be centred on zero')

  const changed = await renderVoices(3, (voices) => {
    hold(voices)
    voices.setOscillators({ unisonVoices: 7 })
    voices.setOscillators({ unisonVoices: 1 })
    voices.noteOff('a', 2)
  })
  assert(Math.abs(changed(1).level - 0.9) < 0.02, 'Turning unison off must leave one full voice')
  assert(changed(2.5).level < 0.001, 'Unison notes must end in silence')

  // Throws if a voice disposes its signals before the oscillators that disconnect from them
  await renderVoices(0.1, (voices) => voices.dispose())
}

/**
 * Silent voices disconnect themselves, which only happens in real time. Returns false if the browser
 * won't play audio, which some don't until the page is clicked.
 */
async function checkSleepingVoices() {
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
  const original = Tone.getContext()
  const context = new Tone.Context()
  Tone.setContext(context)
  try {
    void context.resume()
    await wait(300)
    if (context.state !== 'running') return false

    const { oscillator, filter, ampEnvelope, filterEnvelope } = DEFAULT_PRESET_PARAMS
    const analyser = new Tone.Analyser('waveform', 2048)
    const output = new Tone.Gain(1).connect(analyser)
    const level = () => Math.max(...(analyser.getValue() as Float32Array).map(Math.abs))
    const params = {
      oscillator: { ...oscillator, waveform: 'square' as const, unisonVoices: 2 },
      filter,
      ampEnvelope: { ...ampEnvelope, release: 0.1 },
      filterEnvelope,
    }
    const voices = new VoiceAllocator(2, params, output)
    for (const round of [1, 2, 3]) {
      voices.noteOn('a', 200, context.immediate())
      await wait(300)
      assert(level() > 0.3, `A voice must sound again after going silent (round ${round})`)
      voices.noteOff('a', context.immediate())
      await wait(500)
      assert(level() < 0.001, 'A released voice must be silent')
    }

    // A note that starts while the last one fades must not be cut off with it
    voices.setMono(true, context.immediate())
    voices.noteOn('a', 200, context.immediate())
    await wait(100)
    voices.noteOff('a', context.immediate())
    voices.noteOn('b', 200, context.immediate())
    await wait(500)
    assert(level() > 0.3, 'A new note must keep its voice connected')
    voices.setOscillators({ level: 0 })
    await wait(300)
    voices.setOscillators({ level: 1 })
    await wait(300)
    assert(level() > 0.3, 'An oscillator must come back after being turned down')
    voices.dispose()
    return true
  } finally {
    Tone.setContext(original)
    void context.close()
  }
}

function checkMigration() {
  const old = migratePresetParams({
    master: { volume: -6, attack: 0.2, release: 0.7, waveform: 'square', octave: 2, mono: true },
    effects: { lowpass: { frequency: 400, Q: 12 }, highpass: { frequency: 40, Q: 1 } },
    lfo: { rate: 3, depth: 0.5, waveform: 'sine' },
    modRouting: [{ target: 'filterCutoff', amount: 0.4, enabled: false }],
    filterEnvelope: { attack: 0.001, decay: 0.15, sustain: 0.1, release: 0.1, amount: 0.8 },
  })
  assert(old.ampEnvelope.attack === 0.2 && old.ampEnvelope.sustain === 0.9, 'Keeps the amp shape')
  assert(old.oscillator.waveform === 'square' && old.filter.Q === 12, 'Keeps the sound settings')
  assert(old.modRouting[0].amount === 0, 'An LFO route that was off must stay off')
  const peak = 400 * Math.pow(2, old.filterEnvelope.amount * 8)
  assert(Math.abs(peak - 6800) < 1, 'Old presets must open the filter as far as before')
  assert(
    JSON.stringify(migratePresetParams(old)) === JSON.stringify(old),
    'Current presets must load unchanged'
  )

  const beforeUnison: Record<string, unknown> = { ...DEFAULT_PRESET_PARAMS.oscillator }
  delete beforeUnison.unisonVoices
  delete beforeUnison.unisonDetune
  delete beforeUnison.unisonSpread
  const loaded = migratePresetParams({ ...DEFAULT_PRESET_PARAMS, oscillator: beforeUnison })
  assert(loaded.oscillator.unisonVoices === 1, 'Presets saved before unison must sound the same')
}

try {
  const saved = {
    id: 'user-check',
    name: 'Saved patch',
    category: 'user',
    params: DEFAULT_PRESET_PARAMS,
  }
  localStorage.setItem(storageKey, JSON.stringify([saved]))
  flushSync(() =>
    root.render(
      <StrictMode>
        <Harness />
      </StrictMode>
    )
  )
  assert(presets!.userPresets.length === 1, 'StrictMode must retain saved presets')
  assert(JSON.parse(localStorage.getItem(storageKey)!).length === 1, 'Mount must not erase storage')

  const input = document.querySelector('input')!
  assert(!key(input, 'keydown', 'KeyA').defaultPrevented, 'Typing must not be intercepted')
  key(input, 'keyup', 'KeyA')
  key(input, 'keydown', 'KeyZ')
  key(window, 'keydown', 'KeyA', { metaKey: true })
  key(window, 'keyup', 'KeyA')
  assert(notes.length === 0, 'Typing and browser shortcuts must not play notes or change octave')

  key(window, 'keydown', 'KeyA')
  key(window, 'keydown', 'KeyA', { repeat: true })
  key(input, 'keyup', 'KeyA')
  assert(notes.join(',') === 'on:KeyA,off:KeyA', 'A held note must release even after focus moves')
  notes.length = 0
  key(window, 'keydown', 'KeyS')
  window.dispatchEvent(new Event('blur'))
  assert(notes.join(',') === 'on:KeyS,off:KeyS', 'Blur must release held notes')

  notes.length = 0
  key(window, 'keydown', 'KeyD')
  key(window, 'keydown', 'MetaLeft', { key: 'Meta', metaKey: true })
  assert(notes.join(',') === 'on:KeyD,off:KeyD', 'Pressing Cmd must release held notes')

  notes.length = 0
  key(input, 'keydown', 'KeyC')
  key(window, 'keydown', 'KeyC', { metaKey: true })
  assert(notes.length === 0, 'Typing and copying must not toggle hold')
  key(window, 'keydown', 'KeyC')
  key(window, 'keydown', 'KeyC', { repeat: true })
  assert(notes.join(',') === 'hold', 'C must toggle hold once per press')

  await checkVoices()
  await checkSoundShaping()
  await checkUnison()
  const checkedSleep = await checkSleepingVoices()
  checkMigration()

  flushSync(() => presets!.savePreset('New patch', 'user', DEFAULT_PRESET_PARAMS))
  assert(
    JSON.parse(localStorage.getItem(storageKey)!).length === 2,
    'Saving must persist both presets'
  )
  const id = presets!.currentPresetId!
  flushSync(() => presets!.deletePreset(id))
  assert(
    JSON.parse(localStorage.getItem(storageKey)!).length === 1,
    'Deleting must preserve other presets'
  )
  document.getElementById('result')!.textContent =
    'PASS: preset persistence, typing, shortcuts, note release, blur, voices, glide, sound shaping, unison, and preset migration' +
    (checkedSleep ? ', and sleeping voices' : '. SKIPPED: sleeping voices, as audio is blocked')
} catch (error) {
  document.getElementById('result')!.textContent = `FAIL: ${error}`
  throw error
} finally {
  root.unmount()
  if (original === null) localStorage.removeItem(storageKey)
  else localStorage.setItem(storageKey, original)
}
