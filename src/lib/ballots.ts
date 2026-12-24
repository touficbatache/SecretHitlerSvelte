import type { GameDataSession } from "$lib/game_data"
import type { Vote } from "$lib/player"

/** What a player's ballot shows. Players who haven't voted have no ballot. */
export type BallotFace = "ja" | "nein" | "back"

/** The side of the ballot to draw for a player, from their vote. */
export function ballotFace(vote: Vote | undefined): BallotFace | undefined {
  if (vote === undefined) return undefined
  if (vote === "secret") return "back"
  return vote ? "ja" : "nein"
}

/**
 * Whether the government was elected. The server's result when the session has one, and
 * otherwise the same rule counted here: more than half of the living players voted Ja.
 */
export function hasElectionSucceeded(
  session: Pick<GameDataSession, "hasSucceeded" | "votes"> | undefined,
  alivePlayerCount: number,
): boolean {
  if (typeof session?.hasSucceeded === "boolean") return session.hasSucceeded

  const jaCount: number = Object.values(session?.votes ?? {}).filter((vote) => vote === true).length
  return jaCount > alivePlayerCount / 2
}
