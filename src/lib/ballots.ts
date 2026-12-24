import type { GameDataSession } from "$lib/game_data"

/** What a player's ballot shows. Players who haven't voted have no ballot. */
export type BallotFace = "ja" | "nein" | "back"

/**
 * True while a vote is open. Everyone may see who has voted, but not how: the rules have all
 * the ballots revealed together, once the last one is in.
 */
export function areBallotsSecret(subStatus: string | undefined): boolean {
  return subStatus === "election_voting"
}

/**
 * The side of the ballot to draw for a player.
 *
 * @param vote - the player's vote, undefined while they haven't voted.
 * @param faceDown - true while the ballots are secret.
 * @param isOwn - true for the viewer's own ballot, which they may always look at.
 */
export function ballotFace(
  vote: boolean | undefined,
  faceDown: boolean,
  isOwn: boolean = false,
): BallotFace | undefined {
  if (vote === undefined) return undefined
  if (faceDown && !isOwn) return "back"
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
