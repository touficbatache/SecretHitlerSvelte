import { FASCIST_POLICIES_TO_WIN, LIBERAL_POLICIES_TO_WIN } from "$lib/board"
import type { GameData, GameDataPolicies } from "$lib/game_data"
import type { PlayerMembership } from "$lib/player"

/** The team that won, once the game is over. */
export function winningTeam(gameData: GameData | undefined): PlayerMembership | undefined {
  if (gameData?.status !== "gameEnded") return undefined
  return gameData.subStatus?.split("gameEnded_")[1] as PlayerMembership | undefined
}

/**
 * Why the game ended, for the ending window. Each team can only win in two ways: by filling its
 * side of the board, or through Hitler (elected Chancellor, or executed). When Hitler ends the
 * game no policy is enacted, and players would otherwise look for a card missing from the board.
 */
export function endingReason(
  winningTeam: PlayerMembership,
  board: GameDataPolicies["board"],
): string {
  if (winningTeam === "liberal") {
    return (board?.liberal ?? 0) >= LIBERAL_POLICIES_TO_WIN
      ? "Five liberal policies were enacted"
      : "Hitler was executed"
  }
  return (board?.fascist ?? 0) >= FASCIST_POLICIES_TO_WIN
    ? "Six fascist policies were enacted"
    : "Hitler was elected Chancellor"
}
