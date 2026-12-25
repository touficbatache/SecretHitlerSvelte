/**
 * What this browser remembers between visits: the game the player is in, their settings as last
 * read from their account, and whether they dismissed the hint about installing the app.
 * Stored in localStorage, which can be unavailable (a private window, blocked site data): reads
 * then find nothing and writes do nothing, so the app still works, it just doesn't remember.
 */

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
 * Forgets the player, on sign-out: the next one on this device starts fresh. The dismissed hint
 * stays dismissed: it is about the device.
 */
export function clearLocalSession(): void {
  writeGameCode(undefined)
  writeRememberedSettings(undefined)
}
