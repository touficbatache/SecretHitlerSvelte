/**
 * How things move in the new look, so that they all do it in the same way: they start softly and stop
 * softly, and nothing jumps. The browser moves them (`element.animate` and the styles): no library.
 */

/** From one place to another. */
export const MOVE: string = "cubic-bezier(0.3, 0, 0.2, 1)"
/** For what comes in: fast, then it settles. */
export const ARRIVE: string = "cubic-bezier(0.16, 0.84, 0.3, 1)"

/** From one step of the game to the next: what is new comes in, and what stays goes to its new place. */
export const STEP_MS: number = 200

/** Whether nothing should move: "Reduce motion" is on, or nobody is looking. */
export function isStill(): boolean {
  return document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches
}

export const wait: (ms: number) => Promise<void> = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms))
