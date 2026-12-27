import { useSyncExternalStore } from 'react'

/** Panels that can shrink to a title bar. Pitch, oscillators, filter and LFO always stay open. */
const PANEL_IDS = [
  'amp-envelope',
  'filter-envelope',
  'master',
  'distortion',
  'chorus',
  'phaser',
  'delay',
  'reverb',
  'tempo',
  'arpeggiator',
] as const

export type MinimizablePanel = (typeof PANEL_IDS)[number]

const STORAGE_KEY = 'web-monosynth-minimized'

/**
 * Window heights at which the whole keyboard shows without scrolling. The keys end at 944px with
 * every panel open and at 772px with only the envelopes open. Update these if the rack's height
 * changes.
 */
const FITS_ALL_OPEN = 952
const FITS_ENVELOPES_OPEN = 780

/** Until someone picks their own panels, open as many as leave the keyboard above the fold */
function getDefault(): ReadonlySet<MinimizablePanel> {
  // Below the full rack's width, the panels are split into tabs
  const isFullRack = window.matchMedia('(min-width: 1280px)').matches
  if (!isFullRack || window.innerHeight >= FITS_ALL_OPEN) return new Set()
  if (window.innerHeight < FITS_ENVELOPES_OPEN) return new Set(PANEL_IDS)
  return new Set(PANEL_IDS.filter((id) => id !== 'amp-envelope' && id !== 'filter-envelope'))
}

function load(): ReadonlySet<MinimizablePanel> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (Array.isArray(saved)) return new Set(PANEL_IDS.filter((id) => saved.includes(id)))
  } catch {
    // Unreadable or blocked storage counts as no choice made
  }
  return getDefault()
}

let minimized = load()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function update(next: ReadonlySet<MinimizablePanel>) {
  minimized = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
  } catch {
    // Storage can be blocked or full. The panels still work, but won't be remembered
  }
  listeners.forEach((listener) => listener())
}

export function togglePanel(id: MinimizablePanel) {
  const next = new Set(minimized)
  if (!next.delete(id)) next.add(id)
  update(next)
}

export function setAllMinimized(value: boolean) {
  update(new Set(value ? PANEL_IDS : []))
}

export function usePanelMinimized(id: MinimizablePanel | undefined): boolean {
  return useSyncExternalStore(subscribe, () => id !== undefined && minimized.has(id))
}

export function useAllMinimized(): boolean {
  return useSyncExternalStore(subscribe, () => minimized.size === PANEL_IDS.length)
}
