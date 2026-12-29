import { tick } from "svelte"
import { type Readable, readable } from "svelte/store"

/**
 * The same values as another store, each one once the movement that leads to it is over: a card reaches
 * the pile before the screen changes. None is skipped, and those without a movement don't wait.
 */
export function inStep<T>(
  source: Readable<T>,
  /** Plays what happens between two values, or answers undefined when nothing moves. */
  play: (before: T, after: T) => Promise<unknown> | undefined,
): Readable<T> {
  return readable<T>(undefined, (set) => {
    const waiting: T[] = []
    let shown: { value: T } | undefined
    let isBusy: boolean = false
    let isStopped: boolean = false

    function show(value: T) {
      shown = { value }
      set(value)
    }

    /** Then the next one, once the page has drawn this one: two that come together are both seen. */
    function showAndGoOn(value: T) {
      show(value)
      if (waiting.length === 0) return
      isBusy = true
      void tick().then(() => {
        isBusy = false
        showNext()
      })
    }

    function showNext() {
      if (isBusy || isStopped || waiting.length === 0) return
      const next: T = waiting.shift() as T
      const movement: Promise<unknown> | undefined =
        shown === undefined ? undefined : play(shown.value, next)
      if (movement === undefined) {
        showAndGoOn(next)
        return
      }
      isBusy = true
      // A movement that fails must never hold the game back
      movement
        .catch(() => undefined)
        .then(() => {
          isBusy = false
          if (!isStopped) showAndGoOn(next)
        })
    }

    const unsubscribe: () => void = source.subscribe((value) => {
      waiting.push(value)
      showNext()
    })
    return () => {
      isStopped = true
      unsubscribe()
    }
  })
}
