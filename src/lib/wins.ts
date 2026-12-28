import type { GameInfo } from "$lib/api_client"

/** How many games a player won in each team. Hitler is a fascist. */
export interface Wins {
  liberal: number
  fascist: number
}

/**
 * The wins in a player's list of games, or undefined if a finished game doesn't say which team they
 * were in: the server couldn't look it up this time. A game that will never say is "unknown", and
 * isn't counted.
 */
export function winsIn(games: Pick<GameInfo, "subStatus" | "team">[]): Wins | undefined {
  const wins: Wins = { liberal: 0, fascist: 0 }
  for (const { subStatus, team } of games) {
    const winner: string | undefined = subStatus?.split("gameEnded_")[1]
    if (winner === undefined) continue
    if (team === undefined) return undefined
    if (team !== "unknown" && team === winner) wins[team]++
  }
  return wins
}
