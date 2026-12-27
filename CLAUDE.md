# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Contour is a browser-based polyphonic synthesizer built with React 18, TypeScript, and Tone.js. Features an Ableton-inspired dark theme UI with real-time audio effects, arpeggiator, and preset system.

## Commands

- `npm run dev` - Start Vite development server
- `npm run build` - TypeScript check and production build
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier
- `npm run deploy` - Build and deploy to GitHub Pages

**Note**: Requires Node 25.2.1 (use `source ~/.nvm/nvm.sh && nvm use` before running commands)

## Architecture

### Component Hierarchy

```
App.tsx
└── SynthProvider (context for all synth state)
    └── Synth.tsx (main container)
        ├── MasterModule (volume, octave, mono)
        ├── OscillatorModule (osc 1, osc 2, pulse width, unison, sub, noise)
        ├── FilterModule (type, slope, cutoff, resonance, key tracking, highpass)
        ├── EnvelopeModule x2 (amp, filter), with a draggable EnvelopeDisplay
        ├── LFOModule (rate, depth, waveform, amounts for filter, pitch, width, amp)
        ├── ChorusModule, PhaserModule, DistortionModule
        ├── DelayModule, ReverbModule
        ├── ArpeggiatorModule (pattern, rate, octaves)
        ├── TempoModule (BPM, tap tempo)
        ├── PitchModule (glide, pitch bend)
        ├── PresetManager (save/load/reset)
        ├── Keyboard (piano keyboard UI)
        ├── WaveformDisplay, SpectrumAnalyzer, VUMeter
        └── PitchWheel, ModWheel
```

### Audio System (Tone.js)

- **Signal chain**: `16 x Voice (oscillators + sub + noise → filter → amp) → Mixer → Highpass → Distortion → Chorus → Phaser → Delay → Reverb → Master → Meter → Analyser → Limiter → Destination`
- **Polyphony**: 16 voices from `VoiceAllocator`, with optional mono mode (last-note priority). A 17th note steals the oldest voice
- **Note identity**: Notes are started and released by id (the key code), never by pitch, so pitch bend, octave or mode changes can't orphan a note
- **Hold**: `SynthProvider` keeps a key in `heldKeysRef` with 0 holders once it is let go, for notes and the arpeggiator alike. The next key pressed with none down replaces them. It is not saved in presets, and Reset turns it off. Nothing else may keep a note on
- **Glide**: Slides from the previous note when it is still held or ringing out. Pitch bend is applied separately, as detune
- **Modulation units**: Cutoff and pitch modulation are summed in cents on `detune`, so amounts mean octaves at any cutoff. Ranges are in `constants/audio.ts`
- **Pulse width**: A square is a sawtooth minus a delayed copy of itself, which avoids aliasing. The delay follows pitch and detune
- **Unison**: `UnisonStack` holds 1-16 copies of an oscillator behind one shared pulse delay. Copies are only created when used, and fade in and out. They are plain browser oscillators, not `Tone.Oscillator`, and stacks read their pitch once per 128 samples (`k-rate`), as both save a lot of CPU
- **Silent parts**: `Connection` disconnects released voices and unused sources, pulse delays, sub and noise, so that the browser stops processing them. Connect new voice parts the same way. It never disconnects in an offline context, where timeouts run before rendering
- **Voice settings**: `setOscillator`, `setFilter`, `setAmpEnvelope` and `setFilterEnvelope` take only the values that changed
- **Arpeggiator**: Uses `Tone.Loop` for timing, synced to `Tone.Transport`
- **Timing**: Keyboard notes use `Tone.immediate()`; only sequenced (arpeggiator) notes use the scheduled lookahead time
- Requires user interaction to start (`Tone.start()` on click)

### Key Files

```
src/
├── context/
│   └── SynthContext.tsx   # Central state management, connects all hooks
├── audio/
│   ├── VoiceAllocator.ts  # Note tracking, mono/poly, glide, shared modulation
│   ├── Voice.ts           # One voice: sources -> filter -> amp
│   ├── VoiceOscillator.ts # Oscillator with level and pulse width
│   ├── UnisonStack.ts     # Detuned, panned copies of one oscillator
│   ├── unisonWaves.ts     # Waveforms that start partway through their cycle
│   ├── Connection.ts      # Cuts a connection while it is silent
│   └── VoiceEnvelope.ts   # ADSR with safe trigger order and live position
├── hooks/
│   ├── useAudioEngine.ts  # Core Tone.js audio (800+ lines)
│   ├── useArpeggiator.ts  # Arpeggiator with Tone.Loop
│   ├── useTempo.ts        # BPM, tap tempo, transport control
│   ├── usePresets.ts      # Preset save/load with localStorage
│   ├── useMinimizedPanels.ts # Which panels are minimized, saved in localStorage
│   └── useKeyboard.ts     # Computer keyboard → notes
├── components/
│   ├── Modules/           # All synth parameter UI modules
│   ├── Controls/          # Knob, Slider, ToggleButton, etc.
│   └── Visualizers/       # Waveform, spectrum, VU meter
├── constants/
│   ├── factoryPresets.ts  # 24 built-in presets
│   └── frequencies.ts     # Note frequency mapping
└── types/
    └── synth.types.ts     # All TypeScript types and defaults
```

### Important Implementation Details

- **Tone.js connections**: Connecting a `Tone.Signal` to a param zeroes that param's own value. Connecting a `Tone.Gain` adds to it
- **LFO routing**: `modRouting` always holds one entry per target. An amount of 0 is off
- **Arpeggiator timing**: Uses Tone.js notation (e.g., "8n") via `getToneTime()` for tempo-synced playback
- **Minimizable panels**: Give `ModulePanel` a `panelId` (listed in `useMinimizedPanels.ts`) and a `summary`. A minimized panel unmounts its controls, so keep synth state out of them. Until the user picks their own, `getDefault` minimizes panels by window height to keep the keyboard on screen; update its heights if the rack's height changes
- **Name**: The app was called Web PolySynth. The `web-monosynth-presets` storage key and the `/web-polysynth/` path keep the old names, so saved presets and the live demo link survive
- **Preset migration**: `utils/presetMigration.ts` upgrades saved presets. Params have `version: 2`; older ones get their filter amounts converted from Hz to octaves

### Tech Stack

- **Build**: Vite
- **Language**: TypeScript (strict mode)
- **Framework**: React 18 (functional components with hooks)
- **Audio**: Tone.js
- **Styling**: Tailwind CSS with custom Ableton theme colors
- **Linting**: ESLint 9 with TypeScript and React hooks plugins
- **Formatting**: Prettier
