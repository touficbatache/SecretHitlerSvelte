/**
 * How long the board stays in view after the policy that ends the game, before the ending window
 * opens: as long as the server's pause after an ordinary enacted policy (RESULT_PAUSE_MS), one
 * that neither grants a power nor ends the game.
 */
export const LAST_POLICY_PAUSE_MS: number = 5_000

/** What a screen remembers about its game, to decide when the ending window opens. */
export interface EndingWatch {
  /** Policies on the board when this screen last saw the game running, if it ever did. */
  readonly policiesWhileRunning: number | undefined
  /**
   * How long the board stays in view before the ending window opens, decided once, when this
   * screen learns that the game is over. Undefined while the game is running.
   */
  readonly pauseMs: number | undefined
}

/** A screen that hasn't received its game yet. */
export const NOTHING_SEEN: EndingWatch = { policiesWhileRunning: undefined, pauseMs: undefined }

/**
 * Updates what the screen remembers with the game it just received.
 *
 * The server ends the game in the same write as the last policy, so the ending window would
 * cover the board before anyone sees that card. When this screen sees a policy land and the game
 * end together, the board stays in view for LAST_POLICY_PAUSE_MS first.
 *
 * The window opens at once when there is no new card to show: the game had already ended when
 * the screen opened, or it ended without a policy (Hitler elected Chancellor, Hitler executed).
 * It also opens at once when the board gained more than one policy since this screen last saw
 * the game running: the screen missed updates (phone locked, connection lost), so the game
 * didn't end just now.
 */
export function watchEnding(
  watch: EndingWatch,
  game: { hasEnded: boolean; enactedPolicies: number },
): EndingWatch {
  if (!game.hasEnded) return { policiesWhileRunning: game.enactedPolicies, pauseMs: undefined }
  // Already decided: later updates of an ended game (a player leaving) change nothing
  if (watch.pauseMs !== undefined) return watch

  // A policy that ends the game is the only one enacted in its update
  const sawLastPolicyLand: boolean =
    watch.policiesWhileRunning !== undefined &&
    game.enactedPolicies === watch.policiesWhileRunning + 1
  return { ...watch, pauseMs: sawLastPolicyLand ? LAST_POLICY_PAUSE_MS : 0 }
}
