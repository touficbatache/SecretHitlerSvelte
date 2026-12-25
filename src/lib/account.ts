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

/**
 * Whether to ask the player if the account's phone number is theirs. Someone may have added this
 * email to their own account by mistake. Its real owner then gets into that account by asking for
 * a new password, and would share it with them.
 *
 * @param resetEmail the email this device last asked a new password for, if any
 */
export function hasPhoneToConfirm(user: User | undefined, resetEmail: string | undefined): boolean {
  return (
    user !== undefined &&
    user.phoneNumber !== "" &&
    resetEmail !== undefined &&
    isSameEmail(user.email, resetEmail)
  )
}

/** Firebase asks for at least that. */
export const MIN_PASSWORD_LENGTH: number = 6

/** Whether this looks like an email. Only its owner opening a link proves that it is one. */
export function isValidEmail(text: string): boolean {
  return /^\S+@\S+\.\S+$/.test(text.trim())
}

/** Firebase keeps emails in lowercase, whatever the player types. */
export function isSameEmail(email: string | undefined, other: string): boolean {
  return email?.trim().toLowerCase() === other.trim().toLowerCase()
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
