/**
 * What this browser remembers between visits: who the player is, the game they are in, their
 * settings as last read from their account, whether they are verifying their email, the nickname to
 * give back to them, the email they asked a new password for, and whether they dismissed the hint
 * about installing the app. All of the browser's tabs share it.
 * Stored in localStorage, which can be unavailable (a private window, blocked site data): reads
 * then find nothing and writes do nothing, so the app still works, it just doesn't remember.
 */

const PLAYER_ID_KEY: string = "playerId"
const GAME_CODE_KEY: string = "gameCode"
const GAME_KEY_KEY: string = "gameKey"
const SETTINGS_KEY: string = "userSettings"
const VERIFYING_EMAIL_KEY: string = "verifyingEmail"
const LINK_SENT_TO_KEY: string = "linkSentTo"
const KEPT_NICKNAME_KEY: string = "keptNickname"
const PASSWORD_RESET_EMAIL_KEY: string = "passwordResetEmail"
const INSTALL_HINT_DISMISSED_KEY: string = "installHintDismissed"

function read(key: string): string | undefined {
  try {
    return localStorage.getItem(key) ?? undefined
  } catch {
    return undefined
  }
}

function write(key: string, value: string | undefined): void {
  try {
    if (value === undefined) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, value)
    }
  } catch {
    // Not remembered, see above
  }
}

/** The game this player is in, if any. */
export function readGameCode(): string | undefined {
  return read(GAME_CODE_KEY)
}

export function writeGameCode(code: string | undefined): void {
  if (code !== readGameCode()) write(GAME_KEY_KEY, undefined)
  write(GAME_CODE_KEY, code === "" ? undefined : code)
}

/** Where the game with this code will be once it's archived (see archive.ts), if that's known. */
export function readGameKey(code: string): string | undefined {
  const key: string | undefined = read(GAME_KEY_KEY)
  return key?.endsWith(`-${code}`) ? key : undefined
}

export function rememberGameKey(key: string): void {
  write(GAME_KEY_KEY, key)
}

/** The player's settings as last read from their account, as stored by user_settings.ts. */
export function readRememberedSettings(): string | undefined {
  return read(SETTINGS_KEY)
}

export function writeRememberedSettings(settings: string | undefined): void {
  write(SETTINGS_KEY, settings)
}

/**
 * Whether the player was asked to verify their email, and hasn't seen yet that it is done. The
 * link can be opened while the app is closed: the address is then shown on the next visit, so
 * that a wrong one doesn't go unnoticed.
 */
export function isVerifyingEmail(): boolean {
  return read(VERIFYING_EMAIL_KEY) !== undefined
}

export function rememberVerifyingEmail(isVerifying: boolean): void {
  write(VERIFYING_EMAIL_KEY, isVerifying ? "true" : undefined)
  if (!isVerifying) write(LINK_SENT_TO_KEY, undefined)
}

/** The email that this device last had a verification link sent to, while it is being verified. */
export function readLinkSentTo(): string | undefined {
  return read(LINK_SENT_TO_KEY)
}

export function rememberLinkSentTo(email: string): void {
  write(LINK_SENT_TO_KEY, email)
}

/**
 * The nickname to give back to this player if adding an email erased it (see firebase.ts). It
 * survives a sign-out, which adding an email can cause, but not the sign-in of someone else.
 */
export function readKeptNickname(playerId: string): string | undefined {
  const kept: string | undefined = read(KEPT_NICKNAME_KEY)
  return kept?.startsWith(`${playerId}/`) ? kept.slice(playerId.length + 1) : undefined
}

export function keepNickname(playerId: string, nickname: string): void {
  write(KEPT_NICKNAME_KEY, `${playerId}/${nickname}`)
}

export function forgetKeptNickname(): void {
  write(KEPT_NICKNAME_KEY, undefined)
}

/**
 * The email that this device last asked a new password for, until the player has said whether the
 * account's phone number is theirs (see hasPhoneToConfirm). Nobody may be signed in when they ask,
 * so it survives signing in and out.
 */
export function readPasswordResetEmail(): string | undefined {
  return read(PASSWORD_RESET_EMAIL_KEY)
}

export function rememberPasswordReset(email: string | undefined): void {
  write(PASSWORD_RESET_EMAIL_KEY, email)
}

/** Whether the player closed the hint about installing the app (see install.ts). */
export function isInstallHintDismissed(): boolean {
  return read(INSTALL_HINT_DISMISSED_KEY) !== undefined
}

export function rememberInstallHintDismissed(): void {
  write(INSTALL_HINT_DISMISSED_KEY, "true")
}

/**
 * Says who is signed in now. If another player was, forgets them first. A tab that was asleep can
 * notice the change late: what is remembered by then is the new player's, and it stays.
 */
export function startLocalSession(playerId: string): void {
  const previousId: string | undefined = read(PLAYER_ID_KEY)
  if (previousId !== undefined && previousId !== playerId) clearLocalSession()
  if (readKeptNickname(playerId) === undefined) forgetKeptNickname()
  write(PLAYER_ID_KEY, playerId)
}

/**
 * Forgets the player, when they sign out or change account: the next one on this device starts
 * fresh. The dismissed hint stays dismissed: it is about the device. The email of a password reset
 * stays too: it is about the next sign-in.
 */
export function clearLocalSession(): void {
  write(PLAYER_ID_KEY, undefined)
  writeGameCode(undefined)
  writeRememberedSettings(undefined)
  rememberVerifyingEmail(false)
}
