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
    let isPlaying: boolean = false
    let isStopped: boolean = false

    function show(value: T) {
      shown = { value }
      set(value)
    }

    function showNext() {
      while (!isPlaying && !isStopped && waiting.length > 0) {
        const next: T = waiting.shift() as T
        const movement: Promise<unknown> | undefined =
          shown === undefined ? undefined : play(shown.value, next)
        if (movement === undefined) {
          show(next)
          continue
        }
        isPlaying = true
        // A movement that fails must never hold the game back
        movement
          .catch(() => undefined)
          .then(() => {
            isPlaying = false
            if (isStopped) return
            show(next)
            showNext()
          })
      }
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
