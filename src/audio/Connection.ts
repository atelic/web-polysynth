import * as Tone from 'tone'

/** Time for audio that was already on its way to finish before a connection is cut */
const MARGIN_SECONDS = 0.05

/**
 * A connection that can be cut while it carries silence.
 *
 * Browsers only process nodes that lead to the speakers, so cutting the last connection of a silent
 * part makes everything behind it free. It picks up where it left off when it is connected again.
 */
export class Connection {
  private connected = false
  private timeout: number | null = null

  constructor(
    private readonly from: Tone.ToneAudioNode,
    private readonly to: Tone.InputNode
  ) {}

  open() {
    this.cancel()
    if (this.connected) return
    this.from.connect(this.to)
    this.connected = true
  }

  /** Cuts the connection once the sound has had some seconds to fade out. */
  close(fadeSeconds = 0) {
    this.cancel()
    // Offline, timeouts all run before the first sample is rendered, which would cut off the sound
    if (!this.connected || this.from.context.isOffline) return
    this.timeout = this.from.context.setTimeout(() => {
      this.timeout = null
      this.from.disconnect(this.to)
      this.connected = false
    }, fadeSeconds + MARGIN_SECONDS)
  }

  /** Call this before disposing either end. */
  dispose() {
    this.cancel()
  }

  private cancel() {
    if (this.timeout !== null) this.from.context.clearTimeout(this.timeout)
    this.timeout = null
  }
}
