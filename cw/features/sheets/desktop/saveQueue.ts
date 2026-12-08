// Saves the editor's snapshots one at a time, each with the version the last save returned.
// While a save is in flight only the newest edit waits; older ones are dropped. A version
// conflict (someone, or a Bot, saved meanwhile) stops saving until the latest is loaded.
import type { WorkbookSnapshot } from './protocol.ts'

type Save = (version: number, snapshot: WorkbookSnapshot) => Promise<number>
type Handlers = {
  isConflict?: (error: unknown) => boolean
  onConflict?: (error: unknown) => void
  onError?: (error: unknown) => void
  onSaved?: (version: number) => void
}

export class SaveQueue {
  version: number
  stopped = false
  private pending: WorkbookSnapshot | null = null
  private running: Promise<void> | null = null
  private readonly save: Save
  private readonly handlers: Handlers

  constructor(version: number, save: Save, handlers: Handlers = {}) {
    this.version = version
    this.save = save
    this.handlers = handlers
  }

  push(snapshot: WorkbookSnapshot) {
    if (this.stopped) return
    this.pending = snapshot
    this.running ??= this.drain().finally(() => {
      this.running = null
    })
  }

  /** Resolves once nothing is waiting or in flight. */
  async idle() {
    while (this.running) await this.running
  }

  private async drain() {
    while (this.pending && !this.stopped) {
      const snapshot = this.pending

      this.pending = null
      try {
        this.version = await this.save(this.version, snapshot)
        this.handlers.onSaved?.(this.version)
      } catch (error) {
        if (this.handlers.isConflict?.(error)) {
          this.stopped = true
          this.pending = null
          this.handlers.onConflict?.(error)
        } else {
          this.handlers.onError?.(error)
        }

        return
      }
    }
  }
}
