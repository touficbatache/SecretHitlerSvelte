/**
 * Moves the game on when a pause between phases is over: every player's app calls /advance at
 * the pause's end, on the server's clock. The server applies the transition once, whoever asks
 * first, and the new phase reaches everyone through the database.
 *
 * Each app waits a short random time first, so that ten players don't all ask in the same
 * instant: whoever asks first moves the game on, and the apps that see the new phase arrive
 * before their own turn to ask don't ask at all.
 */
export interface TransitionDriver {
  /** The game and the end of its current pause (server time), or undefined when there's none. */
  follow: (gameCode: string | undefined, pauseEndsAt: number | undefined) => void
  stop: () => void
}

/** Each call waits a random time up to this, to spread the players' calls. */
export const JITTER_MS: number = 300
/** After a failure, the wait before asking again: it doubles each time, up to the maximum. */
export const RETRY_MIN_MS: number = 1000
export const RETRY_MAX_MS: number = 30_000

/** How the driver waits. Tests pass a fake one. */
export interface Scheduler {
  setTimeout: (callback: () => void, ms: number) => unknown
  clearTimeout: (id: unknown) => void
}

const realTimers: Scheduler = {
  setTimeout: (callback: () => void, ms: number) => setTimeout(callback, ms),
  clearTimeout: (id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>),
}

/**
 * @param random a number from 0 (included) to 1 (excluded), like Math.random. Tests pass their own.
 */
export function createTransitionDriver(
  advance: (gameCode: string) => Promise<number | undefined>,
  serverNow: () => number,
  scheduler: Scheduler = realTimers,
  random: () => number = Math.random,
): TransitionDriver {
  let target: { gameCode: string; at: number } | undefined
  let timer: unknown
  /** Failed calls in a row for the current pause. */
  let failures: number = 0

  function isTarget(gameCode: string, at: number): boolean {
    return target?.gameCode === gameCode && target.at === at
  }

  function jitter(): number {
    return random() * JITTER_MS
  }

  /** Half of the doubling wait, plus a random share of the other half. */
  function retryDelay(): number {
    const wait: number = Math.min(RETRY_MIN_MS * 2 ** (failures - 1), RETRY_MAX_MS)
    return wait / 2 + random() * (wait / 2)
  }

  function schedule(gameCode: string, at: number, delayMs: number) {
    scheduler.clearTimeout(timer)
    timer = scheduler.setTimeout(async () => {
      // The pause is already gone from the game's data: someone else moved the game on
      if (!isTarget(gameCode, at)) return
      try {
        const stillPendingUntil: number | undefined = await advance(gameCode)
        if (!isTarget(gameCode, at)) return
        failures = 0
        // Still on: this device's clock was early. Ask again when the server says.
        if (stillPendingUntil !== undefined) {
          schedule(gameCode, at, Math.max(stillPendingUntil - serverNow(), 0) + 50 + jitter())
        }
      } catch (error) {
        console.error(error)
        if (isTarget(gameCode, at)) {
          failures++
          schedule(gameCode, at, retryDelay())
        }
      }
    }, delayMs)
  }

  return {
    follow(gameCode: string | undefined, pauseEndsAt: number | undefined) {
      if (target?.gameCode === gameCode && target?.at === pauseEndsAt) return

      scheduler.clearTimeout(timer)
      failures = 0
      target =
        gameCode !== undefined && pauseEndsAt !== undefined
          ? { gameCode, at: pauseEndsAt }
          : undefined
      if (target !== undefined) {
        schedule(target.gameCode, target.at, Math.max(target.at - serverNow(), 0) + jitter())
      }
    },
    stop() {
      scheduler.clearTimeout(timer)
      target = undefined
    },
  }
}
