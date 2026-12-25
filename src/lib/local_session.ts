/**
 * What this browser remembers between visits: who the player is, the game they are in, their
 * settings as last read from their account, and whether they dismissed the hint about installing
 * the app. All of the browser's tabs share it.
 * Stored in localStorage, which can be unavailable (a private window, blocked site data): reads
 * then find nothing and writes do nothing, so the app still works, it just doesn't remember.
 */

const PLAYER_ID_KEY: string = "playerId"
const GAME_CODE_KEY: string = "gameCode"
const SETTINGS_KEY: string = "userSettings"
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
  write(GAME_CODE_KEY, code === "" ? undefined : code)
}

/** The player's settings as last read from their account, as stored by user_settings.ts. */
export function readRememberedSettings(): string | undefined {
  return read(SETTINGS_KEY)
}

export function writeRememberedSettings(settings: string | undefined): void {
  write(SETTINGS_KEY, settings)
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
  write(PLAYER_ID_KEY, playerId)
}

/**
 * Forgets the player, when they sign out or change account: the next one on this device starts
 * fresh. The dismissed hint stays dismissed: it is about the device.
 */
export function clearLocalSession(): void {
  write(PLAYER_ID_KEY, undefined)
  writeGameCode(undefined)
  writeRememberedSettings(undefined)
}
