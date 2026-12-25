import type { GameInfo } from "$lib/api_client"
import type { User } from "$lib/user"

/** Whether the account has the email every player needs to start a game. */
export function hasVerifiedEmail(user: User | undefined): boolean {
  return user?.email !== undefined && user.emailVerified
}

/** Whether nothing is missing from the account to create or join a game. */
export function isReadyToPlay(user: User | undefined): boolean {
  return hasVerifiedEmail(user) && user?.name !== undefined
}

/** A game that started longer ago than this was probably abandoned: it can't be left. */
export const RECENT_GAME_MS: number = 12 * 60 * 60 * 1000

/**
 * The game the player is probably in the middle of, maybe on another device, if any: the last one
 * that started recently and isn't over.
 *
 * @param games as listed by getGamesForSelf
 * @param now on the server's clock
 */
export function gameBeingPlayed(games: GameInfo[], now: number): GameInfo | undefined {
  return games
    .filter(
      ({ archived, startedAt, status }) =>
        archived !== true &&
        status !== "gameEnded" &&
        startedAt !== undefined &&
        now - startedAt < RECENT_GAME_MS,
    )
    .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))[0]
}
