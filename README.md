# Contour

A browser synth for shaping your own sounds, built with React, TypeScript, and Tone.js. Features an Ableton-inspired dark theme with real-time audio visualization.

**[Live Demo](https://atelic.github.io/web-polysynth)**

![Contour Screenshot](screenshot.png)

## Features

### Sound Engine
- **16-Voice Polyphony** - Play chords and let notes ring out, up to 16 at a time
- **Mono Mode** - Last-note-priority legato for lead lines
- **Two Oscillators per Voice** - Sine, triangle, sawtooth, and square, each with its own level
- **Pulse Width** - Shape square waves from thin to full, or let the LFO move them
- **Osc 2 Tuning** - Up to 24 semitones either way, plus fine tuning for detuned sounds
- **Unison** - Stacks up to 16 detuned copies of both oscillators on every note, spread across the stereo field
- **Sub-Oscillator** - Adds low-end thickness, -1 or -2 octaves below
- **Noise Generator** - White or pink noise for texture and percussion

### Envelopes
- **Draggable ADSR** - Shape the amp and filter envelopes by dragging their corners
- **Live Position** - A dot follows the newest note through each stage
- **Per Voice** - Every note runs its own envelopes, even inside a held chord
- **Bipolar Routing** - The filter envelope moves the cutoff and the pitch, up or down

### Filters
- **Filter per Voice** - Lowpass, bandpass, highpass, or notch, at 12 or 24 dB per octave
- **Key Tracking** - Lets the cutoff follow the notes you play
- **Master Highpass** - Cleans up the low end after the voices are mixed

### Modulation
- **LFO** - Rate, depth, and 4 waveforms
- **Four LFO Targets** - Filter cutoff, pitch, pulse width, and volume, each with its own amount
- **Glide/Portamento** - Smooth pitch transitions between notes
- **Pitch Bend** - Real-time pitch control with configurable range
- **Hold** - Keeps notes or an arpeggio playing with no keys down, so both hands are free for the controls. The next chord you play replaces it

### Effects
- **Distortion** - Add grit and harmonics with wet/dry control
- **Chorus** - Stereo widening with rate, depth, and mix
- **Phaser** - Classic phasing effect with adjustable parameters
- **Delay** - Echoes up to 1 second apart, with time, feedback, and mix
- **Reverb** - Adjustable space, with decay and mix

### Arpeggiator
- **4 Patterns** - Up, down, up-down, and random
- **Rate Control** - 1/4, 1/8, 1/16, or 1/32 notes
- **Octave Range** - Arpeggiate across 1, 2, or 3 octaves
- **Tempo Sync** - Locked to global BPM

### Tempo & Transport
- **Global BPM** - 40-240 BPM range
- **Tap Tempo** - Tap to set the tempo naturally
- **Transport Control** - Start/stop the sequencer clock

### Preset System
- **24 Factory Presets** - Bass, lead, pad, drum, and FX starting points
- **User Presets** - Save and recall your own sounds
- **Local Storage** - Presets persist across sessions
- **Init & Reset** - Quickly return to default settings

### Visualizers
- **Waveform Display** - Real-time oscilloscope view
- **Spectrum Analyzer** - FFT frequency visualization
- **VU Meter** - Output level monitoring

### User Interface
- **Ableton-Inspired Design** - Professional dark theme
- **Responsive Layout** - Works on desktop and tablet
- **Minimizable Panels** - Shrink the envelopes, effects, master, tempo, and arpeggiator to title bars that still show their key settings. On a laptop they start minimized, so the keyboard fits on screen
- **Rotary Knobs** - Drag to turn, hold Shift for fine control, double-click to reset
- **Visual Keyboard** - Clickable piano keys with active states

## Keyboard Controls

### White Keys
| Key | Note |
|-----|------|
| A | C |
| S | D |
| D | E |
| F | F |
| G | G |
| H | A |
| J | B |
| K | C (octave up) |
| L | D (octave up) |

### Black Keys
| Key | Note |
|-----|------|
| W | C# |
| E | D# |
| T | F# |
| Y | G# |
| U | A# |
| O | C# (octave up) |

### Other Controls
- **Z / X** - Octave down / up
- **C** - Hold on / off

## Tech Stack

- **Framework**: React 18 with TypeScript
- **Audio**: Tone.js
- **Styling**: Tailwind CSS
- **Build**: Vite
- **Deployment**: GitHub Pages

## Development

### Prerequisites
- Node.js 25.2.1 (use `nvm use` if you have nvm configured)

### Setup
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run linter
npm run lint

# Format code
npm run format

# Build for production
npm run build

# Deploy to GitHub Pages
npm run deploy
```

## Architecture

The synthesizer follows a modular architecture with React Context for state management:

```
App.tsx
└── SynthProvider (context)
    └── Synth.tsx
        ├── MasterModule
        ├── OscillatorModule
        ├── FilterModule
        ├── EnvelopeModule (amp and filter)
        ├── LFOModule
        ├── PitchModule
        ├── DistortionModule
        ├── ChorusModule
        ├── PhaserModule
        ├── DelayModule
        ├── ReverbModule
        ├── ArpeggiatorModule
        ├── TempoModule
        ├── PresetManager
        ├── Keyboard
        └── Visualizers (Waveform, Spectrum, VU)
```

### Signal Flow
```
Each of 16 voices:
  Osc 1 + Osc 2 (with unison) + Sub + Noise
        ↓
  Filter (filter envelope, LFO, key tracking)
        ↓
  Amp (amp envelope)
        ↓
     Mixer (LFO tremolo)
        ↓
   Highpass Filter
        ↓
    Distortion
        ↓
      Chorus
        ↓
      Phaser
        ↓
      Delay
        ↓
      Reverb
        ↓
     Master
        ↓
   Meter/Analyzer
        ↓
     Limiter
        ↓
   Audio Output
```

## Factory Presets

| Name | Category | Description |
|------|----------|-------------|
| Init | Lead | Clean starting point |
| Classic Bass | Bass | Punchy mono bass with sub |
| Acid Bass | Bass | TB-303 style squelchy bass |
| Screaming Lead | Lead | Distorted mono lead with chorus |
| Soft Pad | Pad | Warm, evolving pad sound |
| Warm Strings | Pad | Lush string-like pad |
| Pluck Lead | Lead | Sharp attack pluck sound |
| Wobble Bass | Bass | Dubstep-style LFO bass |
| Laser FX | FX | Sci-fi laser effects |
| Noise Sweep | FX | Filtered noise risers |
| Analog Brass | Lead | Two detuned saws with a slow filter swell |
| PWM Strings | Pad | Drifting pulse-width strings |
| Soft Flute | Lead | Breathy mono lead with vibrato |
| Fifth Stab | Lead | Resonant stab tuned in fifths |
| Supersaw | Lead | Seven wide, detuned saws per oscillator |
| Reese Bass | Bass | Growling mono bass from three detuned saws |
| Electric Piano | Lead | Mellow keys with chorus and tremolo |
| Drawbar Organ | Lead | Stacked harmonics with a fast rotary wobble |
| Glass Bells | Lead | Long, slightly out-of-tune chimes |
| Night Drive | Lead | Synthwave arpeggio, just hold a chord |
| Hoover | Lead | Rave lead that swoops down into each note |
| Aurora Pad | Pad | Wide unison pad that opens slowly |
| Kick Drum | FX | Sine kick made with the pitch envelope |
| Hi-Hat | FX | Highpassed noise tick |

## License

MIT
